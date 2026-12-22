// Decision logic: combines the findings of every simple command into one decision.
import path from 'node:path';
import { expand } from './shell.mjs';
import { analyzeBuiltIns, analyzeDelete, analyzeGit, analyzePipe, analyzePolicyCommands, resolvePath } from './commands.mjs';
import { tokenHits } from './secrets.mjs';

// Permission modes in which a hook `ask` shows a prompt that a human answers. In every other mode an ask
// becomes a deny that tells the user to run the command themselves. Until a manual check with a real session says otherwise (auto mode is not included), this list is the safe default.
export const ASK_MODES = ['default', 'acceptEdits', 'plan'];
export const RISKY_WORDS = /\b(push|commit|publish|release|fastlane)\b/i;

const LAUNCHERS = new Set(['start-process', 'saps', 'start', 'invoke-command', 'icm', 'invoke-item', 'ii', '.', 'source']);

const DEFAULT_POLICY = { schemaVersion: 1, defaultBranch: 'main', protectedBranches: ['main', 'master'], commands: [], bypassMarkers: [], secretScan: { skipPaths: [] }, conventions: {} };

// Returns {policy} or {policy: default, error}. An error makes push and commit a deny.
export function validatePolicy(raw) {
    const err = [];
    const p = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
    if (!p) return { policy: DEFAULT_POLICY, error: 'not a JSON object' };
    if (p.schemaVersion !== 1) err.push('schemaVersion must be 1');
    if (typeof p.defaultBranch !== 'string' || !p.defaultBranch) err.push('defaultBranch must be a string');
    const strs = a => Array.isArray(a) && a.every(x => typeof x === 'string');
    if (!strs(p.protectedBranches)) err.push('protectedBranches must be a list of strings');
    if (!Array.isArray(p.commands) || !p.commands.every(c => c && ['ask', 'deny'].includes(c.decision) && typeof c.reason === 'string' && ['script', 'program', 'path'].some(k => typeof c[k] === 'string'))) err.push('commands entries need decision, reason and one of script, program or path');
    else if (!p.commands.every(c => ['args', 'exceptArgs', 'skipArgs'].every(k => c[k] === undefined || strs(c[k])))) err.push('commands args, exceptArgs and skipArgs must be lists of strings');
    if (!Array.isArray(p.bypassMarkers) || !p.bypassMarkers.every(m => m && typeof m.text === 'string' && typeof m.reason === 'string')) err.push('bypassMarkers entries need text and reason');
    if (!p.secretScan || !strs(p.secretScan.skipPaths)) err.push('secretScan.skipPaths must be a list of strings');
    if (p.conventions !== undefined && (typeof p.conventions !== 'object' || p.conventions === null)) err.push('conventions must be an object');
    return err.length ? { policy: DEFAULT_POLICY, error: err.join('; ') } : { policy: p };
}

const RANK = { deny: 2, ask: 1 };

function combine(findings) {
    if (!findings.length) return null;
    const top = Math.max(...findings.map(f => RANK[f.decision]));
    const same = findings.filter(f => RANK[f.decision] === top);
    const reasons = [...new Set(same.map(f => f.reason))];
    return { decision: top === 2 ? 'deny' : 'ask', reason: reasons.join('; ') };
}

function applyAskModes(result, input) {
    if (!result || result.decision !== 'ask') return result;
    const mode = input?.permission_mode;
    if (ASK_MODES.includes(mode)) return result;
    return { decision: 'deny', reason: `${result.reason}; this needs your confirmation, but permission mode ${mode ? `"${mode}"` : '(unknown)'} cannot ask. Run it yourself` };
}

// evaluate({mode, input, policy, git, platform, projectDir}) -> null | {decision, reason}
export function evaluate({ mode, input, policy: rawPolicy, git, platform = process.platform, projectDir }) {
    const v = rawPolicy && rawPolicy.__error ? { policy: DEFAULT_POLICY, error: rawPolicy.__error } : rawPolicy ? validatePolicy(rawPolicy) : { policy: DEFAULT_POLICY };
    const policy = v.policy;
    if (mode === 'prompt') {
        const hits = tokenHits(String(input?.prompt ?? ''));
        if (!hits.length) return null;
        return { decision: 'block', reason: `Your prompt contains what looks like a secret (${hits.map(h => h.pattern).join(', ')}). It was not sent. Remove it and try again.` };
    }
    if (input?.tool_name && !['Bash', 'PowerShell'].includes(input.tool_name)) return null;
    const command = String(input?.tool_input?.command ?? '');
    if (!command.trim()) return null;
    const shell = input.tool_name === 'PowerShell' ? 'powershell' : 'posix';
    let cwd = input.cwd || process.cwd();
    const proj = projectDir || input.cwd || cwd;
    const exp = expand(command, { shell });
    const findings = [];
    if (exp.unparsable && RISKY_WORDS.test(command)) findings.push({ decision: 'deny', reason: 'the command could not be parsed and mentions push, commit, publish, release or fastlane; run it yourself' });
    const ctx = { policy, git, platform, projectDir: proj, cwd, invalidPolicy: v.error, resolveDir: (base, p) => resolvePath(p, base, platform) };
    for (const item of exp.items) {
        if (['cd', 'pushd', 'set-location', 'sl', 'chdir'].includes(item.program) && item.args[0] && !/[$~]|__sub__/.test(item.args[0])) {
            ctx.cwd = resolvePath(item.args[0], ctx.cwd, platform);
            continue;
        }
        if (/^\$|__sub__/.test(item.program) && RISKY_WORDS.test(command)) {
            findings.push({ decision: 'deny', reason: 'the program name is built from a variable or a substitution and the command mentions push, commit, publish, release or fastlane; run it yourself' });
            continue;
        }
        if (LAUNCHERS.has(item.program) && RISKY_WORDS.test([item.program, ...item.args].join(' '))) {
            findings.push({ decision: 'deny', reason: `${item.program} would start push, commit, publish or release outside the checks; run it yourself` });
            continue;
        }
        if (item.program === 'git') findings.push(...analyzeGit(item, ctx));
        findings.push(...analyzeBuiltIns(item), ...analyzePolicyCommands(item, policy), ...analyzePipe(item), ...analyzeDelete(item, ctx));
    }
    return applyAskModes(combine(findings), input);
}

export { path };
