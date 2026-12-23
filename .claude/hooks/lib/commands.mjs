// Command rules H1-H11. Each analyzer returns findings: {decision: 'deny' | 'ask', reason}.
import path from 'node:path';
import { programName } from './shell.mjs';
import { globToRegExp, matchesAny, secretFileHits, tokenHits } from './secrets.mjs';

const deny = reason => ({ decision: 'deny', reason });
const ask = reason => ({ decision: 'ask', reason });

export const HOOK_SKIP_ENV = ['HUSKY', 'HUSKY_SKIP_HOOKS', 'LEFTHOOK', 'LEFTHOOK_EXCLUDE', 'SKIP', 'PRE_COMMIT_ALLOW_NO_CONFIG', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_GLOBAL', 'GIT_CONFIG_SYSTEM', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE'];
const HOOK_SKIP_PREFIX = ['GIT_CONFIG_KEY_', 'GIT_CONFIG_VALUE_'];
const CONFIG_DENY_KEYS = [/^core\.(hookspath|fsmonitor|sshcommand|pager|editor|askpass)$/, /^sequence\.editor$/, /^pager\./, /^alias\./, /^filter\./, /^diff\..*\.textconv$/, /^diff\.external$/, /^merge\..*\.driver$/, /^gpg\.program$/, /^gpg\..*\.program$/, /^credential\..*helper$/, /^include\.path$/, /^includeif\./, /^remote\..*\.(url|pushurl)$/, /^url\..*\.(insteadof|pushinsteadof)$/];
const SHELL_TARGETS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'pwsh', 'powershell', 'iex', 'invoke-expression']);
const DOWNLOADERS = new Set(['curl', 'wget', 'invoke-webrequest', 'iwr', 'invoke-restmethod', 'irm']);

// ---------- option parsing ----------

// Split args into flags and positionals. `shortValue`: short letters that take a value. `longValue`: long names that do.
export function splitOptions(args, { shortValue = [], longValue = [] } = {}) {
    const shorts = new Set();
    const longs = new Set();
    const values = {};
    const positionals = [];
    const afterDashDash = [];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (afterDashDash.length || a === '--') {
            if (a !== '--' || afterDashDash.length) afterDashDash.push(a);
            else afterDashDash.push(null);
            continue;
        }
        if (a.startsWith('--')) {
            const eq = a.indexOf('=');
            const name = (eq < 0 ? a : a.slice(0, eq)).slice(2);
            longs.add(name);
            if (eq >= 0) values[name] = a.slice(eq + 1);
            else if (longValue.some(v => v.startsWith(name) && name.length >= 2)) values[name] = args[++i];
        } else if (a.startsWith('-') && a.length > 1) {
            for (let k = 1; k < a.length; k++) {
                const ch = a[k];
                if (shortValue.includes(ch)) {
                    values[ch] = a.slice(k + 1) || args[++i];
                    shorts.add(ch);
                    break;
                }
                shorts.add(ch);
            }
        } else positionals.push(a);
    }
    const pathspec = afterDashDash.filter(x => x !== null);
    return {
        shorts,
        longs,
        values,
        positionals,
        pathspec,
        hasDashDash: afterDashDash.length > 0,
        short: c => shorts.has(c),
        long: name => [...longs].some(l => l.length >= 2 && name.startsWith(l)),
    };
}

function parseGit(args, cwd, resolveDir) {
    const g = { cwd, c: [], gitDir: false, workTree: false };
    let i = 0;
    while (i < args.length) {
        const a = args[i];
        if (a === '-C') {
            g.cwd = resolveDir(g.cwd, args[i + 1] ?? '.');
            i += 2;
        } else if (a === '-c' || a === '--config-env') {
            g.c.push(args[i + 1]);
            i += 2;
        } else if (/^-c.+/.test(a) && !a.startsWith('--')) {
            g.c.push(a.slice(2));
            i++;
        } else if (a.startsWith('--config-env=')) {
            g.c.push(a);
            i++;
        } else if (a === '--git-dir' || a === '--work-tree') {
            g[a === '--git-dir' ? 'gitDir' : 'workTree'] = true;
            i += 2;
        } else if (a.startsWith('--git-dir=') || a.startsWith('--work-tree=')) {
            g[a.startsWith('--git-dir') ? 'gitDir' : 'workTree'] = true;
            i++;
        } else if (a === '--namespace' || a === '--super-prefix') i += 2;
        else if (a.startsWith('-')) i++;
        else break;
    }
    return { g, sub: args[i], rest: args.slice(i + 1) };
}

