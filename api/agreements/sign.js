/* POST /api/agreements/sign { proposal, snap, summary, token? }
 * Saves a frozen copy of a signed agreement with a signing record, files it with the deal,
 * and emails the homeowner and the office when email is set up.
 *  - Signed by a signed-in team member at the table: no token needed.
 *  - Signed remotely by the homeowner: the token from their link proves which proposal it is. */
const A = require("../_lib/auth");
const D = require("../_lib/store");
const M = require("../_lib/mail");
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

  const now = Date.now();
  const viewToken = A.crypto.randomBytes(18).toString("base64url");
  const ua = String(req.headers["user-agent"] || "");
  const place = [req.headers["x-vercel-ip-city"], req.headers["x-vercel-ip-country-region"]].filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch (_) { return x; } }).join(", ");
  const snap = Object.assign({}, b.snap || p.snap || {});
  const clean = Object.assign({}, p); delete clean.snap; delete clean.history;
  const signers = Object.entries(p.sigs || {}).map(([role, s]) => ({ role, name: s.name, at: s.at, method: s.method }));
  const record = {
    viewToken, ownerId, proposal: clean, snap, summary: b.summary || null,
    audit: {
      savedAt: now, clientSignedAt: p.signedAt, method: me ? "in person" : "remote link", rep: p.rep || "", recordedBy: me ? me.name : "homeowner",
      signers, ip: String(req.headers["x-forwarded-for"] || "").split(",")[0].trim(), userAgent: ua.slice(0, 300), place,
      consent: "Signers drew or typed their signatures and agreed that electronic signatures and records are valid for this agreement.",
    },
  };
  try { await D.saveAgreement(viewToken, record); }
  catch (e) { console.error(e); return res.status(503).json({ error: "Couldn't save the agreement online right now. It's saved on this device; try again." }); }

  // a remote signature also updates the deal on the rep's side right away
  if (!me) {
    try {
      const merged = Object.assign({}, clean, { ownerId, status: "signed", agreement: { viewToken, savedAt: now }, updated: now });
      await D.mergeProposals(ownerId, [merged]);
    } catch (e) { console.error("deal update after remote signing failed", e); }
  }

  const origin = `https://${req.headers["x-forwarded-host"] || req.headers.host}`;
  const link = `${origin}/view#/agreement/${viewToken}`;
  const company = snap.company || {};
  const s = b.summary || {};
  const emailed = [];
  if (M.configured()) {
    const base = { company, customerName: p.customer && p.customer.name, optionName: s.optionName || "", total: s.total || "", monthly: s.monthly || "", link, repName: p.rep };
    const to = p.customer && p.customer.email;
    if (okEmail(to)) { const r = await M.send({ to, subject: `Your ${company.name || "SafeCo SmartWater"} agreement`, html: M.agreementEmail(base), replyTo: okEmail(company.email) ? company.email : undefined }); if (r.ok) emailed.push(to); }
    if (okEmail(company.email)) { const r = await M.send({ to: company.email, subject: `Signed: ${(p.customer && p.customer.name) || "Customer"} — ${s.optionName || "agreement"}`, html: M.agreementEmail(Object.assign({ forOffice: true }, base)) }); if (r.ok) emailed.push(company.email); }
  }
  res.status(200).json({ viewToken, link, emailed, emailConfigured: M.configured() });
};
