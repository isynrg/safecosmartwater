/* POST /api/agreements/sign { proposal, snap, summary, token? }
 * Saves a frozen copy of a signed agreement with a signing record, files it with the deal,
 * and emails the homeowner and the office when email is set up.
 *  - Signed by a signed-in team member at the table: no token needed.
 *  - Signed remotely by the homeowner: the token from their link proves which proposal it is. */
const A = require("../../auth");
const D = require("../../store");
const M = require("../../mail");
// What a homeowner can change on their own link; everything else (prices, options, customer) comes from the rep's saved copy.
const HOMEOWNER_FIELDS = ["chosen", "payment", "savings", "site", "sigs", "initials", "initialsText", "signedAt"];
const stable = (v) => Array.isArray(v) ? `[${v.map(stable).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",")}}` : JSON.stringify(v === undefined ? null : v);
const priced = (options) => (options || []).map((o) => Object.assign({}, o, { items: (o.items || []).map((i) => { const c = Object.assign({}, i); delete c.redLine; delete c.image; return c; }) }));
const STALE = "Your specialist updated this proposal after sending it. Ask them for the new link, then sign that one.";
const okEmail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(e || "").trim());
module.exports = async (req, res) => {
  A.noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const b = await A.body(req);
  const p = b.proposal;
  if (!p || typeof p.id !== "string" || !p.signedAt || !p.sigs || !p.sigs.customer) return res.status(400).json({ error: "That agreement isn't signed yet." });
  if (JSON.stringify(b).length > 900 * 1024) return res.status(413).json({ error: "That agreement is too large to save." });

  let me = null, share = null;
  try { me = await A.currentUser(req); } catch (_) {}
  if (!me) {
    share = b.token ? await D.getShare(String(b.token)) : null;
    if (!share || share.proposalId !== p.id) return res.status(403).json({ error: "This link can't be used to sign. Ask your specialist for a new one." });
  }
  const ownerId = me ? (p.ownerId || me.id) : share.ownerId;
  if (me && ownerId !== me.id && me.role !== "owner") return res.status(403).json({ error: "That proposal belongs to another rep." });

  // Remote signing: check the homeowner's copy against the rep's saved proposal and company pricing,
  // so a changed or out-of-date link can't be signed at different prices.
  let base = p, serverSnap = null, verified = !!me;
  if (!me) {
    let saved = null, settingsDoc = null;
    try {
      [saved, settingsDoc] = await Promise.all([D.userProposals(share.ownerId).then((x) => x[p.id] || null), D.getSettings()]);
    } catch (e) { console.error("couldn't load the saved proposal for checking", e); return res.status(503).json({ error: "Couldn't save the agreement online right now. Please try again in a minute." }); }
    if (saved && saved.deleted) return res.status(410).json({ error: "This proposal is no longer available. Ask your specialist for a new one." });
    if (saved) {
      if (stable(priced(saved.options)) !== stable(priced(p.options))) return res.status(409).json({ error: STALE });
      base = Object.assign({}, saved);
      HOMEOWNER_FIELDS.forEach((k) => { if (p[k] !== undefined) base[k] = p[k]; });
      verified = true;
    }
    const st = settingsDoc && settingsDoc.settings;
    if (st) {
      const cs = b.snap || {};
      const planId = base.payment && base.payment.method === "finance" ? base.payment.planId : null;
      const plans = Array.isArray(st.financePlans) ? st.financePlans : cs.financePlans;
      const sp = planId && (plans || []).find((x) => x.id === planId);
      const cp = planId && (cs.financePlans || []).find((x) => x.id === planId);
      const taxRate = st.taxRate !== undefined ? st.taxRate : cs.taxRate;
      if (+cs.taxRate !== +taxRate || (planId && (!sp || !cp || +sp.apr !== +cp.apr || +sp.term !== +cp.term))) return res.status(409).json({ error: STALE });
      serverSnap = { company: Object.assign({}, cs.company, st.company), financePlans: plans, taxRate, addons: st.addons !== undefined ? st.addons : cs.addons };
    }
  }

  const now = Date.now();
  const viewToken = A.crypto.randomBytes(18).toString("base64url");
  const ua = String(req.headers["user-agent"] || "");
  const place = [req.headers["x-vercel-ip-city"], req.headers["x-vercel-ip-country-region"]].filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (_) { return x; } }).join(", ");
  const snap = Object.assign({}, serverSnap || b.snap || p.snap || {});
  // the saved copy is what the homeowner can open, so rep-only figures (red-line floor prices) are left out
  const clean = Object.assign({}, base, { options: priced(base.options) }); delete clean.snap; delete clean.history; delete clean.agreementError; delete clean.agreementRefused; delete clean.shareToken;
  const signers = Object.entries(base.sigs || {}).map(([role, s]) => ({ role, name: s.name, at: s.at, method: s.method }));
  const record = {
    viewToken, ownerId, proposal: clean, snap, summary: b.summary || null,
    audit: {
      savedAt: now, clientSignedAt: p.signedAt, verified, method: me ? "in person" : "remote link", rep: p.rep || "", recordedBy: me ? me.name : "homeowner",
      signers, ip: String(req.headers["x-forwarded-for"] || "").split(",")[0].trim(), userAgent: ua.slice(0, 300), place,
      consent: "Signers drew or typed their signatures and agreed that electronic signatures and records are valid for this agreement.",
    },
  };
  try { await D.saveAgreement(viewToken, record); }
  catch (e) { console.error(e); return res.status(503).json({ error: "Couldn't save the agreement online right now. It's saved on this device; try again." }); }

  // a remote signature also updates the deal on the rep's side right away
  if (!me) {
    try {
      const merged = Object.assign({}, base, { ownerId, status: "signed", agreement: { viewToken, savedAt: now }, updated: now });
      delete merged.snap; delete merged.agreementError; delete merged.shareToken;
      await D.mergeProposals(ownerId, [merged]);
    } catch (e) { console.error("deal update after remote signing failed", e); }
  }

  const origin = `https://${req.headers["x-forwarded-host"] || req.headers.host}`;
  const link = `${origin}/view#/agreement/${viewToken}`;
  const company = snap.company || {};
  const s = b.summary || {};
  const emailed = [];
  if (M.configured()) {
    const mail = { company, customerName: clean.customer && clean.customer.name, optionName: s.optionName || "", total: s.total || "", monthly: s.monthly || "", link, repName: clean.rep };
    const to = clean.customer && clean.customer.email;
    if (okEmail(to)) { const r = await M.send({ to, subject: `Your ${company.name || "SafeCo SmartWater"} agreement`, html: M.agreementEmail(mail), replyTo: okEmail(company.email) ? company.email : undefined }); if (r.ok) emailed.push(to); }
    if (okEmail(company.email)) { const r = await M.send({ to: company.email, subject: `Signed: ${(clean.customer && clean.customer.name) || "Customer"} — ${s.optionName || "agreement"}`, html: M.agreementEmail(Object.assign({ forOffice: true }, mail)) }); if (r.ok) emailed.push(company.email); }
  }
  res.status(200).json({ viewToken, link, emailed, emailConfigured: M.configured() });
};
