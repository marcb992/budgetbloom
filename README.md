# BudgetBloom 💰✨

A personal finance tracker built as a Progressive Web App (PWA). Works offline, installable on Android/iOS, and designed for students, parents, and working student/parents.

## Features

- **Calendar View** — See bills and expenses by due date
- **Custom Colors** — Pick any color for each calendar item
- **Smart Insights** — Get spending analysis and suggestions
- **Profile Modes** — Student, Working Student, Parent, Working Student/Parent
- **Two Themes** — 🌸 Glam (pink/glitter) and 🦸 Hero (comic book/dark)
- **Local Storage** — All data stays on your device
- **Export/Import** — Backup your data as JSON
- **Recurring Items** — Set monthly recurring bills

## How to Install on Android

1. **Open the app** in Chrome or any browser
2. **Tap the menu** (⋮) 
3. **Tap "Add to Home screen"** or look for the install prompt
4. The app will appear on your home screen like a native app

## How to Install on iOS

1. **Open in Safari**
2. **Tap Share** (the square with arrow)
3. **Tap "Add to Home Screen"**
4. Name it and tap "Add"

## File Structure

```
budgetbloom/
├── index.html      # Main app UI
├── app.js          # App logic
├── sw.js           # Service worker (offline support)
├── manifest.json   # PWA manifest
├── icons/          # App icons
│   ├── icon-72x72.png
│   ├── icon-96x96.png
│   ├── icon-128x128.png
│   ├── icon-144x144.png
│   ├── icon-152x152.png
│   ├── icon-192x192.png
│   ├── icon-384x384.png
│   └── icon-512x512.png
└── README.md       # This file
```

## Data Storage

All data is stored locally in your browser's `localStorage`. To backup:
1. Go to **Settings** → **Export Data**
2. Save the JSON file
3. To restore: **Import Data** and select your backup file

## Monetization Ideas

If you want to generate income from this app:

1. **Freemium Model** — Basic free, premium features ($2.99/month)
   - Cloud sync
   - Multiple profiles
   - Advanced reports
   - No ads

2. **Affiliate Links** — Partner with financial services
   - Credit card recommendations
   - Student loan refinancing
   - Savings accounts

3. **White Label** — Sell to schools/universities
   - Custom branding
   - Bulk student licenses

4. **Ad-Supported** — Free with ads
   - Requires significant user base
   - Low revenue per user

## Next Steps to Deploy

1. **Host the files** on any web server (GitHub Pages, Netlify, Vercel, etc.)
2. **Get a domain** (optional but recommended)
3. **Set up analytics** to track usage
4. **Add a backend** if you want cloud sync (Firebase, Supabase, etc.)
5. **Publish to Google Play** via Trusted Web Activity (or build native APK with Capacitor)

## Technical Notes

- Built with vanilla HTML/CSS/JS (no framework needed)
- PWA features: offline support, installable, responsive
- Can be wrapped as native app using Capacitor or Cordova
- Icons generated programmatically (replace with custom design if desired)

---

Built by AI for humans. 💖