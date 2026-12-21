# GadgetVault — Offline Mobile Gadget & Warranty Tracker

A mobile-first, **100% offline-capable PWA** to track your gadgets, purchase dates, warranty expiry dates, serial numbers, photos, and PDF receipts.

Every user's data, photos, and documents are stored **privately on their own phone** using **IndexedDB**—so you can share one link with friends and everyone keeps their own separate data on their own device.

## Share With Friends via GitHub (Free Hosting)

1. Push this repository to **GitHub**.
2. In your GitHub repo, go to **Settings → Pages → Source** and choose **GitHub Actions**.
3. GitHub will automatically build and publish your app at:
   `https://<your-username>.github.io/<your-repo-name>/`
4. Share that link (or your GitHub repo link) with your friend:
   - On **Android (Chrome)**: Open the link → tap **Install App** (or menu → *Add to Home screen*).
   - On **iPhone (Safari)**: Open the link → tap **Share → Add to Home Screen**.
   - Once installed, it works **completely offline** on their phone using their phone's local storage!

## Backup & Transfer

Use the **Backup** button in the top bar to download a `.json` file containing all gadgets, photos, and PDFs, and **Restore** to load it on another phone.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Optional: Deploy to Vercel

Import the GitHub repo at [vercel.com](https://vercel.com) (no environment variables required for offline mobile storage). If you later want cloud sync, [`supabase/schema.sql`](./supabase/schema.sql) is included as a starting schema.
