---
paths:
    - "android/**"
---

Purpose: rules for the Android native project that Native Mobile Builder copies into customer apps.

-   Flavors are `dev` and `appstore` (check `android/app/build.gradle` on your line). The developer app is `devDebug`; build it with `cd android && ./gradlew assembleDevDebug`.
-   Take the compile and target SDK, Kotlin, Gradle and Java versions from the files of the line (`android/build.gradle`, `android/gradle.properties`, `android/gradle/wrapper/`). Do not copy them into docs.
-   `android/app/src/main/res` and the manifest values are written by `npm run configure` in customer copies. Do not hard-code values that configure sets.
-   Keep permissions minimal. A new permission in the manifest reaches every customer app, so call it out in the changelog.
-   Never commit keystores or `google-services.json`. `android/keystores/debug.keystore.properties` is a tracked debug configuration; do not add release signing there.
-   Patches for libraries live in `patches/` and run on `postinstall`; see the dependencies rule.
-   Build `assembleDevDebug` before you open a pull request, and check that iOS still builds if you touched a shared library.
-   Customers receive every file here on their next upgrade and lose their own edits to it. Say so in the pull request when a change is visible.
