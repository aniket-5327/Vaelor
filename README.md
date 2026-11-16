<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Vaelor — Physique Intelligence Platform

A React SPA for physique analysis, nutrition tracking, and progress monitoring. All analysis is performed locally using a deterministic biomechanics engine — no external AI API required.

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:
   `npm install`
2. (Optional) Configure Firebase for cloud sync by setting `VITE_FIREBASE_*` variables in `.env.local` — see `.env.example` for the full list.
3. Run the app:
   `npm run dev`

## Build

`npm run build`

Output is a static SPA in `dist/`. Deploy to Firebase Hosting:

`firebase deploy --only hosting`
