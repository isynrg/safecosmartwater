/* PUT /api/data/settings { settings } — owners save company settings, products and pricing for the whole team. */
const A = require("../_lib/auth");
const D = require("../_lib/store");
module.exports = async (req, res) => {
  A.noStore(res);
  if (req.method !== "PUT" && req.method !== "POST") return res.status(405).json({ error: "Use PUT" });
  const me = await A.currentUser(req);
  if (!me) return res.status(401).json({ error: "Please sign in." });
  if (me.role !== "owner") return res.status(403).json({ error: "Only owners can change company settings." });
  const b = await A.body(req);
  if (!b.settings || typeof b.settings !== "object" || JSON.stringify(b.settings).length > 512 * 1024) return res.status(400).json({ error: "Those settings couldn't be read." });
  const s = Object.assign({}, b.settings); delete s.settingsPin;
  try { const doc = await D.saveSettings(s, me.name); res.status(200).json({ updated: doc.updated }); }
  catch (e) { console.error(e); res.status(503).json({ error: "Couldn't save settings online right now." }); }
};
