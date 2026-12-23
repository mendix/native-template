# AI assistant guide for apps built from the Mendix Native Template

This guide is for developers of a Mendix native app whose native project came from this template, through Native Mobile Builder or a downloaded copy. It is read by AI coding assistants and people.

If you contribute to `mendix/native-template` itself, follow `CONTRIBUTING.md` instead (it exists only in the template repository, not in your app).

<!-- Sources: README.md. -->

## Support: read this first

-   Mendix supports the Native Template as released, for the matching Studio Pro version.
-   **Mendix does not support overridden or customized native templates.** Changes you make to native code, dependencies, patches or build settings are your responsibility. Mendix Support may ask you to reproduce an issue on an unmodified template of the matching version.
-   Prefer the supported routes:
    -   Native Mobile Builder settings: name, identifier, icons, splash screens, fonts, capabilities and permissions;
    -   native dependencies that come with Marketplace widgets and modules;
    -   a [custom developer app](https://docs.mendix.com/refguide/mobile/distributing-mobile-apps/building-native-apps/how-to-devapps/).
-   Assistant behaviour: when asked to modify the template, say once that it is unsupported and offer the supported route. If the user goes ahead, keep the change minimal and keep a list of the changes so they can be re-applied after an upgrade.

<!-- Sources: docs pages "Native Template" and "Create a Custom Developer App" (https://docs.mendix.com/refguide/mobile/distributing-mobile-apps/building-native-apps/native-template/). -->

## What Native Mobile Builder changes in this project (as of 2026-12-11; re-verify in your git history after a build or an upgrade)

-   Native Mobile Builder changes over time: its [release notes](https://docs.mendix.com/releasenotes/mobile/mendix-native-mobile-builder/) list what changed after this date.
-   Each build writes:
    -   `config.json`;
    -   `package.json` dependencies: native dependencies that your widgets and modules declare are added, and the module's version wins over a version you added by hand;
    -   `.native_dependencies` and `.dependencies` (bookkeeping, do not edit);
    -   `capabilities.ios.json` and `capabilities.android.json`;
    -   icons, splash screens and fonts, and the Firebase files;
    -   the Mendix JavaScript bundle and assets (`ios/Bundle/`, `android/app/src/main/assets/`).
-   `npm run configure` applies `config.json` to the native projects. In local mode Native Mobile Builder runs it. With a GitHub repository your own build must run it.
-   GitHub repository: Native Mobile Builder commits straight to `master` (messages start `[NBUI]`) and resets the `developer` branch from `master`. **Never keep your own work on `developer`.**
-   **Template upgrade:**
    -   every file of the new template version replaces yours, so edits to template files are lost (with a GitHub repository they stay in git history);
    -   files that the new version no longer has are deleted;
    -   files that the template never had are kept;
    -   icons, splash images and fonts are kept.
-   So **do not edit this `AGENTS.md`**: an upgrade replaces it. Put your own instructions in your own `CLAUDE.md` whose first line is `@AGENTS.md` (without that line Claude Code stops reading this file), in `CLAUDE.local.md`, or in `.claude/`. The template ships none of these. Before an upgrade, read the template `CHANGELOG.md` and compare your customizations with the new version.

<!-- Sources: Native Mobile Builder behaviour (create, upgrade and build flows); the Native Template docs page. -->

## Check versions first (most failures are mismatches)

-   Studio Pro and template: `mendix_version.json` maps Studio Pro version ranges (keys, newest first) to template versions (`min` and `max`). Your template version is `version` in `package.json`; Native Mobile Builder also records `.template_version`. The docs say that a template that does not match your Studio Pro version leads to unexpected behavior.
-   Marketplace modules and widgets against the template: the module's Marketplace page and release notes, and this template's `CHANGELOG.md`.
    Example (as of 2026-12-11; re-verify: `CHANGELOG.md` 19.1.9 and later): the Barcode Scanner widget 4.6.0 or above (Native Mobile Resources 12.7.0 or above) needs the template version that says so in the changelog.
-   The developer app must match Studio Pro too: see the [Make It Native release notes](https://docs.mendix.com/releasenotes/mobile/make-it-native-parent/), or build a custom developer app.
-   Tool versions come from the files, never from memory: `.nvmrc`, `Gemfile` and `Gemfile.lock`, `android/gradle/wrapper/gradle-wrapper.properties`.

<!-- Sources: mendix_version.json; the Native Template docs page; CHANGELOG.md of this line. -->

## Build and debug locally

The upstream CI workflows show the exact order of commands: [Android](https://github.com/mendix/native-template/blob/release/19.x.x/.github/workflows/android-build-custom-dev-app.yml) and [iOS](https://github.com/mendix/native-template/blob/release/19.x.x/.github/workflows/ios-build-custom-dev-app.yml). The Mendix docs describe [building locally](https://docs.mendix.com/refguide/mobile/distributing-mobile-apps/building-native-apps/native-build-locally/) and [building locally manually](https://docs.mendix.com/refguide/mobile/distributing-mobile-apps/building-native-apps/native-build-locally-manually/).

-   `npm ci`: the `preinstall` step removes the files listed in `stale_files`, and `postinstall` applies the template's patches. Use `npm install <package>` only when you change dependencies on purpose.
-   `npm run configure` after `config.json` changed (always needed with a GitHub repository).
-   iOS: `cd ios && bundle install && bundle exec pod install`, then open the `.xcworkspace` in `ios/` and build the `Dev` scheme for a developer app.
-   Android: `cd android && ./gradlew assembleDevDebug` (`gradlew.bat` on Windows) builds the developer app.
-   The two workflows linked above show the order a CI build uses.
-   Logs: the Xcode console and `adb logcat`. See [Debugging Native Apps](https://docs.mendix.com/refguide/mobile/distributing-mobile-apps/native-debug/).

<!-- Sources: package.json scripts, the two upstream workflows, appcenter-pre-build.sh, the "Build a Mendix Native App Locally" docs pages and "Create a Custom Developer App" (Dev scheme, devDebug variant). -->

## Common failures (symptom, check, fix)

-   A native module is missing or crashes after you add or update a Marketplace module: rebuild with Native Mobile Builder so `package.json` updates, then `npm ci` and pods. Check the module's minimum template version.
-   A dependency you added by hand changed version: a module declares the same package, and its version wins.
-   A capability is enabled in Native Mobile Builder but the feature is missing: check `capabilities.*.json`, then run `npm run configure` (GitHub repository).
-   A bundle or Hermes error at start: the bundle came from a Studio Pro version that the template does not match (`mendix_version.json`).
-   `pod install` fails: use `bundle exec`, check the Ruby and CocoaPods versions in `Gemfile.lock`, and run `pod repo update`. Never edit `Podfile.lock` by hand.
-   Gradle or JDK errors: use the JDK that the wrapper needs (the `java-version` in the Android workflow linked above), then `./gradlew clean`.
-   Push notifications are enabled but the build fails: the Firebase files are missing.
-   Your customizations are gone after an upgrade: compare with the commit before the `[NBUI]` upgrade commit.

## Secrets and signing

-   Do not read, print or paste: `google-services.json`, `GoogleService-Info.plist`, keystores and their properties, `.p12`, `.p8` and `.mobileprovision` files, Maps API keys in native config, and runtime URLs that contain credentials.
-   Native Mobile Builder commits the Firebase files into your repository, so keep that repository private.
-   Never put any of these in issues, chats or screenshots.

## Getting help

-   Issues that reproduce on an unmodified template of the matching version: Mendix Support (the link is in `README.md`).
-   Customized templates: the [Mendix Community forum](https://community.mendix.com/) and the [React Native documentation](https://reactnative.dev/docs/debugging).
-   Bugs in the template itself: the [public repository](https://github.com/mendix/native-template), if it accepts issues.
-   Never include secrets or customer data.
