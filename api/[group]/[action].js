/* One server function for every /api/<group>/<action> route.
 * Vercel's Hobby plan allows 12 functions per deployment, so the handlers live in
 * api/_lib/handlers/ (not deployed as separate functions) and this file dispatches to them.
 * The web addresses are unchanged, e.g. /api/auth/login, /api/data/sync. */
const ROUTES = {
  "auth/status": require("../_lib/handlers/auth/status.js"),
  "auth/setup": require("../_lib/handlers/auth/setup.js"),
  "auth/login": require("../_lib/handlers/auth/login.js"),
  "auth/logout": require("../_lib/handlers/auth/logout.js"),
  "auth/me": require("../_lib/handlers/auth/me.js"),
  "auth/users": require("../_lib/handlers/auth/users.js"),
  "auth/log": require("../_lib/handlers/auth/log.js"),
  "data/sync": require("../_lib/handlers/data/sync.js"),
  "data/proposals": require("../_lib/handlers/data/proposals.js"),
  "data/settings": require("../_lib/handlers/data/settings.js"),
  "shares/create": require("../_lib/handlers/shares/create.js"),
  "track/open": require("../_lib/handlers/track/open.js"),
  "agreements/sign": require("../_lib/handlers/agreements/sign.js"),
  "agreements/view": require("../_lib/handlers/agreements/view.js"),
  "leads/inbound": require("../_lib/handlers/leads/inbound.js"),
};
module.exports = async (req, res) => {
  const q = req.query || {};
  let key = `${q.group || ""}/${q.action || ""}`;
  if (!ROUTES[key]) { // fall back to the path itself
    const m = String(req.url || "").match(/^\/api\/([a-z]+)\/([a-z]+)/i);
    if (m) key = `${m[1]}/${m[2]}`;
  }
  const handler = ROUTES[key];
  if (!handler) { res.statusCode = 404; res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ error: "Not found" })); }
  return handler(req, res);
};
