// Read-only git queries for the guard. Every function takes a working directory and never throws: an
// unreadable answer is null (or an empty list), and the caller decides what that means.
import { execFileSync } from 'node:child_process';

const MAX_DIFF_BYTES = 5 * 1024 * 1024;

function run(cwd, args, { maxBuffer = 1024 * 1024, input } = {}) {
    try {
        return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'], timeout: 8000, maxBuffer, input, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
    } catch (e) {
        if (e && e.code === 'ENOBUFS') return Symbol.for('too-big');
        return null;
    }
}

export function createGit() {
    return {
        // Current branch name, or null when detached or unreadable.
        currentBranch(cwd) {
            const out = run(cwd, ['symbolic-ref', '--quiet', '--short', 'HEAD']);
            return out && typeof out === 'string' && out.trim() ? out.trim() : null;
        },
        remotes(cwd) {
            const out = run(cwd, ['remote']);
            return typeof out === 'string' ? out.split('\n').map(s => s.trim()).filter(Boolean) : [];
        },
        // Default branch of a remote from refs/remotes/<remote>/HEAD, or null.
        remoteHead(cwd, remote) {
            const out = run(cwd, ['symbolic-ref', '--quiet', `refs/remotes/${remote}/HEAD`]);
            const m = typeof out === 'string' ? /^refs\/remotes\/[^/]+\/(.+)$/.exec(out.trim()) : null;
            return m ? m[1] : null;
        },
        tags(cwd) {
            const out = run(cwd, ['tag', '--list']);
            return typeof out === 'string' ? out.split('\n').map(s => s.trim()).filter(Boolean) : [];
        },
        topLevel(cwd) {
            const out = run(cwd, ['rev-parse', '--show-toplevel']);
            return typeof out === 'string' && out.trim() ? out.trim() : null;
        },
        stagedNames(cwd) {
            const out = run(cwd, ['diff', '--cached', '--name-only', '-z', '--diff-filter=ACMR']);
            return typeof out === 'string' ? out.split('\0').filter(Boolean) : [];
        },
        // Added lines of the staged diff. Returns {text} or {tooBig: true}; binary files are skipped by git.
        stagedAddedText(cwd) {
            const out = run(cwd, ['diff', '--cached', '--no-color', '--no-ext-diff', '--diff-filter=ACMR', '-U0'], { maxBuffer: MAX_DIFF_BYTES });
            if (out === Symbol.for('too-big')) return { tooBig: true };
            if (typeof out !== 'string') return { text: '' };
            return { text: out.split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++')).join('\n') };
        },
    };
}
