/* POST /api/shares/create { proposalId, ownerId } — register a homeowner link so opens can be tracked. */
const A = require("../_lib/auth");
const D = require("../_lib/store");
module.exports = async (req, res) => {
  A.noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const me = await A.currentUser(req);
  if (!me) return res.status(401).json({ error: "Please sign in." });
  const b = await A.body(req);
  if (!b.proposalId) return res.status(400).json({ error: "Missing proposal." });
  const ownerId = b.ownerId || me.id;
  if (ownerId !== me.id && me.role !== "owner") return res.status(403).json({ error: "That proposal belongs to another rep." });
  const token = A.crypto.randomBytes(18).toString("base64url");
  try { await D.createShare(token, String(b.proposalId), ownerId); res.status(200).json({ token }); }
  catch (e) { console.error(e); res.status(503).json({ error: "Couldn't register the link. It still works, but opens won't be tracked." }); }
};
