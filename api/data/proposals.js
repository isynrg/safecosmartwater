/* POST /api/data/proposals { proposals: [...] } — save changed proposals (and deletions as tombstones).
 * Sales reps can save only their own proposals; owners can save anyone's. */
const A = require("../_lib/auth");
const D = require("../_lib/store");
const MAX = 400 * 1024; // per proposal, generous: signatures are small vector paths
module.exports = async (req, res) => {
  A.noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const me = await A.currentUser(req);
  if (!me) return res.status(401).json({ error: "Please sign in." });
  const b = await A.body(req);
  const list = Array.isArray(b.proposals) ? b.proposals.slice(0, 200) : [];
  const groups = {}, refused = [];
  list.forEach((p) => {
    if (!p || typeof p.id !== "string" || !p.id || JSON.stringify(p).length > MAX) return refused.push(p && p.id);
    const owner = p.ownerId || me.id;
    if (owner !== me.id && me.role !== "owner") return refused.push(p.id);
    p.ownerId = owner;
    (groups[owner] = groups[owner] || []).push(p);
  });
  try {
    const saved = [];
    for (const owner of Object.keys(groups)) saved.push(...(await D.mergeProposals(owner, groups[owner])));
    res.status(200).json({ saved, refused, serverTime: Date.now() });
  } catch (e) {
    console.error(e);
    res.status(503).json({ error: "Couldn't save online right now. Your work is safe on this device and will sync later." });
  }
};
