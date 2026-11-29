/* Online storage for proposals and settings (private Vercel Blob store).
 *   data/settings.json                  company settings, products, pricing (owners edit)
 *   data/proposals/<userId>.json        one file per team member: { items: { <proposalId>: proposal } }
 * Each proposal carries `updated` (ms). When two devices save the same proposal, the newer one wins.
 * Deleted proposals are kept as small tombstones { id, deleted: true, updated } so every device learns about it.
 * Writes use the blob's ETag (ifMatch) so simultaneous saves retry instead of overwriting each other.
 */
const { put, get, list } = require("@vercel/blob");

async function readWithTag(path, fallback) {
  try {
    const r = await get(path, { access: "private", useCache: false });
    if (!r || !r.stream) return { data: fallback, etag: null };
    return { data: JSON.parse(await new Response(r.stream).text()), etag: (r.blob && r.blob.etag) || null };
  } catch (e) {
    if (e && /not.?found/i.test(String(e.name || e.message))) return { data: fallback, etag: null };
    throw e;
  }
}
async function write(path, data, etag) {
  const opts = { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json", cacheControlMaxAge: 60 };
  if (etag) opts.ifMatch = etag;
  await put(path, JSON.stringify(data), opts);
}
const isConflict = (e) => e && /precondition/i.test(String(e.name || e.message || ""));

/* read-modify-write with retries when another device saved in between */
async function update(path, fallback, change) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, etag } = await readWithTag(path, fallback);
    const next = change(data);
    try { await write(path, next, etag); return next; }
    catch (e) { if (!isConflict(e) || attempt === 4) throw e; await new Promise((r) => setTimeout(r, 80 + Math.random() * 200)); }
  }
}

const SETTINGS = "data/settings.json";
const userFile = (id) => `data/proposals/${String(id).replace(/[^a-zA-Z0-9-]/g, "")}.json`;

async function getSettings() { return (await readWithTag(SETTINGS, null)).data; }
async function saveSettings(settings, by) {
  const doc = { settings, updated: Date.now(), by };
  await write(SETTINGS, doc);
  return doc;
}

async function userProposals(id) { return ((await readWithTag(userFile(id), { items: {} })).data.items) || {}; }
async function allProposals() {
  const files = [];
  let cursor;
  do {
    const r = await list({ prefix: "data/proposals/", cursor, limit: 1000 });
    r.blobs.forEach((b) => files.push(b.pathname));
    cursor = r.hasMore ? r.cursor : null;
  } while (cursor);
  const parts = await Promise.all(files.map((f) => readWithTag(f, { items: {} }).then((x) => x.data.items || {})));
  return Object.assign({}, ...parts);
}

/* merge incoming proposals into one owner's file; newer `updated` wins */
async function mergeProposals(ownerId, incoming) {
  const kept = [];
  await update(userFile(ownerId), { items: {} }, (doc) => {
    doc.items = doc.items || {};
    incoming.forEach((p) => {
      const cur = doc.items[p.id];
      if (!cur || (+p.updated || 0) >= (+cur.updated || 0)) { doc.items[p.id] = p; kept.push(p.id); }
    });
    // tombstones older than 90 days are dropped
    const cutoff = Date.now() - 90 * 864e5;
    Object.keys(doc.items).forEach((k) => { const x = doc.items[k]; if (x.deleted && x.updated < cutoff) delete doc.items[k]; });
    return doc;
  });
  return kept;
}

module.exports = { getSettings, saveSettings, userProposals, allProposals, mergeProposals };
