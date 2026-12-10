# Career OS Android App (`apps/mobile`)

This folder isolates the Capacitor Android project from `apps/web` so the web app stays completely untouched.

## Build the Standalone APK
Run from `C:\Users\rohit\Desktop\study\projects\Event-Tracker\apps\mobile`:

```powershell
$env:VITE_MOBILE_STANDALONE="true"
$env:VITE_API_URL="http://10.0.2.2:8080"
$env:ANDROID_HOME="C:\Users\rohit\AppData\Local\Android\Sdk"

npm install
npm run build:web
npx cap add android
Copy-Item ..\web\android\local.properties .\android\local.properties -ErrorAction SilentlyContinue
npx cap sync android
cd android
.\gradlew assembleDebug
```

Output APK:
`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`