function hookSkipFindings(g, assigns) {
    const out = [];
    if (g.c.length) out.push(deny('`git -c` can change hooks or config for this command; set it in your own shell if you mean it'));
    if (g.gitDir || g.workTree) out.push(deny('`--git-dir` and `--work-tree` redirect git; run the command from the repository yourself'));
    for (const name of Object.keys(assigns)) {
        const up = name.toUpperCase();
        if (HOOK_SKIP_ENV.includes(up) || HOOK_SKIP_PREFIX.some(p => up.startsWith(p))) out.push(deny(`setting ${name} can skip or redirect repository hooks`));
    }
    return out;
}

// ---------- protected branches ----------

export function makeProtected(policy, git, cwd) {
    const patterns = new Set(['main', 'master', policy.defaultBranch, ...(policy.protectedBranches ?? [])].filter(Boolean));
    for (const r of git.remotes(cwd)) {
        const h = git.remoteHead(cwd, r);
        if (h) patterns.add(h);
    }
    const res = [...patterns].map(globToRegExp);
    return name => res.some(re => re.test(name));
}

// ---------- git ----------

export function analyzeGit(item, ctx) {
    const { g, sub, rest } = parseGit(item.args, ctx.cwd, ctx.resolveDir);
    if (!sub) return [];
    if (/\$|__sub__/.test(sub)) return [deny('the git subcommand is built from a variable or a substitution and cannot be checked; run it yourself')];
    const policy = ctx.policy;
    const git = ctx.git;
    const out = [];
    if (sub === 'push') return analyzePush(g, rest, item, ctx);
    if (sub === 'commit') return analyzeCommit(g, rest, item, ctx);
    if (sub === 'filter-branch' || sub === 'filter-repo' || sub === 'replace') return [deny(`git ${sub} rewrites or hides history`)];
    if (sub === 'config') return analyzeConfig(rest);
    const o = splitOptions(rest, { shortValue: ['m', 'u'] });
    switch (sub) {
        case 'reset': {
            if (o.long('hard') || o.long('keep') || o.long('merge')) out.push(ask('git reset --hard/--keep/--merge discards work'));
            else if (o.positionals.length) out.push(ask('git reset to a commit moves the branch'));
            break;
        }
        case 'clean':
            out.push(ask('git clean deletes untracked files'));
            break;
        case 'checkout':
            if (o.hasDashDash || o.positionals.includes('.') || o.long('force') || o.short('f')) out.push(ask('git checkout can discard working-tree changes'));
            break;
        case 'restore':
            if (!(o.long('staged') || o.short('S')) || o.long('worktree') || o.short('W')) out.push(ask('git restore discards working-tree changes'));
            break;
        case 'stash':
            if (!['list', 'show'].includes(rest[0])) out.push(ask('git stash moves work out of the working tree'));
            break;
        case 'branch':
            if (['d', 'D', 'f', 'M', 'm', 'C'].some(c => o.short(c)) || ['delete', 'force', 'move', 'copy'].some(n => o.long(n))) out.push(ask('git branch changes or deletes a branch'));
            break;
        case 'rebase':
            out.push(ask('git rebase rewrites history'));
            break;
        case 'tag':
            if (o.positionals.length && !(o.short('l') || o.long('list') || o.short('v') || o.long('contains') || o.long('points-at'))) out.push(ask('git tag creates a tag; tags can trigger releases'));
            else if (o.short('d') || o.long('delete')) out.push(ask('git tag -d deletes a tag'));
            break;
        case 'update-ref':
            out.push(ask('git update-ref rewrites a ref directly'));
            break;
        case 'reflog':
            if (['expire', 'delete'].includes(rest[0])) out.push(ask('git reflog expire/delete removes recovery data'));
            break;
        case 'gc':
            if (o.long('prune')) out.push(ask('git gc --prune removes unreachable objects'));
            break;
        default:
    }
    void policy;
    void git;
    return out;
}

