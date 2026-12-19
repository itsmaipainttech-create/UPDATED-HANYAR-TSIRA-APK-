# Hanyar Tsira — Google Play Store Publishing Guide

Everything in this repository is configured to build a **signed `.aab` (Android App Bundle)** that Google Play Store requires (`com.hanyartsira.app`).

---

## Step 1: Create a Google Play Developer Account
1. Go to [Google Play Console](https://play.google.com/console) and sign in with your Google account.
2. Pay the one-time **$25 USD** registration fee and verify your identity.

---

## Step 2: Generate & Save Your Upload Signing Key (One-Time Only)
Google Play requires every app update to be signed with the **same persistent upload key**. Never lose this key.

1. In GitHub → **Actions** → select **Generate Play Store Signing Key** → tap **Run workflow**.
2. Enter a strong password (at least 6 characters) and keep `key_alias` as `hanyartsira`, then run it.
3. Download **`hanyar-tsira-upload-keystore`** from **Artifacts** and save `upload-keystore.jks` safely in your Google Drive / backup, then **delete the artifact** from GitHub Actions for security.
4. Go to your GitHub Repository → **Settings → Secrets and variables → Actions → New repository secret** and add these 4 secrets:
   - `ANDROID_KEYSTORE_BASE64`: paste the entire text inside `ANDROID_KEYSTORE_BASE64.txt`
   - `ANDROID_KEYSTORE_PASSWORD`: the password you chose
   - `ANDROID_KEY_ALIAS`: `hanyartsira` (or the alias you typed)
   - `ANDROID_KEY_PASSWORD`: the same password you chose

---

## Step 3: Build Your Signed Play Store `.aab` File
1. Push any latest changes to GitHub.
2. Go to **Actions** → **Build Hanyar Tsira Play Store AAB** → tap **Run workflow**.
3. Wait ~2 minutes, then download **`Hanyar-Tsira-PlayStore-AAB`** under **Artifacts** and unzip it to get **`app-release.aab`**.

---

## Step 4: Fill Out Play Console & Upload
1. In Google Play Console → **Create app**:
   - **App name:** `Hanyar Tsira`
   - **Default language:** English (you can also add Hausa / Arabic translations)
   - **App or game:** App · **Free**
2. **Store Listing Assets:**
   - **App icon (512×512 PNG):** `public/pwa-512x512.png`
   - **Feature graphic (1024×500 PNG/JPG):** create a clean `1024×500` banner graphic with the Hanyar Tsira logo.
   - **Phone screenshots:** take 2–8 screenshots of Hanyar Tsira (Home, Scholars, Audios, Reels, Adhkar).
3. **App Content Declarations:**
   - **Privacy Policy URL:** `https://<YOUR_GITHUB_USERNAME>.github.io/<YOUR_REPO>/?view=privacy`
     *(Includes Google Sign-In disclosure, UGC moderation, and Account Deletion instructions.)*
   - **Data Safety:** Declare that **Name, Email address, and Photos/Videos** are collected (for Google Sign-In account & user-uploaded Reels), encrypted in transit, not sold, and users can request deletion.
   - **Ads:** Yes, my app contains ads (Google AdMob adaptive banner).
   - **App Access:** Explain that public Da'awah lectures/audios/videos/Adhkar are open without login, and Google Sign-In is optional for social features.
4. **Testing & Release:**
   - Upload **`app-release.aab`** (note: new personal Play Console accounts require a 14-day **Closed testing** phase with 12 testers opted in before **Apply for production** unlocks; Organization accounts with a D-U-N-S number can publish directly to Production).

---

## Takaitaccen Bayani (Hausa)
Play Store yana karɓar fayil mai suna **`.aab`** (ba `.apk` ba) wanda aka sa masa hannun tsaro (**Keystore**).
1. Buɗe **Google Play Console** ($25 biyan farko sau ɗaya).
2. Cikin GitHub **Actions**, gudanar da **Generate Play Store Signing Key** sau ɗaya, ka adana fayil ɗin `.jks` a wuri mai tsaro, sannan ka saka sirrikan guda 4 a **GitHub Settings → Secrets**.
3. Gudanar da **Build Hanyar Tsira Play Store AAB** a **Actions** don sauke **`app-release.aab`**.
4. Saka **`app-release.aab`**, hotunan manhaja (`public/pwa-512x512.png` + screenshots), da link ɗin Privacy Policy (`https://<USER>.github.io/<REPO>/?view=privacy`) a cikin Play Console.
