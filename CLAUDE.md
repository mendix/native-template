<!-- Shared file: identical in mendix/native-template, native-widgets and make-it-native (repo name and guide differ). Change all three together. -->

@CONTRIBUTING.md

## Claude Code in this repository

-   Start Claude Code at the repository root: project settings and hooks load only from there.
-   Area guides in `.claude/rules/` load when you touch matching files.
-   Guardrails (details in `.claude/hooks/README.md`):
    -   denied: pushes to protected branches and tags, hook skipping, publish and release commands, staged secrets, commits on protected branches;
    -   asked: other pushes and destructive git commands.
-   These checks are best effort, not a sandbox. Branch protection and code review are the real controls.
-   Do not edit `.claude/hooks/` or `.claude/settings*.json` from a session; propose the change in a pull request.
-   When a prompt is declined, stop. Do not try another way to run the same action.
-   Personal settings go in `.claude/settings.local.json` and `CLAUDE.local.md` (both ignored by git).

`AGENTS.md` is for app developers and ships in every app built from this template. Edit it only with `.claude/rules/app-developer-guide.md` in mind.