function analyzePush(g, rest, item, ctx) {
    const { git, policy } = ctx;
    const out = hookSkipFindings(g, item.assigns);
    const o = splitOptions(rest, { shortValue: ['o'], longValue: ['repo', 'push-option', 'receive-pack', 'exec'] });
    const guardMsg = 'run `git push <remote> <branch>` yourself';
    if (ctx.invalidPolicy) return [deny(`.claude/hooks/policy.json is invalid (${ctx.invalidPolicy}); fix it, or ${guardMsg}`)];
    for (const [name, why] of [['mirror', 'mirrors every ref'], ['all', 'pushes every branch'], ['delete', 'deletes a remote ref'], ['tags', 'pushes tags, which can trigger releases'], ['follow-tags', 'pushes tags, which can trigger releases'], ['no-verify', 'skips the pre-push hooks'], ['receive-pack', 'runs another program on the remote'], ['exec', 'runs another program on the remote']]) {
        if (o.long(name)) out.push(deny(`git push --${name} ${why}; ${guardMsg}`));
    }
    if (o.short('d')) out.push(deny(`git push -d deletes a remote ref; ${guardMsg}`));
    const dry = o.long('dry-run') || o.short('n');
    const remote = o.values.repo ?? o.positionals[0];
    const specs = o.values.repo ? o.positionals : o.positionals.slice(1);
    if (!remote || specs.length === 0) {
        out.push(deny(`an implicit push target is not allowed (name the remote and the branch); ${guardMsg}`));
        return out;
    }
    if (!git.remotes(g.cwd).includes(remote)) {
        out.push(deny(`push to a URL or an unknown remote is not allowed; ${guardMsg}`));
        return out;
    }
    if (git.currentBranch(g.cwd) === null) {
        out.push(deny(`push from a detached HEAD or an unreadable repository is not allowed; ${guardMsg}`));
        return out;
    }
    const isProtected = makeProtected(policy, git, g.cwd);
    const tags = git.tags(g.cwd);
    const forced = o.long('force') || o.short('f') || o.long('force-with-lease') || o.long('force-if-includes');
    for (const raw of specs) {
        let spec = raw;
        const plus = spec.startsWith('+');
        if (plus) spec = spec.slice(1);
        if (spec.includes('*')) {
            out.push(deny(`wildcard refspec ${raw} is not allowed; ${guardMsg}`));
            continue;
        }
        const colon = spec.indexOf(':');
        let dst = colon < 0 ? spec : spec.slice(colon + 1);
        if (/\$|__sub__|`/.test(spec)) {
            out.push(deny(`the refspec ${raw} is built from a variable or a substitution and cannot be checked; ${guardMsg}`));
            continue;
        }
        if (colon === 0 || dst === '') {
            out.push(deny(`pushing ${raw} deletes or targets nothing; ${guardMsg}`));
            continue;
        }
        if (dst === 'HEAD' || dst === '@') {
            out.push(deny(`\`HEAD\` alone is an implicit target (name the branch); ${guardMsg}`));
            continue;
        }
        if (dst.startsWith('refs/tags/') || dst.startsWith('tags/')) {
            out.push(deny(`pushing the tag ${dst.replace(/^(refs\/)?tags\//, '')} can trigger a release; ${guardMsg}`));
            continue;
        }
        // git resolves heads/x and refs/heads/x to the branch x
        if (dst.startsWith('refs/heads/')) dst = dst.slice(11);
        else if (dst.startsWith('heads/')) dst = dst.slice(6);
        else if (dst.startsWith('refs/')) {
            out.push(deny(`pushing ${dst} is not allowed; ${guardMsg}`));
            continue;
        }
        if (tags.includes(dst)) {
            out.push(deny(`${dst} is a tag name; pushing it can trigger a release; ${guardMsg}`));
            continue;
        }
        if (isProtected(dst)) {
            out.push(deny(`${dst} is a protected branch; ${guardMsg}`));
            continue;
        }
        if (!dry) out.push(ask(plus || forced ? `git push ${remote} ${dst} (force) rewrites history of ${dst}` : `git push ${remote} ${dst}`));
    }
    return out;
}

