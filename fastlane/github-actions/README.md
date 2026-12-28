# Build and publish with GitHub Actions

This folder holds a GitHub Actions workflow that builds, signs, and publishes your app with the fastlane lanes in [`../Fastfile`](../Fastfile):

* **On every push to `master`** – This includes the commits Mendix Native Mobile Builder makes. The workflow builds a signed Android App Bundle (AAB), a signed APK, and a signed iOS app (IPA), and keeps them as workflow artifacts for 14 days. Nothing is uploaded to a store.
* **When you run it manually** – You choose the platforms, and whether to upload to a Google Play track or to TestFlight. A dry run builds and signs, but skips the upload. Only these runs receive the store credentials.

## Setup

1. Copy `build-native-app.yml` to `.github/workflows/build-native-app.yml` in your app's repository. Native Mobile Builder does not create the `.github` folder, so GitHub only runs the workflow from there.
1. Add the signing files and store credentials as repository secrets, and the Android key alias as the repository variable `ANDROID_KEY_ALIAS`:

    | Secret | Value | Used for |
    | --- | --- | --- |
    | `ANDROID_KEYSTORE_BASE64` | The upload keystore, base64-encoded | Android builds |
    | `ANDROID_KEYSTORE_PASSWORD` | The keystore password | Android builds |
    | `ANDROID_KEY_PASSWORD` | The key password; for PKCS12 keystores, the same as the keystore password | Android builds |
    | `GOOGLE_PLAY_JSON_KEY` | The contents of the service account JSON key file | Google Play uploads |
    | `IOS_DISTRIBUTION_CERT_P12_BASE64` | The distribution certificate *.p12* file, base64-encoded | iOS builds |
    | `IOS_DISTRIBUTION_CERT_PASSWORD` | The *.p12* password | iOS builds |
    | `IOS_APPSTORE_PROFILE_BASE64` | The App Store provisioning profile, base64-encoded | iOS builds |
    | `APP_STORE_CONNECT_API_KEY_ID` | The key ID | TestFlight uploads |
    | `APP_STORE_CONNECT_API_ISSUER_ID` | The issuer ID | TestFlight uploads |
    | `APP_STORE_CONNECT_API_KEY_BASE64` | The *.p8* key file, base64-encoded | TestFlight uploads |

1. Push to `master`, or run **Build Native App** from the **Actions** tab.

If your default branch is not `master`, change the `push` trigger in the workflow.

For how to create the signing files and store access, publish to each store track, protect store uploads, and troubleshoot, see [Build a Mendix Native App with GitHub Actions](https://docs.mendix.com/refguide/mobile/distributing-mobile-apps/building-native-apps/github-actions/).

## Running the lanes locally

From the repository root:

```sh
BUNDLE_GEMFILE=fastlane/Gemfile bundle install
BUNDLE_GEMFILE=fastlane/Gemfile bundle exec fastlane android build track:none
BUNDLE_GEMFILE=fastlane/Gemfile bundle exec fastlane ios build destination:none
```

The lanes read the signing files and passwords from the environment variables that the workflow sets, such as `ANDROID_KEYSTORE_PATH` and `IOS_DISTRIBUTION_CERT_PATH`. They write the signed apps to `artifacts/`.
