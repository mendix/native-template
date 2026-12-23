# Guard hooks for Claude Code

<!-- Shared file: identical in mendix/native-template, native-widgets and make-it-native. Change all three together. -->

These hooks run in Claude Code sessions in this repository. They do nothing for people who do not use Claude Code.
This folder is export-ignored: it is in the repository but never reaches app projects.

## What runs

`guard.mjs` is registered in `.claude/settings.json` for two events: before a `Bash` or `PowerShell` tool call (`tool`) and when you submit a prompt (`prompt`). It reads the hook input, decides, and prints one JSON decision (or nothing). Per-repository data is in `policy.json`.

| Rule | Command                                                                                                                                                                         | Decision                                            |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| H1   | `git push` to a protected branch or a tag; `--mirror`, `--all`, `--delete`, wildcard refspecs; an implicit target, a URL or unknown remote; `--no-verify`; from a detached HEAD | deny                                                |
| H2   | `git push <remote> <branch>` to another branch (force also asks)                                                                                                                | ask                                                 |
| H3   | skipping hooks: `--no-verify`, `git -c`, `--git-dir`, `--work-tree`, hook-skip environment variables (`HUSKY`, `SKIP`, `LEFTHOOK`, `GIT_DIR`, ...)                              | deny                                                |
| H4   | `git commit -a`, `-i`, `-o`, with paths, or on a protected or detached branch                                                                                                   | deny                                                |
| H5   | `git commit` with a staged secret file or token pattern (names only are reported)                                                                                               | deny; a very large diff or a JWT-shaped string asks |
| H6   | a commit message that contains a bypass marker from `policy.json`                                                                                                               | ask                                                 |
| H7   | amend, fixup, squash, `reset --hard`, `clean`, `checkout --`, `restore`, `stash`, `branch -d/-D/-f`, `rebase`, `tag`, `update-ref`                                              | ask                                                 |
| H8   | `filter-branch`, `filter-repo`, `replace`; risky or global `git config` writes                                                                                                  | deny (other local writes ask)                       |
| H9   | `npm publish`, `pnpm publish`, `yarn npm publish`, `release-it`, `gh release`, `gh workflow run`, plus the `commands` deny entries in `policy.json`                             | deny                                                |
| H10  | `gh pr create`, plus the `commands` ask entries in `policy.json`                                                                                                                | ask                                                 |
| H11  | piping a download into a shell; recursive delete outside the repository or of the root, `.git`, `/` or `~`                                                                      | deny                                                |
| H12  | a prompt that contains a token or private key                                                                                                                                   | block                                               |

`commands` entries in `policy.json` match an npm `script`, a `path` among the arguments, or a `program`. A `program` entry can narrow on the first word: `args` lists the words it matches, `exceptArgs` the words it lets through (only when every later word is a `key:value` option), and `skipArgs` the leading words it passes over first, such as fastlane's `ios` and `android`.

The most restrictive decision wins. An `ask` only appears as a prompt in the permission modes `default`, `acceptEdits`, `plan` and `auto`. In every other mode it becomes a deny that tells you to run the command yourself. An internal error is a deny only when the command mentions push, commit, publish, release or fastlane.

## Limits

-   It reads command text. It is not a sandbox: a script, an alias or an unusual shell construct can get past it. Branch and tag protection on the server stay the real controls.
-   `permissions` in `.claude/settings.json` cover files (secrets, lockfiles, generated output); this guard covers commands.
-   It never writes files, uses the network or logs anything.

## Requirements

Node.js 18 or newer and `git` on the path. No npm packages. On Windows it works with Git Bash and with PowerShell. Paths arrive with backslashes and `${CLAUDE_PROJECT_DIR}` is substituted by Claude Code; the command runs as `node` with no shell.

## Test

```
node --test .claude/hooks/test/guard.test.mjs
```

The cases are in `test/cases.json`, one per rule row plus Windows paths. The tests build temporary git repositories and change nothing in this one.

## Change it

Edit the files in a pull request, never from a session (`Edit(/.claude/hooks/**)` is denied). `guard.mjs`, `lib/`, `test/` and this file are shared across the three repositories and carry `GUARD_VERSION`; change them everywhere together. Add a case to `cases.json` for every rule you change. How to switch the hooks off for yourself has not been confirmed with a real session yet; until it is, ask a maintainer rather than editing the hook files.