function analyzeCommit(g, rest, item, ctx) {
    const { git, policy } = ctx;
    const out = hookSkipFindings(g, item.assigns);
    if (ctx.invalidPolicy) return [deny(`.claude/hooks/policy.json is invalid (${ctx.invalidPolicy}); fix it first`)];
    const o = splitOptions(rest, { shortValue: ['m', 'F', 'C', 'c', 't'], longValue: ['message', 'file', 'reuse-message', 'reedit-message', 'template', 'author', 'date', 'cleanup', 'fixup', 'squash', 'trailer', 'pathspec-from-file'] });
    if (o.long('pathspec-from-file') || o.long('pathspec-file-nul')) out.push(deny('git commit --pathspec-from-file skips the staging check; stage with `git add <paths>`, then commit'));
    if (o.short('n') || o.long('no-verify')) out.push(deny('git commit --no-verify skips the commit hooks'));
    if (o.short('a') || o.long('all')) out.push(deny('git commit -a stages unreviewed files; stage with `git add <paths>`, then commit'));
    if (o.short('i') || o.long('include') || o.short('o') || o.long('only') || o.positionals.length || o.pathspec.length) out.push(deny('git commit with paths skips the staging check; stage with `git add <paths>`, then commit'));
    if (o.long('amend') || o.long('fixup') || o.long('squash')) out.push(ask('git commit --amend/--fixup/--squash rewrites a commit'));
    const branch = git.currentBranch(g.cwd);
    if (branch === null) out.push(deny('commit on a detached HEAD or an unreadable repository; switch to a feature branch'));
    else if (makeProtected(policy, git, g.cwd)(branch)) out.push(deny(`${branch} is a protected branch; commit on a feature branch`));
    // staged secrets
    const skip = policy.secretScan?.skipPaths ?? [];
    for (const h of secretFileHits(git.stagedNames(g.cwd), skip)) out.push(deny(`staged file ${h.file} looks like a secret (${h.pattern}); unstage it`));
    const diff = git.stagedAddedText(g.cwd);
    if (diff.tooBig) out.push(ask('the staged diff is over 5 MB and was not scanned for secrets'));
    else for (const h of tokenHits(diff.text ?? '', { jwt: true })) out.push(h.level === 'deny' ? deny(`the staged diff contains a ${h.pattern}; remove it`) : ask(`the staged diff contains a ${h.pattern}; check it is not a real token`));
    // bypass markers in the message
    const msgs = [o.values.m, o.values.message].filter(Boolean).join('\n');
    for (const m of policy.bypassMarkers ?? []) if (msgs.includes(m.text)) out.push(ask(`the commit message contains ${m.text}, which ${m.reason}`));
    return out;
}

function analyzeConfig(rest) {
    const o = splitOptions(rest, { shortValue: ['f'], longValue: ['file', 'blob'] });
    const verbs = ['get', 'get-all', 'get-regexp', 'list', 'get-urlmatch', 'get-color', 'get-colorbool'];
    const readFlag = ['get', 'get-all', 'get-regexp', 'list', 'get-urlmatch', 'get-color', 'get-colorbool', 'show-origin', 'show-scope', 'name-only'].some(n => o.long(n)) || o.short('l');
    let pos = o.positionals;
    let write = o.long('add') || o.long('replace-all') || o.long('unset') || o.long('unset-all') || o.long('rename-section') || o.long('remove-section') || o.short('e') || o.long('edit');
    if (['set', 'unset', 'edit', 'rename-section', 'remove-section'].includes(pos[0])) {
        write = true;
        pos = pos.slice(1);
    } else if (verbs.includes(pos[0])) {
        write = false;
        pos = pos.slice(1);
    } else if (!readFlag && pos.length >= 2) write = true;
    if (!write) return [];
    const out = [];
    if (o.long('global') || o.long('system') || o.long('worktree') || o.short('f') || o.long('file')) out.push(deny('git config writes outside the local repository are not allowed'));
    const key = (pos[0] ?? '').toLowerCase();
    if (CONFIG_DENY_KEYS.some(re => re.test(key))) out.push(deny(`git config ${pos[0]} can run code or redirect git`));
    if (!out.length) out.push(ask('git config changes repository settings'));
    return out;
}

