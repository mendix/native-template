// Command-line parsing for the guard: splits a command string into simple commands, unwraps wrappers and
// nested shells, and returns {program, args, assigns} items. Best effort, not a shell: anything it cannot
// judge is reported as `unparsable` so the caller can fail closed on risky words.

const WRAPPER_SKIP = new Set(['command', 'exec', 'nohup', 'time', 'builtin', 'sudo', 'doas', 'nice', 'ionice', 'stdbuf']);
const POSIX_SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'fish']);
const PS_SHELLS = new Set(['pwsh', 'powershell']);
const MAX_DEPTH = 6;

export function programName(word) {
    const base = String(word).replace(/\\/g, '/').split('/').pop().toLowerCase();
    return base.replace(/\.(exe|cmd|bat|ps1)$/, '').replace(/(?<=.)@[^@]*$/, '');
}

// Lex one string. Returns {segments, subs, unbalanced}. A segment is {words, assigns, sepBefore}.
export function lex(text, { powershell = false, cmd = false } = {}) {
    const segments = [];
    const subs = [];
    let unbalanced = false;
    let words = [];
    let assigns = {};
    let word = '';
    let inWord = false;
    let sepBefore = ';';
    let pendingHeredocs = [];
    let lineStart = 0;
    let wordParens = 0;
    const esc = powershell ? '`' : cmd ? '\u0000' : '\\';

    const endWord = () => {
        if (!inWord) return;
        const asg = powershell ? /^\$env:([A-Za-z_]\w*)=(.*)$/is.exec(word) : /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s.exec(word);
        if (words.length === 0 && asg) assigns[asg[1]] = asg[2];
        else words.push(word);
        word = '';
        inWord = false;
        wordParens = 0;
    };
    const endSegment = sep => {
        endWord();
        // PowerShell `$env:NAME = value` arrives as three words
        if (powershell && words.length >= 3 && words[1] === '=') {
            const m = /^\$env:([A-Za-z_]\w*)$/i.exec(words[0]);
            if (m) {
                assigns[m[1]] = words[2];
                words = words.slice(3);
            }
        }
        if (words.length || Object.keys(assigns).length) segments.push({ words, assigns, sepBefore });
        words = [];
        assigns = {};
        sepBefore = sep;
    };
    // Find the matching close of `$(`, starting just after the open paren. Returns the index of `)` or -1.
    const matchParen = start => {
        let depth = 1;
        let q = null;
        for (let j = start; j < text.length; j++) {
            const ch = text[j];
            if (q) {
                if (ch === q) q = null;
                else if (ch === esc && q === '"') j++;
            } else if (ch === "'" || ch === '"') q = ch;
            else if (ch === esc) j++;
            else if (ch === '(') depth++;
            else if (ch === ')' && --depth === 0) return j;
        }
        return -1;
    };

    let i = 0;
    while (i < text.length) {
        const c = text[i];
        if (c === '\n' || c === '\r') {
            if (c === '\r' && text[i + 1] === '\n') i++;
            endSegment('\n');
            i++;
            // heredoc bodies start on the next line: skip until the delimiter line
            const bodies = [];
            for (const h of pendingHeredocs) {
                const body = [];
                for (;;) {
                    if (i >= text.length) break;
                    let e = text.indexOf('\n', i);
                    if (e < 0) e = text.length;
                    const line = text.slice(i, e).replace(/\r$/, '');
                    i = Math.min(e + 1, text.length);
                    if ((h.dash ? line.replace(/^\t+/, '') : line) === h.delim) break;
                    body.push(line);
                }
                bodies.push(body.join('\n'));
            }
            if (bodies.length) for (const sg of segments.slice(lineStart)) sg.heredocs = bodies;
            pendingHeredocs = [];
            lineStart = segments.length;
            continue;
        }
        if (c === ' ' || c === '\t') {
            endWord();
            i++;
            continue;
        }
        if (c === '#' && !inWord) {
            while (i < text.length && text[i] !== '\n') i++;
            continue;
        }
        if (c === esc) {
            if (i + 1 >= text.length) {
                i++;
                continue;
            }
            if (text[i + 1] === '\n') {
                i += 2;
                continue;
            }
            word += text[i + 1];
            inWord = true;
            i += 2;
            continue;
        }
        if (c === "'") {
            const e = text.indexOf("'", i + 1);
            if (e < 0) {
                unbalanced = true;
                word += text.slice(i + 1);
                inWord = true;
                break;
            }
            if (powershell) {
                // PowerShell escapes a quote by doubling it
                let k = i + 1;
                let s = '';
                for (;;) {
                    const n = text.indexOf("'", k);
                    if (n < 0) {
                        unbalanced = true;
                        s += text.slice(k);
                        k = text.length;
                        break;
                    }
                    s += text.slice(k, n);
                    if (text[n + 1] === "'") {
                        s += "'";
                        k = n + 2;
                    } else {
                        k = n + 1;
                        break;
                    }
                }
                word += s;
                i = k;
            } else {
                word += text.slice(i + 1, e);
                i = e + 1;
            }
            inWord = true;
            continue;
        }
        if (c === '"') {
            inWord = true;
            i++;
            let closed = false;
            while (i < text.length) {
                const d = text[i];
                if (d === '"') {
                    if (powershell && text[i + 1] === '"') {
                        word += '"';
                        i += 2;
                        continue;
                    }
                    closed = true;
                    i++;
                    break;
                }
                if (d === esc && i + 1 < text.length) {
                    const n = text[i + 1];
                    if (powershell || '$`"\\\n'.includes(n)) {
                        if (n !== '\n') word += n;
                        i += 2;
                        continue;
                    }
                }
                if (d === '$' && text[i + 1] === '(') {
                    const e = matchParen(i + 2);
                    if (e < 0) {
                        unbalanced = true;
                        i = text.length;
                        break;
                    }
                    subs.push(text.slice(i + 2, e));
                    word += '__sub__';
                    i = e + 1;
                    continue;
                }
                if (d === '`' && !powershell) {
                    const e = text.indexOf('`', i + 1);
                    if (e < 0) {
                        unbalanced = true;
                        i = text.length;
                        break;
                    }
                    subs.push(text.slice(i + 1, e));
                    word += '__sub__';
                    i = e + 1;
                    continue;
                }
                word += d;
                i++;
            }
            if (!closed) unbalanced = true;
            continue;
        }
        if (c === '$' && text[i + 1] === '(') {
            const e = matchParen(i + 2);
            if (e < 0) {
                unbalanced = true;
                break;
            }
            subs.push(text.slice(i + 2, e));
            word += '__sub__';
            inWord = true;
            i = e + 1;
            continue;
        }
        if (c === '`' && !powershell) {
            const e = text.indexOf('`', i + 1);
            if (e < 0) {
                unbalanced = true;
                break;
            }
            subs.push(text.slice(i + 1, e));
            word += '__sub__';
            inWord = true;
            i = e + 1;
            continue;
        }
        if (c === '<' && text[i + 1] === '<' && text[i + 2] !== '<' && text[i - 1] !== '<' && !powershell) {
            // heredoc: read the delimiter word
            let k = i + 2;
            let dash = false;
            if (text[k] === '-') {
                dash = true;
                k++;
            }
            while (text[k] === ' ' || text[k] === '\t') k++;
            let delim = '';
            const q = text[k] === "'" || text[k] === '"' ? text[k] : null;
            if (q) k++;
            while (k < text.length && (q ? text[k] !== q : !/[\s;&|<>()]/.test(text[k]))) delim += text[k++];
            if (q && text[k] === q) k++;
            if (delim) pendingHeredocs.push({ delim, dash });
            i = k;
            continue;
        }
        if (powershell && c === '(' && inWord) {
            // a .NET method call such as [Environment]::SetEnvironmentVariable('A','b') stays one word
            word += c;
            wordParens++;
            i++;
            continue;
        }
        if (powershell && c === ')' && wordParens > 0) {
            word += c;
            wordParens--;
            i++;
            continue;
        }
        if (c === '(' || c === ')' || (powershell && ((c === '{' && !inWord) || c === '}'))) {
            // subshell, group and script-block brackets: whatever is inside is a command of its own
            endSegment(c);
            i++;
            continue;
        }
        if (c === '&' || c === '|' || c === ';') {
            let sep = c;
            if ((c === '&' || c === '|') && text[i + 1] === c) sep = c + c;
            else if (c === '|' && text[i + 1] === '&') sep = '|&';
            else if (c === '&' && (text[i + 1] === '>' || text[i - 1] === '>' || text[i - 1] === '<')) {
                // redirection like `2>&1` or `&>file`
                word += c;
                inWord = true;
                i++;
                continue;
            }
            if (powershell && c === '&' && sep === '&' && words.length === 0 && !inWord) {
                // call operator: not a separator
                i++;
                continue;
            }
            endSegment(sep);
            i += sep.length;
            continue;
        }
        word += c;
        inWord = true;
        i++;
    }
    endSegment(';');
    return { segments, subs, unbalanced };
}

