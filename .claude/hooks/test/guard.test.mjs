// Tests for the guard hook. Run: node --test .claude/hooks/test/guard.test.mjs
// Cases live in cases.json (one per rule row H1-H12, plus Windows paths). Repos are built in a temp folder.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { evaluate, validatePolicy } from '../lib/decide.mjs';
import { createGit } from '../lib/git.mjs';
import { expand } from '../lib/shell.mjs';
import { GUARD_VERSION } from '../guard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(path.join(here, 'cases.json'), 'utf8'));

// Token-shaped test strings are built here so that no real-looking secret sits in the repository.
const TOKENS = {
    TOKEN_AKIA: `AKIA${'ABCDEFGHIJKLMNOP'}`,
    TOKEN_GH: `ghp_${'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8'}`,
    TOKEN_PK: `-----BEGIN ${'RSA PRIVATE'} KEY-----`,
    TOKEN_JWT: `eyJ${'hbGciOiJIUzI1NiJ9'}.eyJ${'zdWIiOiIxMjM0NTY3ODkwIn0'}.${'dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'}`,
};
const fill = s => (typeof s === 'string' ? s.replace(/\{\{(\w+)\}\}/g, (m, k) => TOKENS[k] ?? m) : s);

const POLICIES = {
    default: { schemaVersion: 1, defaultBranch: 'main', protectedBranches: ['main', 'master'], commands: [], bypassMarkers: [], secretScan: { skipPaths: [] }, conventions: {} },
    base: {
        schemaVersion: 1,
        defaultBranch: 'main',
        protectedBranches: ['main', 'master', 'mx/**', 'release/**'],
        commands: [
            { script: 'reinstall', decision: 'ask', reason: 'runs git clean -dfx' },
            { script: 'release:marketplace', decision: 'deny', reason: 'publishes to the Marketplace' },
            { script: 'snyk*', decision: 'ask', reason: 'uploads dependency data' },
            { path: 'scripts/release-make-it-native.mjs', decision: 'deny', reason: 'runs the release script' },
            { program: 'fastlane', args: ['beta', 'internal', 'promote_to_production'], decision: 'deny', reason: 'uploads or signs a build' },
            { program: 'fastlane', decision: 'ask', reason: 'runs a lane' },
        ],
        bypassMarkers: [{ text: 'NATIVE_DEPENDENCY_APPROVED', reason: 'skips the native dependency check' }],
        secretScan: { skipPaths: ['configs/e2e/google-services.json'] },
        conventions: {},
    },
    lanes: {
        schemaVersion: 1,
        defaultBranch: 'main',
        protectedBranches: ['main'],
        commands: [
            { program: 'fastlane', skipArgs: ['ios', 'android'], args: ['upload_testflight', 'signed_build'], decision: 'deny', reason: 'signs or uploads a build' },
            { program: 'fastlane', skipArgs: ['ios', 'android'], exceptArgs: ['ci_build'], decision: 'ask', reason: 'runs a lane' },
        ],
        bypassMarkers: [],
        secretScan: { skipPaths: [] },
        conventions: {},
    },
    badArgs: { schemaVersion: 1, defaultBranch: 'main', protectedBranches: ['main'], commands: [{ program: 'fastlane', exceptArgs: 'ci_build', decision: 'ask', reason: 'x' }], bypassMarkers: [], secretScan: { skipPaths: [] }, conventions: {} },
    invalid: { schemaVersion: 2 },
};

