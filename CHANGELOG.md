# Changelog

All notable changes to this template will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

- We added fastlane lanes in `fastlane/Fastfile` and a GitHub Actions workflow in `fastlane/github-actions/` that build signed Android and iOS apps, and can publish them to Google Play and TestFlight. To use the workflow, copy it to `.github/workflows/` in your app's repository.
- We fixed an issue on iOS where text inputs were not moved above the on-screen keyboard, so the keyboard could cover the input being edited.
- We fixed an issue on Android where building the app module directly (for example `./gradlew :app:assembleAppstoreRelease`) failed at the CMake configure step for most native libraries. We removed `org.gradle.configureondemand=true` from `android/gradle.properties`.

## [21.0.2] - 2026-12-14

- We fixed an issue where the Android release build failed in `:react-native-geocoder:checkReleaseAarMetadata` for apps using the Maps widget or the Geocode and Reverse geocode actions. The react-native-geocoder patch now uses the compile and target SDK versions of the template.
- We fixed an issue on Android where the splash screen was stretched. The splash image now keeps its aspect ratio and is centered on all screen sizes.

## [21.0.1] - 2026-11-17

- We fixed an issue on Android 15 and above where the last word of some single-line texts, such as a button caption, could be cut off.

## [21.0.0] - 2026-11-12

