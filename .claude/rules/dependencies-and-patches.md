---
paths:
    - "package.json"
    - "package-lock.json"
    - "patches/**"
    - "intermediary-patches/**"
    - "stale_files"
    - "scripts/**"
---

Purpose: rules for `package.json`, the lockfile and the patches in this template.

-   The package manager is npm (`package-lock.json`, `legacy-peer-deps=true` in `.npmrc`). Change `package.json` and let npm update the lockfile; never edit the lockfile by hand (the settings deny it).
-   Native Mobile Builder rewrites `package.json` dependencies in customer copies: native dependencies that widgets and modules declare are overlaid, and the module's version wins. A dependency you add here must not collide with one that a Marketplace module declares; compare with native-widgets and make-it-native first.
-   Pin exact versions for native libraries. For `mendix-native`, check its entry in `package.json`: when it is a URL, point it only at a published archive.
-   `postinstall` runs `patches/apply-patches.js`, which runs patch-package on `patches/*.patch`. A patch file is named after the package version it applies to. When you bump the package, regenerate the patch with the new version in its name and delete the old one.
-   `intermediary-patches/` holds patches for optional libraries. `apply-patches.js` copies one into `patches/` only when its library is installed, and removes it otherwise. A new optional patch needs an entry in `patchOperations` in that script.
-   `stale_files` lists files that `preinstall` removes. Add a path only for a file that earlier versions shipped and that now breaks installs.
-   Every dependency change needs a `CHANGELOG.md` line under `## [Unreleased]` and a build of both platforms.
-   Removing a file or a dependency deletes it in customer copies on upgrade. Say so in the pull request.
