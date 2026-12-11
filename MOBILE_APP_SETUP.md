# Hanyar Tsira — Mobile App & GitHub Guide

This repository is ready for **Web/PWA (GitHub Pages)** and **Native Android / iOS (Capacitor)**.

## 1. GitHub Push (Automatic Web PWA + Android APK)
When you push changes to your GitHub repository (`main` or `master`):
1. **PWA Website:** `.github/workflows/deploy.yml` builds and deploys the Progressive Web App to GitHub Pages.
2. **Android APK:** `.github/workflows/android-apk.yml` automatically builds an installable Android APK (`app-debug.apk`) and publishes **`Hanyar-Tsira.apk`** to **GitHub Releases** so anyone can download it directly without a GitHub account:
   - Public Release Page: `https://github.com/<YOUR_USERNAME>/<YOUR_REPO>/releases/latest`
   - Direct 1-Tap APK Link: `https://github.com/<YOUR_USERNAME>/<YOUR_REPO>/releases/latest/download/Hanyar-Tsira.apk`
   - Or download from **Actions → Build Hanyar Tsira Android APK → Artifacts → Hanyar-Tsira-Android-APK**.

### Required GitHub Repository Variables / Secrets
In **GitHub Repo → Settings → Secrets and variables → Actions**, add:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

### Supabase Auth Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add both:
- Your GitHub Pages URL (e.g. `https://YOUR_USERNAME.github.io/YOUR_REPO/`)
- Native APK OAuth Callback: `com.hanyartsira.app://auth/callback`

---

## 2. Building Locally After Downloading Repository ZIP
Requirements: **Node.js 24+**, **Java 21**, and **Android Studio** (for Android) or **Xcode** (for iOS on macOS).

```bash
npm install --legacy-peer-deps
npx cap add android
npm run mobile:android
```

To build only the web & PWA bundle locally:
```bash
npm run mobile:build
```

### Optional: Automatic Live APK Updates (OTA via GitHub Pages)
When GitHub Pages is active on your repository (or when you set an optional `VITE_LIVE_APP_URL` repository variable in GitHub Actions), `android-apk.yml` automatically configures the APK to load and cache updates live from your deployed URL via Workbox Service Worker. Future code/UI updates then apply automatically without users reinstalling the APK.

You can also publish a version notice anytime under **Admin → Settings → Notify Downloaded APK Users of New Update** (`latest_app_version` + `android_apk_url`) so any user on an older offline APK gets an in-app **Download Update** banner.

---

## Takaitaccen Bayani (Hausa)
1. Da zarar ka yi **Push changes to GitHub**, GitHub zai gina shafin **PWA** kuma ya samar da **Android APK** mai sauƙin saukewa a cikin **Releases** ko **Actions → Build Hanyar Tsira Android APK**.
2. Idan GitHub Pages yana kunne (ko ka sa `VITE_LIVE_APP_URL` a GitHub Variables), sabon APK ɗin zai riƙa karɓar sabon update ta atomatik kamar PWA ba tare da an sake sauke APK ba.
3. Haka zalika a **Admin → Settings**, za ka iya sanya sabon lambar sigar app (`Latest Published App Version`) da link ɗin APK domin duk wanda ke da tsohon APK ya ga sanarwar **Sabon Update Ya Fito** a cikin app ɗin kai tsaye.
4. Idan kana son gina Google Sign-In a cikin wayar Android APK, ƙara `com.hanyartsira.app://auth/callback` a cikin **Supabase → Authentication → URL Configuration → Redirect URLs**.
