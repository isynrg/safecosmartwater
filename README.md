# SafeCo Servicing — website (safecopro.com)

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
- **Leads → GoHighLevel:** the contact form (`/`) and the SmartWater booking form (`/smartwater`) are an Agency Autopilot hosted form (id `68e1a20b05da4e`) that delivers to the HighLevel sub-account *Safeco Servicing LLC*. `api/lead.js` is an alternative path (GoHighLevel Inbound Webhook via the `GHL_WEBHOOK_URL` env var) kept for when the site's own styled forms come back.
- Add phone number / address / license numbers to the footer if wanted.
