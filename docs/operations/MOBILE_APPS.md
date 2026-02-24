# Mobile Apps — Build & Distribution Guide

## Overview

ClearCompliance ships iOS and Android mobile apps built with **Capacitor 6**. The mobile apps wrap the same React webapp used on the web, pointing to the production API server. No native UI code is required — the webapp runs inside a native WebView with access to device APIs (push notifications, splash screen, status bar, secure storage).

## Architecture

```
┌────────────────────────────────────┐
│         Native Shell               │
│   (iOS: WKWebView / Android: WebView) │
│                                    │
│   ┌────────────────────────────┐   │
│   │    React Webapp (Vite)     │   │
│   │    (identical to web)      │   │
│   └────────────────────────────┘   │
│              │                     │
│    Capacitor Bridge                │
│    (push, splash, statusbar, etc.) │
└────────────────────────────────────┘
              │
              ▼
     https://api.clearcompliance.com.au
         (Production API)
```

The mobile build:
1. Compiles the shared TypeScript package
2. Builds the React webapp with `VITE_API_URL` pointing to production
3. Copies the built static files into `mobile-app/www/`
4. Syncs with Capacitor, which copies them into the native iOS/Android projects
5. Native projects are opened in Xcode (iOS) or Android Studio (Android) for final build and signing

## Quick Start

### Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | >= 20 | Build toolchain |
| pnpm | >= 9 | Workspace package manager |
| Xcode | >= 15 | iOS builds (macOS only) |
| Android Studio | >= Hedgehog | Android builds |
| CocoaPods | >= 1.14 | iOS dependency manager |
| JDK | >= 17 | Android build toolchain |

### First-Time Setup

```bash
# From repo root — install workspace dependencies
pnpm install

# Install mobile app dependencies
cd mobile-app
npm install

# Add native platforms (one-time)
npx cap add ios
npx cap add android

# Generate app icons and splash screens from resources/
npx capacitor-assets generate
```

### Build and Run

```bash
cd mobile-app

# Full build: shared → webapp → copy to www/ → cap sync
npm run build

# Open in IDE for device/simulator testing
npm run open:ios        # opens Xcode
npm run open:android    # opens Android Studio

# Run on connected device (hot-reload)
npm run run:ios
npm run run:android
```

## Build Pipeline

`npm run build` executes `scripts/build.js` in 4 steps:

| Step | What | Details |
|------|------|---------|
| 1 | Build shared package | `pnpm --filter shared build` (TypeScript compilation) |
| 2 | Build webapp | `pnpm --filter webapp build` with mobile-specific env vars |
| 3 | Copy to `www/` | Copies `apps/webapp/dist/` → `mobile-app/www/` (deletes old `www/` first) |
| 4 | Capacitor sync | `npx cap sync` — copies `www/` into native projects, syncs plugins |

### Mobile-Specific Environment Variables