- We upgraded React Native to 0.88.0. On iOS the app now uses the scene-based lifecycle (`SceneDelegate`).
- The app now uses Hermes V1 (HBC bytecode version 99). JavaScript bundles compiled with Hermes 0.16.0 (bytecode version 96) can no longer be loaded and must be compiled with hermes-compiler 260318099.0.4.
- We upgraded Android to Gradle 9.4.1, Kotlin 2.2.0, and compile SDK / build tools 37.
- We upgraded @op-engineering/op-sqlite to 18.2.5, react-native-gesture-handler to 2.33.0, react-native-reanimated to 4.7.1, react-native-worklets to 0.13.0, react-native-screens to 4.28.0, react-native-blob-util to 0.24.11, react-native-safe-area-context to 5.8.1, @react-native-community/cli to 20.2.0, and the @react-native-vector-icons/* family to 13.x.
- We fixed an issue on iOS where a deep link that cold started the app was not delivered to React Native, causing `Linking.getInitialURL()` to return `null`.
- We removed some unused Android Permissions coming in from Manifest mergers.
- We removed react-native-track-player, since the Play sound action of Native Mobile Resources now uses react-native-sound, which the action declares as its own native dependency. This also fixes a crash on Android when opening the Video Player widget, caused by react-native-track-player bringing in an older ExoPlayer version alongside the one used by react-native-video.
- We fixed an issue on Android where the splash screen was stretched. The splash image now keeps its aspect ratio and is centered on all screen sizes.
- We excluded react-native-vision-camera-barcode-scanner from iOS. The Barcode Scanner widget only uses it on Android; on iOS it uses Apple's built-in scanner from react-native-vision-camera.
- This version of Native Template is required for the Barcode Scanner widget version 4.6.0 or above (Native Mobile Resources version 12.7.0 or above).
- We updated react-native-video from v6.19.2 to v6.19.3.

## [20.0.2] - 2026-10-28

- We fixed an issue on iOS where a deep link that cold started the app was not delivered to React Native, causing `Linking.getInitialURL()` to return `null`.
- We removed some unused Android Permissions coming in from Manifest mergers.
- We fixed an issue on Android where the "Clear data" checkbox on the starting page of the Developer App was hidden behind the bottom navigation bar due to edge-to-edge.

## [19.1.6] - 2026-09-16

- We migrated iOS to the UIKit scene delegate lifecycle.

## [19.1.5] - 2026-09-01

- We addressed a random scenario where gradle would resolve to using the Hermes v1 compiler instead of the old hermes override in gradle.properties. This would throw issues with "...bytecode mismatch...".

## [20.0.1] - 2026-08-24

- We hardened the Android main screen against overlay and tapjacking attacks, and removed the unused `SYSTEM_ALERT_WINDOW` permission.

## [20.0.0] - 2026-08-03

- We fixed an issue that could cause iOS apps to restart repeatedly after an OTA update.
- Replaced @notifee/react-native with react-native-notify-kit library.
- We addressed an issue on iOS, where a iOS-system dialogue would pop up during app startup, requesting a password. This was identified as part of Keychain read queries when a one-time keychain migration occurred.

## [19.1.0] - 2026-06-03

- We updated the react-native to v0.84.1

## [19.0.5] - 2026-05-12

- We fixed the CocoaPods installation issue that was caused by object version 70.

## [19.0.4] - 2026-05-04

- We updated vulnerable `okhttp`, `jackson`, and `security-crypto` dependencies.

## [19.0.3] - 2026-04-29

- We resolved an issue that version logs events are not getting recorded in firebase for Android
- We fixed an issue occurring when building apps in Xcode 26.4 or newer

## [19.0.2] - 2026-04-22

- We updated `mendix-native` to v0.4.1, strengthening Android cookie encryption by migrating from `AES/CBC/PKCS7Padding` to `AES/GCM/NoPadding`.

## [19.0.1] - 2026-04-22

- We fixed an iOS build issue introduced by the React Native `0.83.4` upgrade by removing the incorrect `override` keyword from AppDelegate application lifecycle methods.

## [19.0.0] - 2026-04-20

- We upgraded the core stack to React Native `0.83.4` and aligned related React dependencies.
- We upgraded multiple React Native ecosystem dependencies for compatibility and stability (including CLI, navigation, animation, media, and platform modules).
- We migrated from `react-native-vector-icons` to the scoped `@react-native-vector-icons/*` package set.
- We updated `.gitignore` to more precisely exclude `node_modules` directories in specific locations.
- We added a new dependency for `@shopify/flash-list` to support the migration from FlatList to FlashList.
- We upgraded `react-native-tab-view` from 3.5.2 to 4.3.0.
- Fix the iOS builds crashing when building with Xcode 26.
- We resolved an issue that version logs events are not getting recorded in firebase for Android.

## [17.0.4] - 2026-01-22

- We added the `LocationWhenInUse` permission to the iOS configuration to support react-native-permissions.

## [17.0.3] - 2026-01-15

- We removed leftover Detox references from the Android build files. This fixes an issue where generating Android APKs would fail due to Detox dependencies not being found.

## [17.0.2] - 2026-01-12

- We updated mendix-native to v0.3.1, enabling session cookie persistence and restoration on iOS.

## [17.0.1] - 2025-12-24

- We changed NSAppTransportSecurity of the production version of the project to false. For dev testing, we added Info-dev.plist.

## [17.0.0] - 2025-12-22

- We updated the native-template for compatibility with React v19 and React Native v0.78.2. This brings performance, stability improvements, and new features.
- We updated the version of mendix-native to v0.3.0 to fix iOS native file system issue.

## [16.1.0] - 2025-11-30

- We have improved the styling where edge-to-edge mode is enabled.

## [16.0.0] - 2025-11-20

- We have updated native template to support react native new architecture.

## [15.4.4] - 2025-11-10

- We updated version of op-sqlite to 15.0.7
- We updated version of @mendix/native to 10.3.1
- We have migrated from `react-native-splash-screen@3.2.0` to `react-native-bootsplash@^7.7.0` for better splash screen support and autolinking compatibility.

## [15.4.3] - 2025-11-05

- We updated the version of @mendix/native to 10.3.0 to fix the components.json errors.

## [15.4.2] - 2025-11-27

- We have installed react-native-edge-to-edge to fix issues in android 15+

## [15.4.1] - 2025-10-07

- We added a new property to gradle.properties for scanning QR codes.

## [15.4.0] - 2025-10-02

- We have migrated from react-native-push-notification to @notifee/react-native for better new architecture compatibility and enhanced push notification features

- We have upgraded `react-native-permissions` to version 5.4.2

- We have removed `react-native-schedule-exact-alarm-permission` dependency

- We have added a USE_BIOMETRIC permission in Android.

- We have migrated from react-native-fast-image to @d11/react-native-fast-image for new architecture compatibility.

- We have upgraded react-native-reanimated to v3.16.7.

## Fixes

- We have removed USE_EXACT_ALARM permission from the manifest to comply with updated Google Play policies.

- We have upgraded `@mendix/native` to version 9.0.1

## [14.0.0] - 2025-04-01

## Improvements

- We've upgraded the core React Native dependency to version 0.77.1 to enhance performance, stability, and compatibility across both Android and iOS platforms.

## [13.0.1] - 2025-03-27

## Fixes

- We have applied the patch for @react-native-camera-roll to fix the saving picture issue.

## [13.0.0] - 2025-03-21

## Improvements

- We have updated React Navigation to V7
- We have updated the following additional dependencies:
  react-native-reanimated to 3.16.1
  react-native-screens to 4.4.0
  react-native-image-picker to 7.2.3
  @react-native-community/netinfo to 11.4.1
- We're now using @gorhom/bottom-sheet for bottom sheet implementation
- We have added the option to enable or disable cookie encryption for Android devices.

## [12.0.1] - 2025-03-10

## Fixes

- We resolved an issue where changing the system font scale could cause crashes on Android.

## [12.0.0] - 2025-01-25

## Fixes

- We resolved an issue with the bundle identifier in the Dev scheme on Xcode.
- We have upgraded `@mendix/native` to 8.0.1

## Improvements

- We have changed Offline Database Management Backend to op-sqlite. The native apps need to be rebuilt via Studio Pro (App -> Build Native Mobile App).

## [11.0.2] - 2025-01-13

## Fixes

- We have resolved an issue where remote JavaScript debugging failed in a custom-built Mendix Native Developer App, leading to crashes when enabling “Remote JS Debugging.” The problem was caused by Firebase services not being initialized properly during the build process. We have ensured that Firebase dependencies are now only included when explicitly required by the application

## [11.0.1] - 2025-01-7

## Fixes

- We have updated the AppCenter's Xcode version to 15.4.
- We added a parameter to Xcode configs to fix Bundle Identifier issues.

## [11.0.0] - 2024-12-18

## Fixes

- We've removed the support for JSC entirely from Studio Pro version 10.18 and up. All native apps are using Hermes JS engine now. The native apps need to be rebuilt via Studio Pro (App -> Build Native Mobile App).

## [10.0.0] - 2024-11-27

## Fixes

- We've upgraded the core framework to React Native 0.75.4 to enhance performance, stability, and compatibility across both Android and iOS platforms.

## [9.0.3] - 2024-10-02

## Fixes

- We upgraded android SDK version to 35
- We have updated `react-native-permissions` to version 4.1.5

## [9.0.1] - 2024-09-03

## Fixes

- We have upgraded `react-native-video` to 6.4.5
- We have fixed OTA updates compatibility issues on iOS 18.

## [9.0.0] - 2024-07-12

### Added

- We have upgrade react-native to version 0.73.8.

## [8.2.5] - 2024-07-05

## Fixes

- We have updated the @mendix/native dependency to fix the encryption issue.

## [8.2.3] - 2024-06-07

## Fixes

- We have upgraded `@mendix/native` to 3.1.5

## [8.2.2] - 2024-05-29

## Fixes

- We have upgraded `react-native-gesture-handler` to 2.16.2
- We have upgraded `@mendix/native` to 3.1.4

## [8.2.1] - 2024-05-27

## Fixes

- We have removed Flipper from iOS Podfile
- We've added the support of scheduling local notifications on Android 14

## [8.2.0] - 2024-05-17

## Fixes

- We have upgraded React-navigation to version 6
- We have added a basic privacy manifest to iOS.

## [8.1.3] - 2024-05-14

## Fixes

- We've made the switch to Xcode 15.1 for cloud builds (Appcenter), in response to the updated minimum iOS sdk requirements.
- We have added support for Hermes

## [8.1.1] - 2024-04-24

## Fixes

- We have upgraded the @mendix/native dependency to the latest compatible version

## [8.1.0] - 2024-04-24

## Fixes

- We have resolved a build error related to Flipper on Xcode 15.3.
- We have upgraded security-crypto dependency on Android to version 1.1.0-alpha06
- We have upgraded @mendix/react-native-sqlite-storage to version 7.1.0 and @mendix/native to the latest compatible version

## [8.0.5] - 2024-04-24

## Fixes

- We have upgraded the @mendix/native dependency to the latest compatible version

## [8.0.4] - 2024-03-29

## Fixes

- We have removed react-native-code-push dependency. We recommend migrating to Mendix OTA instead.

## [8.0.3] - 2024-02-13

### Fixed

- We have removed redundant launch screen

## [8.0.2] - 2024-01-18

### Fixed

- We have fixed issues related to building with pipelines

## [8.0.1] - 2024-01-17

### Fixed

- We updated `react-native-vector-icons` to version `10.0.3`

## [8.0.0] - 2023-12-21

### Added

- We have upgrade react-native to version 0.72.7
- We have upgrade node to version 18
- We have upgrade JAVA to version 17

## [7.0.9] - 2023-10-13

### Fixed

- We fixed build errors caused by the recent XCode 15 update.
- We have Updated androidManifest to support open url with links to websites whose apps are installed on the device.

## [7.0.8] - 2023-09-25

### Fixed

- We have enhanced file encryption on Android.

## [7.0.7] - 2023-09-22

### Fixed

- We have updated clearKeychain method to clear only necessary data.

## [7.0.6] - 2023-09-15

- Introduced `com.google.android.gms.permission.AD_ID` permission to the Android Manifest file. This permission governs access to the advertising ID, facilitating more effective targeting and personalization within the app's advertisement services. (Note: This permission is currently disabled with the tools:node="remove" attribute.)

## [7.0.5] - 2023-08-23

### Fixed

- We upgraded android SDK version to 33

## [7.0.3] - 2023-08-08

### Fixes

- We fixed distorted splash screen issue for android

## [7.0.2] - 2023-08-01

### Fixes

- We fixed an issue with QR code scanner not working on iOS version of the custom dev app

## [6.2.25] - 2022-08-16

### Fixes

- Update ndk version to match AppCenter
- Update `react-native-permissions` library
- Removed `mendix.templateVersion` from package.json

## [6.2.24] - 2022-07-26

### Fixes

- We fixed an issue while uploading an iOS application to App Store
- We fixed crashes on Xiaomi smartphones
- We fixed an issue while building Android apps on AppCenter

## [6.2.23] - 2022-07-16

### Fixes

- We updated the minimum version of iOS to 14
- We remove QUERY_ALL_PACKAGES permission for Android apps
- We updated the version of react-native-vector-icons to 9.1.0
- We fixed an issue while building iOS apps in AppCenter

## [5.2.13] - 2022-06-15

### Fixes

- We fixed an issue with the date picker not being visible in dark mode.

## [6.2.22] - 2022-06-02

### Fixes

- We fixed an iOS build issue (#150964, #150934)

## [6.2.21] - 2022-06-01

### Fixes

- We fixed an iOS build issue for projects using Crashlytics.

## [6.2.20] - 2022-05-30

### Fixes

- We fixed an issue with logout action (Ticket #147429)

## [5.0.14] - 2022-05-17

### Fixes

- We fixed an issue with JCenter on Android and CocoaPods on iOS, which would fail to build (Ticket #148798 #148819 #148830 #148840)

## [5.1.19] - 2022-05-11

### Fixes

- We fixed an issue with JCenter on Android and CocoaPods on iOS, which would fail to build (Ticket #148798 #148819 #148830 #148840)

## [6.2.19] - 2022-05-11

### Fixes

- We fixed an issue with CocoaPods on iOS, which would fail to build

## [6.2.18] - 2022-05-11

### Fixes

- We fixed an issue with JCenter on Android, which would fail to build (Ticket #148798 #148819 #148830 #148840)

## [5.2.12] - 2022-05-11

### Fixes

- We fixed an issue with CocoaPods on iOS, which would fail to build

## [5.2.11] - 2022-05-10

### Fixes

- We fixed an issue with JCenter on Android, which would fail to build (Ticket #148798 #148819 #148830 #148840)

## [6.2.16] - 2022-03-29

### Fixes

- We fixed an issue with App Center CodePush on Android which would fail to install new OTA updates on devices. (Ticket 145335)

## [5.2.9] - 2022-03-29

### Improvements

- Native Template now supports full-screen Android video. The full-screen icon can be found at the top of the video when the show control's property is set to `true`. When the icon is pressed the video will continue working on an overlay modal. (Ticket 135581)

## [6.2.15] - 2022-03-23

### Fixes

- We fixed an issue where iOS custom developer apps incurred problems while building.

## [6.2.14] - 2022-03-17

### Fixes

- We fixed an issue where using react-native-async-storage made the iOS build fail due to duplicated symbols being generated.
- We fixed an issue where compiling an Android app for release would fail when building on a Windows machine.

## [6.2.13] - 2022-03-16 [YANKED]

### Fixes

## [6.2.12] - 2022-01-25

### Fixes

- We identified and fixed an issue that would stop the "Navigate To" action from launching Google Maps on Android OS version 11 and later.

## [5.2.8] - 2022-01-25

### Fixes

- We identified and fixed an issue that would stop the "Navigate To" action from launching Google Maps on Android OS version 11 and later.

## [6.2.11] - 2022-01-06

### Summary

- We identified and fixed a bug introduced with Native Template v6.2.9 and Mendix clients built with Mendix Studio Pro 9.8.0 or later and that support the new mobile encryption features. The iOS apps would wrongly clear the keychain values on each restart forcing users of the app to re-authenticate on each app restart.

_Rebuilding and releasing a new iOS app with this Native Template version will solve the issue._

### Fixes

- OS apps should correctly persist the user session after each restart for clients built with Mendix Studio Pro 9.8.0 or later. (Ticket 138881)
