#!/usr/bin/env node
// Guard hook for Claude Code: checks Bash and PowerShell commands (mode `tool`) and prompts (mode `prompt`).
// Dependency-free (Node built-ins and git only). It never writes files, never uses the network and logs nothing.
// Best effort, not a sandbox: it reads the command text. Server-side branch and tag protection stays the real control.
// Module map: lib/shell.mjs (parsing), lib/git.mjs (read-only git), lib/commands.mjs (rules), lib/secrets.mjs, lib/decide.mjs.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { evaluate, RISKY_WORDS } from './lib/decide.mjs';
import { createGit } from './lib/git.mjs';

export const GUARD_VERSION = '1.0.0';

function loadPolicy() {
    const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'policy.json');
    try {
        return JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
        return { __error: `cannot read policy.json: ${e.message}` };
    }
}

function emit(mode, result) {
    if (!result) return;
    if (mode === 'prompt') {
        process.stdout.write(`${JSON.stringify({ decision: 'block', reason: result.reason })}\n`);
        return;
    }
    process.stdout.write(`${JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: result.decision, permissionDecisionReason: `Repository guard: ${result.reason}` } })}\n`);
}

function main() {
    const mode = process.argv[2] === 'prompt' ? 'prompt' : 'tool';
    let raw = '';
    try {
        raw = readFileSync(0, 'utf8');
    } catch {
        return;
    }
    let input;
    try {
        input = JSON.parse(raw);
    } catch {
        if (mode === 'tool' && RISKY_WORDS.test(raw)) emit(mode, { decision: 'deny', reason: 'the hook input could not be read; run the command yourself' });
        return;
    }
    try {
        emit(mode, evaluate({ mode, input, policy: loadPolicy(), git: createGit(), platform: process.platform, projectDir: process.env.CLAUDE_PROJECT_DIR }));
    } catch (e) {
        const text = String(input?.tool_input?.command ?? '');
        if (mode === 'tool' && RISKY_WORDS.test(text)) emit(mode, { decision: 'deny', reason: `the guard failed (${e.message}); run the command yourself` });
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
