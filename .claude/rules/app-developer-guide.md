---
paths:
    - "AGENTS.md"
---

Purpose: rules for editing `AGENTS.md`, the guide for app developers that ships in every app built from this template.

-   The audience is customers, not contributors. Write for a developer who has only their own app and no access to this repository's contributor files.
-   The file is copied into every customer app and is overwritten on every template upgrade. Anything you change reaches customers on their next upgrade.
-   Keep it at most 150 lines. It is the only always-on file for customers.
-   Use public wording. Every statement about Native Mobile Builder behaviour carries a date (`as of YYYY-MM-DD`) and is re-verified before you change it.
-   Do not mention files that are not in the archive (`.claude/`, `CLAUDE.md`, `CONTRIBUTING.md`), except the single line that sends contributors to `CONTRIBUTING.md` and the advice that customers keep their own `CLAUDE.md`.
-   Every command must work in a customer copy, which has no `.github/` folder. Link to upstream workflows instead of naming local paths.
-   Take versions and tool names from the files of this line; never copy them. Docs links must be checked (HTTP 200 and the right title).
-   Change it on every supported line (`master` and the `release/*` lines that ship it), and re-verify the commands on each.
-   Add a `CHANGELOG.md` line under `## [Unreleased]` when the guidance changes materially.
