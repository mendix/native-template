---
paths:
    - "ios/**"
---

Purpose: rules for the iOS native project that Native Mobile Builder copies into customer apps.

-   Follow the project that exists: the Swift app delegate files, the `Dev` and app schemes in `ios/nativeTemplate.xcodeproj`, and `ios/Podfile`. Read the line's `ios/` folder before you copy a pattern from another line.
-   `ios/Config/*.xcconfig` and the Info.plist values are written by `npm run configure` from `config.json` in customer copies. Do not hard-code values that configure sets.
-   Do not hand-edit `ios/Podfile.lock` (it is generated and denied by the settings). Change the Podfile or `package.json`, then run `bundle exec pod install`.
-   Edit the Xcode project file only in Xcode, and review the diff: unrelated reordering makes upgrades noisy for customers.
-   Keep the privacy manifest (`PrivacyInfo.xcprivacy`) in step with the libraries you add.
-   Never commit signing material, provisioning profiles or `GoogleService-Info.plist`.
-   Build the `Dev` scheme on a simulator and a device before you open a pull request, and check that Android still builds if you touched a shared library.
-   Customers receive every file here on their next upgrade and lose their own edits to it. Say so in the pull request when a change is visible.
