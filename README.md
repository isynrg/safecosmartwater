# SafeCo Pro — website (safecopro.com)

Static site (no build step). Open `index.html` or deploy the folder to any static host (Vercel, Netlify, GitHub Pages).

- `index.html` — page structure and copy
- `styles.css` — design system (Apple-inspired, light/dark sections, responsive)
- `main.js` — scroll effects, reveal animations, card tilt, contact form, and the Three.js 3D hero
- `assets/img/` — imagery generated with Higgsfield (WebP)
- `assets/vendor/` — GSAP 3.12.5, ScrollTrigger, Three.js r128 (vendored, no CDN needed)
- `smartwater/` — **SafeCo SmartWater** water-treatment funnel, served at `/smartwater`
- `vercel.json` — clean URLs (`/smartwater`) and asset caching

FloQuote (the proposal app on floquote.pro) lives on a different branch and Vercel project; this site never deploys there.

## Before launch
- **Leads → GoHighLevel:** both forms POST to `/api/lead` (`api/lead.js`), which forwards to a GoHighLevel Inbound Webhook. Set the Vercel env var `GHL_WEBHOOK_URL` on the `safecopro` project. If it fails, the main form falls back to an email draft to service@safecopro.com.
- Add phone number / address / license numbers to the footer if wanted.
