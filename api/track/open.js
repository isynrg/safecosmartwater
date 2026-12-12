/* POST /api/track/open { token } — a homeowner opened their proposal link (public). */
const A = require("../_lib/auth");
const D = require("../_lib/store");
module.exports = async (req, res) => {
  A.noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const b = await A.body(req);
  const token = String(b.token || "");
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return res.status(400).json({ error: "Bad link." });
  try {
    const share = await D.getShare(token);
    if (!share) return res.status(404).json({ error: "Unknown link." });
    const ua = String(req.headers["user-agent"] || "");
    const device = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows PC" : "Device";
    await D.recordOpen(share, device);
    res.status(200).json({ ok: true });
  } catch (e) { console.error(e); res.status(200).json({ ok: false }); }
};
