# Plugga for Android

## What this build is

The Android project is a small native Kotlin application shell around the published Plugga website. It opens:

`https://aldur13.github.io/Plugga/`

The existing learning, language, competition and Geography features remain the web application. The Android shell provides an installable APK, Android status/navigation-bar insets, WebView lifecycle handling, back navigation, secure-origin navigation rules and a clear offline/error screen.

This is **not** a fully native rewrite and it is **not an offline-capable copy** of the site. An internet connection is required. The app does not bundle the website's HTML, JavaScript, maps or third-party assets.

## Android support

- Minimum Android version: Android 10 (API 29).
- Target SDK: 35.
- Java/Kotlin bytecode target: Java 17.
- Package: `com.aldur13.plugga`.
- Version: 6.0 (versionCode 600).

The WebView enables JavaScript and DOM storage because the website requires them. Local file/content access and cleartext HTTP are disabled; mixed content is blocked; Safe Browsing is enabled. Only HTTPS URLs under the published Plugga path remain inside the WebView. Other HTTP(S) links open in the external browser. SSL certificate errors are never bypassed. File imports use the Android document picker. Pronunciation practice can request microphone access only from the trusted Plugga origin, through Android's runtime permission prompt; camera and geolocation permissions are not granted.

## Build locally

Install Android Studio or the Android SDK, JDK 17, and Gradle 8.9. Then:

```sh
cd android
gradle clean testDebugUnitTest assembleDebug
```

The unsigned debug APK is written to:

`android/app/build/outputs/apk/debug/app-debug.apk`

## CI artifact

The GitHub Actions workflow `Android app` runs the URL-policy JVM tests, assembles the debug APK, and launches an Android 10 (API 29) emulator smoke test that checks the published page loads and verifies key WebView security settings. Its artifact is named `Plugga-Android-v6.0-debug`.

A debug APK is for testing and sideloading only. A Play Store release needs a separately configured signing key and a signed Android App Bundle (AAB); signing credentials must not be committed to this repository.

## Verification limits

CI compiles the app, runs JVM tests for the WebView navigation allowlist, and performs a basic launch/security smoke test in an Android 10 emulator. This is not a Samsung Browser test and does not replace a physical Samsung device. Real-device checks are still needed for keyboard resizing, rotation, account sign-in, multiplayer, map gestures, background/resume, microphone/file-picker behavior, and network changes. Multiplayer reliability and server-side trust limitations described in the main audit report are unchanged.