const RESERVED_LEAD = new Set(['{', '}', '!', 'if', 'then', 'else', 'elif', 'do', 'while', 'until', 'time']);
const PKG_VALUE_FLAGS = {
    pnpm: ['--filter', '-F', '--dir', '-C', '--workspace-concurrency', '--reporter', '--config', '--loglevel'],
    npm: ['--workspace', '-w', '--prefix', '--registry', '--userconfig', '--cache', '--loglevel'],
    yarn: ['--cwd'],
    npx: ['-p', '--package', '--registry', '--prefix', '--cache', '--userconfig'],
    bunx: ['-p', '--package'],
    pnpx: ['-p', '--package'],
};
const XARGS_VALUE_FLAGS = ['-I', '-n', '-P', '-d', '-L', '-s', '-E', '-a', '-i', '--max-args', '--max-procs', '--delimiter', '--max-lines', '--arg-file', '--replace', '--eof'];

function skipFlags(args, valueFlags = []) {
    let k = 0;
    while (k < args.length && args[k].startsWith('-') && args[k] !== '-') {
        const f = args[k];
        k += valueFlags.includes(f) ? 2 : 1;
        if (f === '--') break;
    }
    return k;
}

// Strip wrappers from a simple command. Returns {program, args, assigns, nested: [{text, shell}]}.
function unwrap(words, assigns) {
    let w = words.slice();
    const asg = { ...assigns };
    const nested = [];
    for (let guard = 0; guard < 16 && w.length; guard++) {
        if (RESERVED_LEAD.has(w[0].toLowerCase())) {
            w = w.slice(1);
            continue;
        }
        const prog = programName(w[0]);
        const rest = w.slice(1);
        if (prog === 'xargs') {
            w = rest.slice(skipFlags(rest, XARGS_VALUE_FLAGS));
            continue;
        }
        if (prog === 'find') {
            const k = rest.findIndex(a => ['-exec', '-execdir', '-ok', '-okdir'].includes(a));
            if (k >= 0) {
                w = rest.slice(k + 1);
                continue;
            }
        }
        if (prog === 'yarn' && rest[0] === 'workspace' && rest.length > 2) {
            w = ['yarn', ...rest.slice(2)];
            continue;
        }
        if (prog === 'env') {
            let k = 0;
            while (k < rest.length) {
                const a = rest[k];
                if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(a)) {
                    const m = /^([^=]+)=(.*)$/s.exec(a);
                    asg[m[1]] = m[2];
                    k++;
                } else if (a === '-u' || a === '-C' || a === '-S') k += 2;
                else if (a.startsWith('-')) k++;
                else break;
            }
            w = rest.slice(k);
            continue;
        }
        if (WRAPPER_SKIP.has(prog)) {
            w = rest.slice(skipFlags(rest, ['-n', '-u', '-g', '-c']));
            continue;
        }
        if (prog === 'timeout') {
            const k = skipFlags(rest, ['-s', '-k', '--signal', '--kill-after']);
            w = rest.slice(k + 1);
            continue;
        }
        if (prog === 'arch') {
            w = rest.slice(skipFlags(rest));
            continue;
        }
        if (prog === 'bundle' && rest[0] === 'exec') {
            w = rest.slice(1 + skipFlags(rest.slice(1)));
            continue;
        }
        if (prog === 'npx' || prog === 'bunx' || prog === 'pnpx') {
            const c = rest.findIndex(a => a === '-c' || a === '--call');
            if (c >= 0 && rest[c + 1] !== undefined) nested.push({ text: rest[c + 1], shell: 'posix' });
            w = rest.slice(skipFlags(rest, PKG_VALUE_FLAGS[prog]));
            continue;
        }
        if (['pnpm', 'npm', 'yarn'].includes(prog)) {
            // global flags may come before the runner word: pnpm --filter x exec ...
            const k = skipFlags(rest, PKG_VALUE_FLAGS[prog]);
            const runner = rest[k];
            if (runner === 'exec' || runner === 'dlx' || runner === 'x') {
                const after = rest.slice(k + 1);
                const c = after.findIndex(a => a === '-c' || a === '--call' || a === '--shell-mode');
                if (c >= 0 && after[c + 1] !== undefined) nested.push({ text: after[c + 1], shell: 'posix' });
                w = after.slice(skipFlags(after, ['-p', '--package', ...PKG_VALUE_FLAGS[prog]]));
                continue;
            }
        }
        if (prog === 'iex' || prog === 'invoke-expression') {
            const args = rest.filter(a => !/^-command$/i.test(a));
            if (args.length) nested.push({ text: args.join(' '), shell: 'powershell' });
            return { program: prog, args: rest, assigns: asg, nested };
        }
        if (prog === 'eval') {
            nested.push({ text: rest.join(' '), shell: 'posix' });
            return { program: 'eval', args: rest, assigns: asg, nested };
        }
        if (POSIX_SHELLS.has(prog)) {
            const hs = rest.findIndex(a => a.startsWith('<<<'));
            if (hs >= 0) {
                const t = rest[hs].slice(3) || rest[hs + 1];
                if (t !== undefined) nested.push({ text: t, shell: 'posix' });
            }
            let k = 0;
            while (k < rest.length && rest[k].startsWith('-')) {
                if (/^-[a-zA-Z]*c[a-zA-Z]*$/.test(rest[k]) && !rest[k].startsWith('--')) {
                    if (rest[k + 1] !== undefined) nested.push({ text: rest[k + 1], shell: 'posix' });
                    return { program: prog, args: rest, assigns: asg, nested };
                }
                k++;
            }
            return { program: prog, args: rest, assigns: asg, nested };
        }
        if (prog === 'cmd') {
            const k = rest.findIndex(a => /^\/[ck]$/i.test(a));
            if (k >= 0) nested.push({ text: rest.slice(k + 1).join(' '), shell: 'cmd' });
            return { program: 'cmd', args: rest, assigns: asg, nested };
        }
        if (PS_SHELLS.has(prog)) {
            const k = rest.findIndex(a => /^-(c|command)$/i.test(a));
            if (k >= 0) nested.push({ text: rest.slice(k + 1).join(' '), shell: 'powershell' });
            const enc = rest.some(a => /^-e(nc|ncodedcommand)?$/i.test(a));
            return { program: prog, args: rest, assigns: asg, nested, opaque: enc };
        }
        return { program: prog, args: rest, assigns: asg, nested };
    }
    return { program: w.length ? programName(w[0]) : '', args: w.slice(1), assigns: asg, nested };
}

