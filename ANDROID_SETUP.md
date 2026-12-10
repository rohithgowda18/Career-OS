# Career OS — Android (Capacitor) Setup & Build Guide

## 1. Architecture Overview

Career OS reuses the existing Vite + React 19 frontend (`apps/web`) inside a Capacitor 7 Android wrapper (`apps/mobile`) while keeping the web PWA deployment completely intact:

```text
React Web PWA (apps/web) ──┐
                           ├──► Spring Cloud API Gateway (:8080 / HTTPS)
Capacitor Android App      │         ├──► auth-service (:8081) ──► PostgreSQL
(apps/mobile/android) ─────┘         ├──► backend (:8085)      ──► PostgreSQL
                                     ├──► ai-extraction (:8082)
                                     ├──► coding-service (:8083)
                                     └──► job-service (:8084)
```

- **App ID**: `com.careeros.app`
- **App Name**: `Career OS`
- **Minimum SDK**: Android 6.0 (API 23) | **Target/Compile SDK**: API 35
- **Token Storage**: `src/lib/tokenStorage.ts` uses `@capacitor/preferences` (native app-private storage) on Android and `localStorage` on web.
- **Native Lifecycle**: `src/lib/capacitor.ts` configures `StatusBar`, `SplashScreen`, Android hardware `backButton` navigation, `appStateChange` foreground sync, and `@capacitor/network` connectivity detection.

---

## 2. Prerequisites

- **Node.js**: v18+ (v20+ recommended) & `npm` v10+
- **Java**: JDK 17 or JDK 21
- **Android Studio**: Ladybug or newer with Android SDK Platform 35 and Build-Tools installed
- **Environment Variable**:
  - `ANDROID_HOME` (e.g. `C:\Users\<user>\AppData\Local\Android\Sdk` on Windows)

---

## 3. Environment Configuration

- **Production HTTPS (Default)**:
  - `apps/web/.env.production` sets `VITE_API_URL` to your deployed HTTPS API Gateway URL.
  - `apps/mobile/capacitor.config.ts` keeps `cleartext: false` and `allowMixedContent: false` by default for production security.
- **Local Emulator Testing (`http://10.0.2.2:8080`)**:
  - Set `$env:VITE_API_URL="http://10.0.2.2:8080"` and `$env:CAP_ALLOW_CLEARTEXT="true"` before building and syncing.
- **CORS**:
  - `apps/api-gateway/src/main/resources/application.yml` allows `https://localhost` (Capacitor's `androidScheme: 'https'` WebView origin).

---

## 4. Development & Build Commands

Run from the repository root (`Event-Tracker`):

```powershell
# Build web bundle into apps/mobile/dist
npm run android:build

# Build web bundle + sync Capacitor Android project & plugins
npm run android:sync

# Open Android project in Android Studio
npm run android:open

# Build debug APK (runs build + sync + gradlew assembleDebug)
npm run android:apk
```

Debug APK output:
`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`

---

## 5. Testing on a Device or Emulator

1. Enable **USB Debugging** on your Android device (or launch an Android Emulator in Android Studio).
2. Run `npm run android:sync` then `npm run android:open` (or `npm run android:apk` and `adb install apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`).
3. Verify:
   - Login / Registration against the API Gateway
   - Dashboard, Placements, Applications, Skills, Routine, Coding, and Jobs views
   - Offline queue & `@capacitor/network` offline indicator
   - Android hardware back button navigation

---

## 6. Generating a Release APK / AAB

1. Generate a signing keystore (keep it outside git!):
   ```powershell
   keytool -genkey -v -keystore career-os-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias career-os
   ```
2. Configure signing in `apps/mobile/android/app/build.gradle` (or Android Studio **Build -> Generate Signed Bundle / APK**).
3. Build release bundle from `apps/mobile/android`:
   ```powershell
   .\gradlew bundleRelease   # Generates AAB at app/build/outputs/bundle/release/app-release.aab
   .\gradlew assembleRelease # Generates APK at app/build/outputs/apk/release/app-release.apk
   ```

---

## 7. Firebase Push Notifications (Manual Setup Required)

The backend currently supports email alerts (`MAIL_USERNAME` / `MAIL_PASSWORD`) and RabbitMQ events, without an FCM push microservice. To enable native push notifications later:
1. Create a Firebase project and register Android app `com.careeros.app`.
2. Download `google-services.json` and place it in `apps/mobile/android/app/google-services.json` (do not commit credentials).
3. Install `@capacitor/push-notifications` (`^7.0.0`) and wire device token registration to a backend endpoint.

---

## 8. Known Limitations

- **OAuth2 Popups**: Google/GitHub OAuth2 in `LoginPage.tsx` uses `window.open` + `window.opener.postMessage`, which is designed for web browsers. On Android, use email/password login or configure Android App Links / custom URL schemes (`careeros://oauth-success`) with `@capacitor/browser`.
- **Standalone Microservices**: `coding-service` and `job-service` require requests to go through `api-gateway` (`:8080`) so `X-User-Id` is injected from the validated JWT.
