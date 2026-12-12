/* GET /api/agreements/view?t=<viewToken> — read-only signed agreement for the homeowner or office (public, unguessable link). */
const A = require("../_lib/auth");
const D = require("../_lib/store");
module.exports = async (req, res) => {
  A.noStore(res);
  const t = String((req.query && req.query.t) || "");
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(t)) return res.status(400).json({ error: "That link isn't complete." });
  try {
    const r = await D.getAgreement(t);
    if (!r) return res.status(404).json({ error: "That agreement wasn't found." });
    const audit = Object.assign({}, r.audit); delete audit.ip; delete audit.userAgent;  // private details stay on the server
    res.status(200).json({ proposal: r.proposal, snap: r.snap, audit });
  } catch (e) { console.error(e); res.status(503).json({ error: "Couldn't load the agreement right now." }); }
};
