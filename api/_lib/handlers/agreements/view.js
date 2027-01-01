/* GET /api/agreements/view?t=<viewToken> — read-only signed agreement for the homeowner or office (public, unguessable link). */
const A = require("../../auth");
const D = require("../../store");
module.exports = async (req, res) => {
  A.noStore(res);
  const t = String((req.query && req.query.t) || "");
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(t)) return res.status(400).json({ error: "That link isn't complete." });
  try {
    const r = await D.getAgreement(t);
    if (!r) return res.status(404).json({ error: "That agreement wasn't found." });
    const audit = Object.assign({}, r.audit); delete audit.ip; delete audit.userAgent;  // private details stay on the server
    // never show rep-only figures, including on agreements saved before they were stripped at signing
    const proposal = Object.assign({}, r.proposal, { options: (r.proposal.options || []).map((o) => Object.assign({}, o, { items: (o.items || []).map((i) => { const c = Object.assign({}, i); delete c.redLine; return c; }) })) });
    delete proposal.history; delete proposal.shareToken;
    res.status(200).json({ proposal, snap: r.snap, audit });
  } catch (e) { console.error(e); res.status(503).json({ error: "Couldn't load the agreement right now." }); }
};
