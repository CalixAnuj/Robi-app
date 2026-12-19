# Building robi Native Android (`.apk` / `.aab`) & iOS (`.ipa`) Apps

**robi** is configured with **Capacitor** (`capacitor.config.ts`) to bundle the entire app locally inside the native binary (`webDir: "dist"`). It launches **fully offline** with zero internet required and automatically syncs progress to Firebase Firestore whenever a connection returns.

- **App ID / Bundle ID:** `app.robi.lifeos`
- **App Name:** `robi`

---

## Option 1: Automated Cloud Build (Recommended — No Local Xcode Needed)

This repository includes `.github/workflows/build-mobile.yml`, which automatically builds real downloadable mobile binaries in the cloud on GitHub Actions:

1. Push/sync this project to a GitHub repository.
2. Open the repository on GitHub → **Actions** tab → **Build Android APK/AAB & iOS IPA** (runs automatically on push to `main`/`master`, or click **Run workflow**).
3. Download the finished build artifacts from the run summary:
   - **`robi-android-apk`** → `app-debug.apk` (install or share directly on Android phones)
   - **`robi-play-store-aab`** → `app-release.aab` (upload to Google Play Console after signing)
   - **`robi-ios-unsigned-ipa`** → `robi-unsigned.ipa` (for sideloading via AltStore/Sideloadly, or re-sign for TestFlight/App Store)

---

## Option 2: Build Locally (Android Studio / Xcode)

Requires **Node.js 24+**, **Android Studio** (for Android), and **macOS + Xcode** (for iOS).

```bash
npm install --legacy-peer-deps
npm run build

# Android (.apk / .aab)
npx cap add android   # first time only
npx cap sync android
npx cap open android  # Build → Generate Signed Bundle / APK

# iOS (.ipa — macOS only)
npx cap add ios       # first time only
npx cap sync ios
npx cap open ios      # Product → Archive → Distribute App
```

---

## Publishing to Google Play Store & Apple App Store

### Google Play Store (`.aab` / signed `.apk`)
1. Create a Google Play Console developer account.
2. In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle** (`.aab`).
3. Keep your upload keystore safe (never commit keystores or passwords to Git).
4. Upload the signed `.aab` to Play Console and supply your app icon (`public/pwa-512x512.png`).

### Apple App Store & TestFlight (`.ipa`)
1. Apple requires an active **Apple Developer Program** account and **macOS Xcode** to sign and submit `.ipa` files to TestFlight / App Store.
2. Open `ios/App/App.xcodeproj` in Xcode, pick your Signing Team under **Signing & Capabilities**, verify Bundle Identifier `app.robi.lifeos`, then run **Product → Archive → Distribute App**.

---

## Offline Mode & Cross-Device Sync Notes

- All habits, missions, schedules, vitals, XP, Gems, streaks, and Obsidian settings are stored locally first and work **100% offline** inside the installed app.
- When you reconnect to Wi-Fi or mobile data, queued edits sync automatically with Firebase Firestore (`users/{uid}/lifeos/main`).
- **Native Google Sign-In:** Web popup OAuth works in browsers and PWAs. For native `.apk`/`.ipa` builds shipped on app stores, register your Android SHA-1 fingerprint and iOS Bundle ID (`app.robi.lifeos`) in the Firebase Console (`river-coder-rvg3r`) and enable `@capacitor-firebase/authentication` if you want the native OS Google account sheet.
