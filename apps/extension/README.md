# Career OS — 1-Click Job Clipper & Autofill Chrome Extension

This extension captures job opportunities directly from LinkedIn, Greenhouse, Lever, Ashby, and Workday into your Career OS pipeline in 1 click.

---

## 🚀 Quick Setup (Load Unpacked in Chrome / Edge / Brave)

1. Open your browser and navigate to `chrome://extensions` (or `edge://extensions`).
2. Toggle on **Developer mode** in the top-right corner.
3. Click **Load unpacked**.
4. Select the folder: `apps/extension`.
5. The **Career OS** icon will appear in your browser extension toolbar!

---

## ⚡ How It Works

1. **Auto-Detection**: Navigate to any job post on LinkedIn, Greenhouse, or Lever. Click the extension icon.
2. The extension automatically scrapes the **Company Name**, **Role Title**, **Location**, and **Application URL**.
3. Click **"Save to Career OS Pipeline"**: It dispatches an authenticated HTTP POST directly to the Career OS API Gateway (`http://localhost:8080/api/placements`).
4. **Auto-Fill Form**: Click **"Auto-fill Form"** on supported job boards to automatically populate your Name, Email, Phone, LinkedIn, and GitHub links.

---

## ⚙️ Configuration

Click **"Gateway & Token Settings"** in the popup to customize:
- **Gateway URL**: Defaults to `http://localhost:8080`.
- **JWT Auth Token**: Enter your Career OS login JWT token (found in `localStorage.token` after logging in to Career OS).

