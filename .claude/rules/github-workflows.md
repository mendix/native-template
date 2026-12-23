---
paths:
    - ".github/**"
---

Purpose: rules for editing GitHub Actions workflows and scripts in this repository.

<!-- Shared file: identical in mendix/native-template, native-widgets and make-it-native. Change all three together. -->

-   Read secrets only from repository, environment or organization secrets (`${{ secrets.NAME }}`). Never write a secret value, token or key into a workflow, script or log.
-   Where a job signs or uploads through an environment with required reviewers, keep that protection and keep those secrets in the environment.
-   Pin third-party actions to a full commit SHA and keep the version in a trailing comment.
-   Never use `pull_request_target` or `workflow_run` with a checkout of pull request code. If you need write permissions, split the workflow so that untrusted code never runs with them.
-   Give each job the least `permissions` it needs.
-   Do not start release, publish or `workflow_dispatch` runs from a session. Those are maintainer actions.
-   Where a workflow runs on both Windows and Linux runners, avoid shell-only syntax in the shared steps and set `shell:` explicitly where it matters.
-   Treat user-controlled values (branch names, titles, commit messages) as untrusted. Pass them through `env:` instead of interpolating them into `run:`.
-   After a change, re-read the workflow for the events and branches it runs on. CI changes are reviewed more strictly than code changes.