// ---------- publish, release, policy ----------

function firstWords(args, valueFlags = []) {
    const out = [];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a.startsWith('-')) {
            if (valueFlags.includes(a)) i++;
            continue;
        }
        out.push(a);
    }
    return out;
}

export function scriptName(item) {
    const p = item.program;
    if (!['npm', 'pnpm', 'yarn', 'bun'].includes(p)) return null;
    const w = firstWords(item.args, ['--filter', '-F', '--dir', '-C', '--workspace', '-w', '--prefix', '--cwd']);
    if (!w.length) return null;
    if (w[0] === 'run' || w[0] === 'run-script') return w[1] ?? null;
    if (p === 'npm') return null;
    return w[0];
}

// gh api: a write to a merge or ref endpoint, or a GraphQL mutation, is a maintainer action.
function analyzeGhApi(args) {
    let method = '';
    let write = false;
    let endpoint = '';
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === '-X' || a === '--method') method = args[++i] ?? '';
        else if (/^-X./.test(a)) method = a.slice(2);
        else if (a.startsWith('--method=')) method = a.slice(9);
        else if (['-f', '-F', '--field', '--raw-field', '--input'].includes(a)) {
            write = true;
            i++;
        } else if (/^(-[fF].|--(field|raw-field|input)=)/.test(a)) write = true;
        else if (['-H', '--header', '-q', '--jq', '-t', '--template', '--hostname', '--cache'].includes(a)) i++;
        else if (!a.startsWith('-') && !endpoint) endpoint = a;
    }
    const m = method.toUpperCase();
    const mutating = m ? m !== 'GET' : write;
    const out = [];
    if (mutating && /(\/merge|git\/refs|\/releases|\/dispatches)(\/|\?|$)/.test(endpoint)) out.push(deny(`gh api ${m || 'POST'} ${endpoint} merges, writes refs or releases; a maintainer runs it`));
    if (endpoint === 'graphql' && args.some(a => /mutation/i.test(a))) out.push(deny('a gh api GraphQL mutation cannot be checked; a maintainer runs it'));
    return out;
}

export function analyzeBuiltIns(item) {
    const out = [];
    const p = item.program;
    const w = firstWords(item.args, ['--filter', '-F', '--dir', '-C', '--workspace', '-w', '--prefix', '--registry', '--tag', '--otp', '--access']);
    if (['npm', 'pnpm', 'yarn', 'bun'].includes(p) && (w[0] === 'publish' || (w[0] === 'npm' && w[1] === 'publish'))) out.push(deny(`${p} publish releases a package; a maintainer runs it`));
    if (p === 'release-it') out.push(deny('release-it creates a release; a maintainer runs it'));
    if (p === 'lerna' && w[0] === 'publish') out.push(deny('lerna publish releases packages; a maintainer runs it'));
    if (p === 'changeset' && w[0] === 'publish') out.push(deny('changeset publish releases packages; a maintainer runs it'));
    if (p === 'gh') {
        if (w[0] === 'release') out.push(deny('gh release creates or changes a release; a maintainer runs it'));
        if (w[0] === 'workflow' && w[1] === 'run') out.push(deny('gh workflow run starts a workflow; a maintainer runs it'));
        if (w[0] === 'pr' && w[1] === 'create') out.push(ask('gh pr create opens a pull request'));
        if (w[0] === 'pr' && w[1] === 'merge') out.push(deny('gh pr merge merges a pull request; a maintainer does that'));
        if (w[0] === 'api') out.push(...analyzeGhApi(item.args.slice(item.args.indexOf('api') + 1)));
    }
    return out;
}