// Expand a command string to a flat list of items. `taint` carries `export NAME=...` assignments forward.
export function expand(text, { shell = 'posix', depth = 0, taint = {} } = {}) {
    const result = { items: [], unparsable: false };
    if (depth > MAX_DEPTH) {
        result.unparsable = true;
        return result;
    }
    const powershell = shell === 'powershell';
    const { segments, subs, unbalanced } = lex(shell === 'cmd' ? text.replace(/\^(.)/g, '$1') : text, { powershell, cmd: shell === 'cmd' });
    if (unbalanced) result.unparsable = true;
    let env = { ...taint };
    let prevProgram = null;
    let prevArgs = [];
    for (const seg of segments) {
        const piped = seg.sepBefore === '|' || seg.sepBefore === '|&';
        const u = unwrap(seg.words, seg.assigns);
        const assigns = { ...env, ...u.assigns };
        if (u.program === 'export' || u.program === 'set' || u.program === 'setx') {
            for (const a of u.args) {
                const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/s.exec(a);
                if (m) env[m[1]] = m[2];
            }
            if (u.program === 'set' && shell === 'cmd') {
                const m = /^"?([A-Za-z_][A-Za-z0-9_]*)=/.exec(u.args.join(' '));
                if (m) env[m[1]] = '';
            }
        }
        if (!u.program) for (const [k, v] of Object.entries(u.assigns)) env[k] = v;
        if (['set-item', 'si', 'new-item', 'ni', 'set-content', 'sc', 'sv'].includes(u.program)) {
            for (const a of u.args) {
                const m = /^env:([A-Za-z_]\w*)$/i.exec(a);
                if (m) env[m[1]] = '';
            }
        }
        {
            const m = /setenvironmentvariable\(([A-Za-z_]\w*)/.exec(u.program);
            if (m) env[m[1]] = '';
        }
        if (u.opaque) result.unparsable = true;
        if (u.program) result.items.push({ program: u.program, args: u.args, assigns, pipedFrom: piped ? prevProgram : null, shell });
        const isShell = POSIX_SHELLS.has(u.program) || PS_SHELLS.has(u.program) || u.program === 'iex';
        if (isShell && !u.nested.length) {
            for (const body of seg.heredocs ?? []) u.nested.push({ text: body, shell: PS_SHELLS.has(u.program) ? 'powershell' : 'posix' });
            if (piped && ['echo', 'printf', 'write-output', 'write-host'].includes(prevProgram)) u.nested.push({ text: prevArgs.join(' '), shell: PS_SHELLS.has(u.program) || u.program === 'iex' ? 'powershell' : 'posix' });
        }
        for (const n of u.nested) {
            const r = expand(n.text, { shell: n.shell, depth: depth + 1, taint: assigns });
            result.items.push(...r.items);
            if (r.unparsable) result.unparsable = true;
        }
        if (u.program) prevArgs = u.args;
        prevProgram = u.program || prevProgram;
    }
    for (const s of subs) {
        const r = expand(s, { shell, depth: depth + 1, taint: env });
        result.items.push(...r.items);
        if (r.unparsable) result.unparsable = true;
    }
    return result;
}
