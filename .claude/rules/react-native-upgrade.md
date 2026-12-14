---
paths:
    - "package.json"
    - "patches/**"
    - "ios/Podfile"
    - "android/build.gradle"
    - "android/gradle.properties"
---

Purpose: how to upgrade React Native and its toolchain in this repository without breaking the other Mendix mobile repositories.

<!-- Shared file: identical in mendix/native-template, native-widgets and make-it-native. Change all three together. -->

## Order of an upgrade

1.  Read the React Native release notes and the [Upgrade Helper](https://react-native-community.github.io/upgrade-helper/) diff for your versions.
2.  Upgrade the tooling that the new version needs first (Node, the package manager, widgets or CLI tools), then this repository, then the repositories that consume it.
3.  Change `react-native`, the matching `@react-native/*` packages (babel preset, metro config, jest preset), `react` and `react-dom` together. Keep React overrides and aligned versions in sync across every package that declares them.
4.  Regenerate patches against the new versions. A patch file is named after the package version it applies to; an old patch that no longer matches must be deleted, not edited into a different version.
5.  Update the native side: Pods and the Podfile, Gradle, the Android Gradle plugin, Kotlin and the compile and target SDK levels. Take the numbers from the new template of that React Native version, not from memory.
6.  Check Hermes compatibility. A bundle compiled for one Hermes bytecode version does not load in another, so confirm which compiler the app and the tools use.
7.  Build both platforms from a clean checkout. Run the unit tests and, where the repository has them, the end-to-end tests. Run the Windows CI jobs too.

## Lessons that repeat

-   Name the jest preset by package name (`@react-native/jest-preset`), not by a relative path, so that a single copy of React is resolved on every platform.
-   With newer TypeScript settings (`moduleResolution` `node16` or `bundler`), React Native types are exposed through package `exports`. A change to `module` can also change how dynamic `import()` behaves, so run the full release flow and not only the unit tests.
-   On Windows CI the temp folder can be a short path (`RUNNER~1`). Two spellings of one path can load two copies of a package, which breaks React hooks. Prefer resolution by package name.
-   Example (as of 2026-12-11; re-verify: the `react-native` entry in each `package.json`): the upgrade to React Native 0.88 and React 19.3 touched jest, TypeScript, patches and CI in every repository.
-   Never copy version numbers into documentation. Point to the file that holds them.

## Before you open the pull request

-   List every file you changed outside source code (lockfiles, patches, Gradle, Podfile) in the description.
-   Say which platforms and versions you built and ran on.