| Variable | Value | Purpose |
|----------|-------|---------|
| `VITE_BASE_PATH` | `./` | Relative asset paths (required for file:// protocol in WebView) |
| `VITE_API_URL` | `https://api.clearcompliance.com.au` | Production API endpoint (override with env var) |
| `VITE_DEMO_MODE` | `false` | Demo mode off by default for mobile |

To build against a different API (e.g., staging):

```bash
VITE_API_URL=https://staging-api.clearcompliance.com.au npm run build
```

## Capacitor Configuration

### `capacitor.config.ts`

```typescript
const config: CapacitorConfig = {
  appId: 'au.com.clearcompliance.apgms',
  appName: 'APGMS',
  webDir: 'www',
  plugins: {
    SplashScreen: {
      launchShowDuration: 2500,
      launchAutoHide: true,
      backgroundColor: '#ffffff',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
      splashImmersive: true,
      splashFullScreen: true,
    },
    StatusBar: {
      style: 'light',
      backgroundColor: '#ffffff',
    },
  },
  server: {
    androidScheme: 'https',
  },
};
```

| Setting | Value | Why |
|---------|-------|-----|
| `appId` | `au.com.clearcompliance.apgms` | Reverse-domain app identifier (App Store / Play Store) |
| `appName` | `APGMS` | Display name on device home screen |
| `webDir` | `www` | Directory containing the built webapp |
| `androidScheme` | `https` | Required for service workers and secure API calls on Android |
| Splash screen | 2.5s, white, full screen | Covers webapp loading time |

## Capacitor Plugins

| Plugin | Version | Purpose |
|--------|---------|---------|
| `@capacitor/core` | ^6.2.0 | Capacitor runtime |
| `@capacitor/ios` | ^6.2.0 | iOS native shell |
| `@capacitor/android` | ^6.2.0 | Android native shell |
| `@capacitor/app` | ^6.0.0 | App lifecycle events (background, foreground, back button) |
| `@capacitor/browser` | ^6.0.0 | In-app browser for external links |
| `@capacitor/preferences` | ^6.0.0 | Key-value storage (auth tokens, settings) |
| `@capacitor/push-notifications` | ^6.0.0 | Push notification registration and handling |
| `@capacitor/splash-screen` | ^6.0.0 | Native splash screen control |
| `@capacitor/status-bar` | ^6.0.0 | Status bar styling (color, visibility) |

## App Resources

### Icons and Splash Screens

Source assets in `mobile-app/resources/`:

| File | Purpose |
|------|---------|
| `resources/icon.png` | App icon source (1024x1024 recommended) — dark navy shield with checkmark |
| `resources/splash.png` | Splash screen source (2732x2732 recommended) — branded loading screen |

Generate all platform-specific sizes:

```bash
cd mobile-app
npx capacitor-assets generate
```

This creates all required icon sizes for iOS (20pt–1024pt) and Android (mdpi–xxxhdpi), plus splash screen variants.

## iOS Distribution

### Development Build

```bash
cd mobile-app
npm run build
npm run open:ios
```

In Xcode:
1. Select your development team under **Signing & Capabilities**
2. Select a simulator or connected device
3. Press **Cmd+R** to build and run

### App Store Release

```bash
cd mobile-app
npm run build
npm run open:ios
```

In Xcode:
1. Set **Signing & Capabilities** to your distribution profile
2. Select **Product → Archive**
3. In the Organizer, click **Distribute App → App Store Connect**
4. Upload to App Store Connect for TestFlight / App Store review

### iOS Requirements

- Bundle ID: `au.com.clearcompliance.apgms`
- Minimum iOS version: 14.0 (Capacitor 6 default)
- Required capabilities: Push Notifications (for alert delivery)
- Privacy entries in `Info.plist` (added by Capacitor plugins automatically):
  - Camera usage (if future feature)
  - Push notification usage description

## Android Distribution

### Development Build

```bash
cd mobile-app
npm run build
npm run open:android
```

In Android Studio:
1. Wait for Gradle sync to complete
2. Select a device or emulator
3. Press **Run** (green triangle)

### Play Store Release (APK)

```bash
cd mobile-app
npm run build

# Build release APK
cd android
./gradlew assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`

### Play Store Release (AAB — Recommended)

```bash
cd mobile-app/android
./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`

Upload the `.aab` to Google Play Console. Google Play generates optimized APKs per device.

### Android Signing

For release builds, configure signing in `android/app/build.gradle`:

```groovy
android {
    signingConfigs {
        release {
            storeFile file('release-keystore.jks')
            storePassword System.getenv('KEYSTORE_PASSWORD')
            keyAlias 'apgms'
            keyPassword System.getenv('KEY_PASSWORD')
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}
```

Generate a keystore (one-time):

```bash
keytool -genkey -v -keystore release-keystore.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias apgms
```

### Android Requirements

- Package name: `au.com.clearcompliance.apgms`
- Minimum SDK: 22 (Android 5.1, Capacitor 6 default)
- Target SDK: 34 (Android 14, required by Play Store)
- Permissions (added by Capacitor plugins automatically):
  - `INTERNET` — API communication
  - `POST_NOTIFICATIONS` — push notifications (Android 13+)

## Project Structure

```
mobile-app/
├── capacitor.config.ts      # Capacitor configuration (app ID, plugins, web dir)
├── package.json             # Dependencies and scripts
├── .gitignore               # Ignores ios/, android/, www/, node_modules/, build artifacts
├── scripts/
│   └── build.js             # Build pipeline (shared → webapp → www/ → cap sync)
├── resources/
│   ├── icon.png             # App icon source (1024x1024)
│   └── splash.png           # Splash screen source
├── www/                     # (generated) Webapp build output — gitignored
├── ios/                     # (generated) Xcode project — gitignored
│   └── App/
│       ├── App/             # Native iOS app shell
│       └── Podfile          # CocoaPods dependencies
└── android/                 # (generated) Android Studio project — gitignored
    └── app/
        ├── src/main/        # Native Android app shell
        └── build.gradle     # Gradle build config
```

The `ios/` and `android/` directories are **generated** by `npx cap add <platform>` and are gitignored. They are recreated from `capacitor.config.ts` and `www/` on any machine.

## Testing

### On Simulator/Emulator

```bash
# iOS simulator
npm run run:ios

# Android emulator
npm run run:android
```

### On Physical Device

1. Connect device via USB
2. Enable developer mode on the device
3. Run `npm run run:ios` or `npm run run:android`

### Live Reload (Development)

For faster iteration during development:

```bash
# Start webapp dev server
cd apps/webapp
VITE_API_URL=https://api.clearcompliance.com.au pnpm dev

# In another terminal, run on device with live reload
cd mobile-app
npx cap run ios --livereload --external
```

This connects the mobile app to the Vite dev server with hot module replacement.

## Troubleshooting

| Issue | Solution |
|-------|---------|
| `cap sync` fails with "no platforms" | Run `npx cap add ios` and/or `npx cap add android` first |
| Blank screen on device | Check `www/index.html` exists; rebuild with `npm run build` |
| API calls fail on Android | Verify `androidScheme: 'https'` in `capacitor.config.ts` |
| Push notifications not working | Ensure Firebase (Android) or APNS (iOS) is configured in native project |
| Splash screen flashes | Increase `launchShowDuration` in `capacitor.config.ts` |
| Icons look pixelated | Regenerate from high-res source: `npx capacitor-assets generate` |
| Gradle build fails | Run `cd android && ./gradlew clean` then retry |
| CocoaPods sync fails | Run `cd ios/App && pod install --repo-update` |
| `VITE_API_URL` wrong in build | Pass it explicitly: `VITE_API_URL=https://... npm run build` |
