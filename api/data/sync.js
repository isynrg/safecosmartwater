/* GET /api/data/sync — everything this person should have on their device:
 * company settings, plus their proposals (owners get the whole team's). */
const A = require("../_lib/auth");
const D = require("../_lib/store");
module.exports = async (req, res) => {
  A.noStore(res);
  const me = await A.currentUser(req);
  if (!me) return res.status(401).json({ error: "Please sign in." });
  try {
    const owner = me.role === "owner";
    const [settingsDoc, items, shares] = await Promise.all([D.getSettings(), owner ? D.allProposals() : D.userProposals(me.id), D.shareStats(owner ? null : me.id).catch(() => ({}))]);
    res.status(200).json({ serverTime: Date.now(), settings: settingsDoc, proposals: Object.values(items), shares });
  } catch (e) {
    console.error(e);
    res.status(503).json({ error: "Couldn't reach online storage. Your work is safe on this device and will sync later." });
  }
};
