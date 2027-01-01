/* ==========================================================
   Safeco Servicing — ad attribution and conversion tracking
   One file, loaded on every page. It does three things:
   1. Saves the ad source (UTMs, gclid, fbclid) from the landing URL, so a
      visitor who browses a few pages still carries it to the form.
   2. Passes that source into the HighLevel form and booking iframes, so
      HighLevel stores it with the contact.
   3. Sends two conversions: "lead submitted" (HighLevel form or booking
      finished) and "call clicked" (any tel: link), to Google Tag Manager's
      dataLayer and, when their ids are set, to GA4, Google Ads and Meta.
   Fill the ids in CONFIG below. Any id left empty is simply skipped.
   ========================================================== */
(() => {
  "use strict";

  // ---- CONFIG -------------------------------------------------------------
  const CONFIG = {
    // Use Tag Manager OR the direct tags below, not both, or every hit counts twice.
    gtmId: "",          // e.g. "GTM-XXXXXXX". When set, only dataLayer events are sent.
    ga4Id: "G-E50800BQPK", // GA4 property "Safeco Systems", web stream www.safecopro.com
    adsId: "AW-18668164184", // Google Ads account 730-006-0197
    adsLeadLabel: "tyyxCJXU-NkdENio1sVF", // "Lead form submitted" conversion
    adsCallLabel: "",   // Google Ads conversion label for a phone tap
    metaPixelId: "",    // e.g. "123456789012345"
  };
  const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "fbclid", "msclkid"];
  const STORE = "safeco_attr";
  const DAYS = 90;

  window.dataLayer = window.dataLayer || [];
  const push = (o) => window.dataLayer.push(o);

  // ---- 1. Attribution: first ad touch wins, a newer ad click replaces it --
  const readStore = () => { try { return JSON.parse(localStorage.getItem(STORE)) || null; } catch { return null; } };
  const params = new URLSearchParams(location.search);
  const fromUrl = {};
  KEYS.forEach((k) => { const v = params.get(k); if (v) fromUrl[k] = v.slice(0, 200); });
  let attr = readStore();
  if (attr && Date.now() - (attr.ts || 0) > DAYS * 864e5) attr = null;
  if (Object.keys(fromUrl).length) {
    attr = { ...fromUrl, landing_page: location.pathname, referrer: document.referrer.slice(0, 300), ts: Date.now() };
  } else if (!attr) {
    attr = { landing_page: location.pathname, referrer: document.referrer.slice(0, 300), ts: Date.now() };
  }
  try { localStorage.setItem(STORE, JSON.stringify(attr)); } catch { /* private mode */ }
  window.SAFECO_ATTRIBUTION = attr;

  // ---- 2. Pass the source into HighLevel iframes ---------------------------
  const isGhl = (src) => /leadconnectorhq\.com\/widget\/(form|booking|survey)\//.test(src || "");
  const tagFrame = (f) => {
    const src = f.getAttribute("src");
    if (!isGhl(src) || f.dataset.attr) return;
    const u = new URL(src, location.href);
    KEYS.forEach((k) => { if (attr[k] && !u.searchParams.has(k)) u.searchParams.set(k, attr[k]); });
    f.dataset.attr = "1";
    if (u.toString() !== src) f.setAttribute("src", u.toString());
  };
  const tagFrames = () => document.querySelectorAll("iframe").forEach(tagFrame);

  // ---- 3. Tags --------------------------------------------------------------
  const load = (src) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); };
  const direct = !CONFIG.gtmId;
  if (CONFIG.gtmId) {
    push({ "gtm.start": Date.now(), event: "gtm.js" });
    load(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(CONFIG.gtmId)}`);
  } else if (CONFIG.ga4Id || CONFIG.adsId) {
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag("js", new Date());
    if (CONFIG.ga4Id) gtag("config", CONFIG.ga4Id);
    if (CONFIG.adsId) gtag("config", CONFIG.adsId);
    load(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(CONFIG.ga4Id || CONFIG.adsId)}`);
  }
  if (direct && CONFIG.metaPixelId) {
    /* Meta Pixel base code */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    fbq("init", CONFIG.metaPixelId);
    fbq("track", "PageView");
  }

  const page = location.pathname.replace(/\/$/, "") || "/";
  const service = page.startsWith("/smartwater") || page.includes("water") ? "water" : page.startsWith("/hvac") || page.includes("hvac") ? "hvac" : "general";
  const source = { utm_source: attr.utm_source || "", utm_medium: attr.utm_medium || "", utm_campaign: attr.utm_campaign || "" };

  const sent = {};
  const convert = (kind, extra = {}) => {
    const id = kind + ":" + (extra.form_id || extra.phone || "");
    if (kind === "lead" && sent[id] && Date.now() - sent[id] < 10000) return; // one lead per submit
    sent[id] = Date.now();
    const name = kind === "lead" ? "generate_lead" : "call_click";
    push({ event: name, lead_service: service, page_path: page, ...source, ...extra });
    if (!direct) return; // Tag Manager picks up the dataLayer event
    if (window.gtag) {
      if (CONFIG.ga4Id) gtag("event", name, { lead_service: service, ...extra });
      const label = kind === "lead" ? CONFIG.adsLeadLabel : CONFIG.adsCallLabel;
      if (CONFIG.adsId && label) gtag("event", "conversion", { send_to: `${CONFIG.adsId}/${label}` });
    }
    if (window.fbq) fbq("track", kind === "lead" ? "Lead" : "Contact", { content_category: service });
  };
  window.SAFECO_TRACK = convert;

  // Phone taps
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="tel:"]');
    if (a) convert("call", { phone: a.getAttribute("href").slice(4) });
  }, true);

  // HighLevel form submit / booking complete. HighLevel's embed posts messages
  // to this page: an array whose first item names the event. A form submit
  // carries the submitted fields as a JSON string; a booking sends
  // "msgsndr-booking-complete". (Format observed by others, not documented by
  // HighLevel: confirm with a test lead.)
  window.addEventListener("message", (e) => {
    let host = "";
    try { host = new URL(e.origin).hostname; } catch { return; }
    if (!/(^|\.)(leadconnectorhq|msgsndr|gohighlevel)\.com$/.test(host)) return;
    const d = e.data;
    if (!Array.isArray(d)) return;
    const evt = String(d[0] || "");
    if (evt === "msgsndr-booking-complete") return convert("lead", { lead_type: "booking" });
    const payload = d.find((x) => typeof x === "string" && x.includes('"email"') && /full_name|first_name|phone/.test(x));
    if (payload || /form-submit|form_submitted|submitted/i.test(evt)) convert("lead", { lead_type: "form" });
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tagFrames); else tagFrames();
})();