const dirs = [];
function git(cwd, ...args) {
    return execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
}
function write(repo, rel, text) {
    mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
    writeFileSync(path.join(repo, rel), text);
}
const FIXTURES = {
    feature: () => {},
    'feature-trunk': r => git(r, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/trunk'),
    detached: r => git(r, 'checkout', '-q', '--detach'),
    'staged-ok': r => (write(r, 'src/a.js', 'ok\n'), git(r, 'add', 'src/a.js')),
    'staged-env': r => (write(r, '.env', 'A=1\n'), git(r, 'add', '-f', '.env')),
    'staged-env-example': r => (write(r, '.env.example', 'A=\n'), git(r, 'add', '.env.example')),
    'staged-keystore': r => (write(r, 'android/app/debug.keystore', 'x'), git(r, 'add', '-f', 'android/app/debug.keystore')),
    'staged-gs': r => (write(r, 'android/app/google-services.json', '{}'), git(r, 'add', 'android/app/google-services.json')),
    'staged-gs-skip': r => (write(r, 'configs/e2e/google-services.json', '{}'), git(r, 'add', 'configs/e2e/google-services.json')),
    'staged-token': r => (write(r, 'src/k.js', `const k = '${TOKENS.TOKEN_AKIA}';\n`), git(r, 'add', 'src/k.js')),
    'staged-pk': r => (write(r, 'src/k.txt', `${TOKENS.TOKEN_PK}\n`), git(r, 'add', 'src/k.txt')),
    'staged-jwt': r => (write(r, 'src/j.txt', `${TOKENS.TOKEN_JWT}\n`), git(r, 'add', 'src/j.txt')),
    'staged-big': r => (write(r, 'big.txt', 'x\n'.repeat(3 * 1024 * 1024)), git(r, 'add', 'big.txt')),
    'main-staged': r => (git(r, 'switch', '-q', 'main'), write(r, 'src/a.js', 'ok\n'), git(r, 'add', 'src/a.js')),
    'release-staged': r => (git(r, 'switch', '-q', '-c', 'release/19.x.x'), write(r, 'src/a.js', 'ok\n'), git(r, 'add', 'src/a.js')),
};
function buildRepo(name) {
    const r = mkdtempSync(path.join(os.tmpdir(), 'guard-test-'));
    dirs.push(r);
    git(r, 'init', '-q', '-b', 'main');
    write(r, 'README.md', 'x\n');
    git(r, 'add', 'README.md');
    git(r, 'commit', '-q', '-m', 'init');
    git(r, 'tag', 'v1.2.3');
    git(r, 'switch', '-q', '-c', 'feature/x');
    git(r, 'remote', 'add', 'origin', 'https://example.invalid/r.git');
    git(r, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main');
    FIXTURES[name]?.(r);
    return r;
}
function stubGit(s) {
    return {
        currentBranch: () => s.branch ?? null,
        remotes: () => s.remotes ?? [],
        remoteHead: (cwd, remote) => s.remoteHead?.[remote] ?? null,
        tags: () => s.tags ?? [],
        topLevel: () => null,
        stagedNames: () => s.staged ?? [],
        stagedAddedText: () => ({ text: s.diff ?? '' }),
    };
}

test.after(() => {
    for (const d of dirs) rmSync(d, { recursive: true, force: true, maxRetries: 3 });
});

for (const c of cases) {
    test(`${c.row} ${c.id}`, () => {
        let repo = null;
        let git_;
        let cwd = c.cwd;
        if (c.stub) git_ = stubGit(c.stub);
        else {
            repo = buildRepo(c.fixture ?? 'feature');
            git_ = createGit();
            cwd = repo;
        }
        const mode = c.mode ?? 'tool';
        const permission = c.permission_mode === null ? undefined : (c.permission_mode ?? 'default');
        const input = mode === 'prompt' ? { prompt: fill(c.prompt) } : { tool_name: c.toolName ?? c.tool ?? 'Bash', tool_input: { command: c.command }, cwd, permission_mode: permission };
        const policy = POLICIES[c.policy ?? 'default'];
        const r = evaluate({ mode, input, policy, git: git_, platform: c.platform ?? process.platform, projectDir: c.projectDir ?? cwd });
        assert.equal(r ? r.decision : null, c.expect, `${c.command ?? c.prompt}: ${r ? r.reason : 'no decision'}`);
        if (c.includes) assert.ok(r.reason.includes(c.includes), `reason "${r.reason}" lacks "${c.includes}"`);
    });
}

test('every rule row H1-H12 has at least one case', () => {
    const rows = new Set(cases.map(c => c.row));
    for (let i = 1; i <= 12; i++) assert.ok(rows.has(`H${i}`), `no case for H${i}`);
});

test('policy validation rejects bad shapes', () => {
    assert.ok(validatePolicy(POLICIES.base).error === undefined);
    assert.ok(validatePolicy({ ...POLICIES.base, commands: [{ decision: 'allow', reason: 'x', script: 'y' }] }).error);
    assert.ok(validatePolicy({ ...POLICIES.base, protectedBranches: 'main' }).error);
    assert.ok(validatePolicy(null).error);
    assert.ok(validatePolicy(POLICIES.lanes).error === undefined);
    assert.ok(validatePolicy(POLICIES.badArgs).error.includes('exceptArgs'));
});

test('parser: wrappers, nested shells, quotes and heredocs', () => {
    const progs = text => expand(text).items.map(i => i.program);
    assert.deepEqual(progs('env A=1 timeout 5 npx -y release-it'), ['release-it']);
    assert.deepEqual(progs('a && b || c; d | e'), ['a', 'b', 'c', 'd', 'e']);
    assert.deepEqual(progs("echo 'a && git push'"), ['echo']);
    assert.deepEqual(progs("cat <<'X'\ngit push\nX\nls"), ['cat', 'ls']);
    assert.ok(progs('bash -lc "git status"').includes('git'));
    assert.ok(progs('echo `git push`').includes('git'));
    assert.equal(expand('git push "x').unparsable, true);
});

test('guard.mjs prints a PreToolUse decision, a prompt block, and nothing for no decision', () => {
    const script = path.join(here, '..', 'guard.mjs');
    const run = (arg, input) => spawnSync(process.execPath, [script, arg], { input: JSON.stringify(input), encoding: 'utf8' });
    const repo = buildRepo('feature');
    const deny = run('tool', { tool_name: 'Bash', tool_input: { command: 'git push origin main' }, cwd: repo, permission_mode: 'default' });
    assert.equal(deny.status, 0);
    assert.equal(JSON.parse(deny.stdout).hookSpecificOutput.permissionDecision, 'deny');
    assert.equal(run('tool', { tool_name: 'Bash', tool_input: { command: 'ls' }, cwd: repo }).stdout, '');
    const block = run('prompt', { prompt: `key ${TOKENS.TOKEN_AKIA}` });
    assert.equal(JSON.parse(block.stdout).decision, 'block');
    assert.equal(run('tool', 'not json').status, 0);
});

test('GUARD_VERSION is a semver string', () => {
    assert.match(GUARD_VERSION, /^\d+\.\d+\.\d+$/);
});
