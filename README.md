# BrightSprouts — Kids Learning App (PWA)

BrightSprouts is now an installable, offline-ready **Progressive Web App (PWA)** with app icons, offline caching, a kid-safe privacy policy page, and an in-app **Install** button.

## What Was Added
- `manifest.json` — App name, colors, shortcuts (ABCs, Numbers, Quiz, Doodle), and icon definitions
- `service-worker.js` — Caches the app so kids can use it offline
- `icons/` — App icons (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `icon.svg`)
- `privacy.html` — Plain-English, child-safe privacy policy page (required for app stores)
- In-app **Install** button (`#install-btn`) that appears automatically on supported browsers (Chrome/Edge/Android) once hosted over HTTPS

---

## Step 1: Publish Free (Required for Install & Offline Mode)
Browsers only enable app installation and offline caching over **HTTPS** (not when opened directly via `file://`).

### Option A: Netlify (Easiest — Drag & Drop)
1. Go to https://app.netlify.com/drop
2. Drag the entire `bright-sprouts` folder onto the page.
3. You'll get a live HTTPS link right away (e.g., `https://your-app.netlify.app`).
4. Open that link on a phone, tablet, or PC and tap **Install** (or **Share → Add to Home Screen** on iPhone/iPad).

### Option B: GitHub Pages
1. Create a GitHub repository and upload all files in `bright-sprouts`.
2. Go to **Settings → Pages**, pick the `main` branch and `/ (root)` folder, and save.
3. Your live app link will be `https://<username>.github.io/<repo-name>/`.

---

## Step 2: Turn Into Android / Windows Store Packages (Optional)
Once your app is live on an HTTPS link:

1. Go to https://www.pwabuilder.com/
2. Paste your live BrightSprouts URL and click **Start**.
3. Download:
   - **Android package (`.aab` / `.apk`)** for Google Play Store or Amazon Appstore
   - **Windows package (`.msix`)** for Microsoft Store

> For **Google Play**, you will need a developer account ($25 one-time fee) and your live Privacy Policy link: `https://your-app-url/privacy.html`.

### Alternative: Capacitor (Full Native Wrapper)
If you install **Node.js** later and want full native Android/iOS projects:
```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init BrightSprouts com.yourname.brightsprouts --web-dir .
npx cap add android
npx cap open android
```
(For **iOS**, run on a Mac with `@capacitor/ios` and Xcode.)
