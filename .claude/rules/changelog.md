---
paths:
    - "CHANGELOG.md"
---

Purpose: how to write `CHANGELOG.md`, which feeds the release notes in the Mendix docs.

-   Format: Keep a Changelog. Add one sentence per change under `## [Unreleased]`; the release workflow turns that heading into a version section.
-   Never add a version heading and never bump `version` in `package.json`.
-   Write for app developers, in the past tense with "We": "We fixed an issue where ...", "We upgraded ...".
-   Say what the user sees and which platform is affected. Name a Marketplace widget or module version only when a requirement changed.
-   Breaking changes (a removed library, a changed minimum Studio Pro version, a new permission) must say what the app developer has to do.
-   A change to the customer guide `AGENTS.md`, `.gitignore` or any shipped file that customers will notice gets a line too.
-   Do not use internal ticket keys or names.