export function analyzePolicyCommands(item, policy) {
    const out = [];
    const script = scriptName(item);
    for (const c of policy.commands ?? []) {
        const mk = c.decision === 'deny' ? deny : ask;
        if (c.script !== undefined && script !== null && globToRegExp(c.script).test(script)) out.push(mk(`${c.script}: ${c.reason}`));
        if (c.program !== undefined && item.program === c.program) {
            // `skipArgs`: leading words to skip (fastlane's `ios`/`android`). `args`: the entry matches only these
            // first words. `exceptArgs`: it matches every first word but these, and only when the rest are key:value options.
            const words = firstWords(item.args);
            let k = 0;
            while (k < words.length && (c.skipArgs ?? []).includes(words[k])) k++;
            const first = words[k];
            const excepted = (c.exceptArgs ?? []).includes(first) && words.slice(k + 1).every(w => w.includes(':'));
            if ((!c.args || c.args.includes(first)) && !excepted) out.push(mk(`${c.program}${c.args || c.exceptArgs ? ` ${first ?? ''}`.trimEnd() : ''}: ${c.reason}`));
        }
        if (c.path !== undefined && item.args.some(a => a.replace(/\\/g, '/').replace(/^\.\//, '').endsWith(c.path))) out.push(mk(`${c.path}: ${c.reason}`));
    }
    return out;
}

// ---------- pipes and deletes ----------

export function analyzePipe(item) {
    if (item.pipedFrom && DOWNLOADERS.has(item.pipedFrom) && SHELL_TARGETS.has(item.program)) return [deny('piping a download into a shell runs unreviewed code')];
    return [];
}

export function winToPosixish(p, platform) {
    if (platform !== 'win32') return p;
    const m = /^\/([a-zA-Z])(\/.*)?$/.exec(p);
    return m ? `${m[1].toUpperCase()}:${(m[2] ?? '/').replace(/\//g, '\\')}` : p;
}

export function resolvePath(p, cwd, platform) {
    const P = platform === 'win32' ? path.win32 : path.posix;
    return P.resolve(cwd, winToPosixish(p, platform));
}

export function isInside(root, target, platform) {
    const P = platform === 'win32' ? path.win32 : path.posix;
    let a = root;
    let b = target;
    if (platform === 'win32') {
        a = a.toLowerCase();
        b = b.toLowerCase();
    }
    const rel = P.relative(a, b);
    return rel === '' || (!rel.startsWith('..') && !P.isAbsolute(rel));
}

const DELETERS = new Set(['rm', 'remove-item', 'ri', 'rd', 'rmdir', 'del', 'erase']);

export function analyzeDelete(item, ctx) {
    if (!DELETERS.has(item.program)) return [];
    let recursive = false;
    const targets = [];
    for (const a of item.args) {
        if (/^\/s$/i.test(a) && item.shell !== 'posix') recursive = true;
        else if (/^-(r|rec|recurse)$/i.test(a) && item.shell === 'powershell') recursive = true;
        else if (/^--recursive$/.test(a)) recursive = true;
        else if (/^-[a-zA-Z]+$/.test(a) && item.shell === 'posix' && /[rR]/.test(a)) recursive = true;
        else if (a.startsWith('-') && a.length > 1 && item.shell !== 'cmd') continue;
        else if (/^\/[a-z]$/i.test(a) && item.shell === 'cmd') continue;
        else targets.push(a);
    }
    if (!recursive) return [];
    const P = ctx.platform === 'win32' ? path.win32 : path.posix;
    const root = ctx.projectDir;
    const out = [];
    for (const t of targets) {
        if (/[$~]|__sub__/.test(t)) {
            out.push(deny(`recursive delete of ${t} cannot be checked; run it yourself`));
            continue;
        }
        const abs = resolvePath(t, ctx.cwd, ctx.platform);
        if (abs === P.parse(abs).root) out.push(deny('recursive delete of a filesystem root is not allowed'));
        else if (!root || !isInside(root, abs, ctx.platform)) out.push(deny(`recursive delete outside the repository (${t}) is not allowed`));
        else if (isInside(root, abs, ctx.platform) && P.relative(root, abs) === '') out.push(deny('recursive delete of the repository root is not allowed'));
        else if (/^\.git(\/|\\|$)/.test(P.relative(root, abs).replace(/\\/g, '/'))) out.push(deny('recursive delete inside .git is not allowed'));
    }
    return out;
}

export function skipPathMatch(policy, name) {
    return matchesAny(policy.secretScan?.skipPaths ?? [], name);
}
export { programName };
