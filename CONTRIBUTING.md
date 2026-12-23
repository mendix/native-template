# Contributing to native-template

This repository is the baseline React Native app that Native Mobile Builder copies into every customer app. Every change here reaches customer apps on their next template upgrade. This guide is for contributors, human or AI assistant. You are on the `release/21.x.x` line.

<!-- Sources: README.md. -->

## Ground rules

-   Plain JavaScript, no TypeScript. Keep iOS and Android in step.
-   Verify a change by building both platforms; `scripts` in `package.json` lists any lint or test commands.
-   Never commit signing material or keys (keystores, certificates, provisioning profiles, Firebase files).
-   Never push to `master` or `release/*`. Use a fork or a feature branch and open a pull request.
-   Never run the release workflows.

<!-- Sources: package.json, .github/workflows/*.yml, .gitignore. -->

## Setup and commands

-   Node from `.nvmrc`. Then `npm ci` (see `preinstall` and `postinstall` in `package.json` for what it runs).
-   iOS: `cd ios && bundle install && bundle exec pod install`. Android: `cd android && ./gradlew assembleDevDebug`.
-   Run an app with `npx react-native run-ios` or `npx react-native run-android`.
-   `npm run configure` applies `config.json` to the native projects (Native Mobile Builder normally writes `config.json`).
-   CI builds both platforms on pull requests; `.github/workflows/` has the exact commands.

<!-- Sources: package.json scripts, android-build-custom-dev-app.yml, ios-build-custom-dev-app.yml. -->

## Branches and versions

-   `master` is the latest line. The older lines live in `release/<major>.x.x`.
-   Which template version fits which Studio Pro version is only in [`mendix_version.json`](https://github.com/mendix/native-template/blob/master/mendix_version.json). Do not copy it elsewhere.
-   Which lines still get fixes: the [Native Template release notes](https://docs.mendix.com/releasenotes/mobile/native-template/) and [Support Guidelines for Native Mobile](https://docs.mendix.com/releasenotes/mobile/native-support/).
-   A fix for an older line is its own pull request to that branch, plus one to `master`.

## Changes that ripple

-   `mendix_version.json` is read by two tools that resolve it differently: Native Mobile Builder takes the first matching key, and native-widgets CI ([`.github/scripts/determine-nt-version.mjs`](https://github.com/mendix/native-widgets/blob/main/.github/scripts/determine-nt-version.mjs)) takes the highest matching minimum. Keep the order newest first and check both readings.
-   Native dependencies must stay in step with Make It Native and with what native-widgets needs. Compare the dependency lists before you add or bump one.
-   For `mendix-native`, check its entry in `package.json`: when it is a URL, point it only at a published archive.
-   React Native upgrades: see the `react-native-upgrade` rule.
-   **Anything that changes what customers see**: `AGENTS.md`, `.gitignore`, `.gitattributes`, files you add or remove. Native Mobile Builder deletes removed files in customer copies and replaces changed ones.

## Changelog and release

-   Add a user-facing sentence under `## [Unreleased]` in `CHANGELOG.md` (Keep a Changelog). Release notes in the Mendix docs come from it.
-   Never add version headings or bump `version`; `.github/workflows/release-it.yml` does that.
-   Fill in the pull request template items.

## Commits and pull requests

-   Conventional commits are recommended (`fix: ...`, `chore: ...`). `[BUILD]` is reserved for automation.
-   Keep pull requests small. Describe how you tested iOS and Android.

## Files that ship to app developers

Everything in the repository ships in the source archive except the `export-ignore` paths in `.gitattributes`. `AGENTS.md` is the guide for app developers and ships on purpose; change it with the `app-developer-guide` rule in mind. Check what ships with `git archive HEAD | tar -t`.

## Area guides (`.claude/rules/`, loaded when you touch matching files)

-   `ios`, `android`: native projects. `dependencies-and-patches`: `package.json`, lockfile and patches.
-   `version-mapping`: `mendix_version.json` and the compatibility files. `changelog`: `CHANGELOG.md`.
-   `app-developer-guide`: the shipped `AGENTS.md`. `github-workflows`: CI. `react-native-upgrade`: upgrading React Native.

## Help

Open an issue or a pull request in this repository. For product questions use Mendix Support (see `README.md`). Never include secrets or customer data.
