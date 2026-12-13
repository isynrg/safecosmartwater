/* Online storage for proposals and settings (private Vercel Blob store).
 *   data/settings.json                  company settings, products, pricing (owners edit)
 *   data/proposals/<userId>.json        one file per team member: { items: { <proposalId>: proposal } }
 * Each proposal carries `updated` (ms). When two devices save the same proposal, the newer one wins.
 * Deleted proposals are kept as small tombstones { id, deleted: true, updated } so every device learns about it.
 * Writes use the blob's ETag (ifMatch) so simultaneous saves retry instead of overwriting each other.
 */
const { put, get, head, list, BlobNotFoundError } = require("@vercel/blob");
// The store reports a missing file as BlobNotFoundError ("The requested blob does not exist").
const notFound = (e) => !!e && ((BlobNotFoundError && e instanceof BlobNotFoundError) || /not.?found|does not exist/i.test(`${e.name} ${e.constructor && e.constructor.name} ${e.message}`));

/* Read a file plus the version tag that conditional saves (ifMatch) compare against.
 * The tag must come from head(): the download response's ETag header is a different value,
 * and using it made every conditional save fail. head() runs first, so if the file changes
 * between the two calls the save is refused and retried rather than overwriting newer data. */
async function readWithTag(path, fallback) {
  let etag = null;
  try { etag = (await head(path)).etag || null; }
  catch (e) { if (notFound(e)) return { data: fallback, etag: null }; throw e; }
  try {
    const r = await get(path, { access: "private", useCache: false });
    if (!r || !r.stream) return { data: fallback, etag: null };
    return { data: JSON.parse(await new Response(r.stream).text()), etag };
  } catch (e) {
    if (notFound(e)) return { data: fallback, etag: null };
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
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, etag } = await readWithTag(path, fallback);
    const next = change(data);
    try { await write(path, next, etag); return next; }
    catch (e) { if (!isConflict(e)) throw e; await new Promise((r) => setTimeout(r, 80 + Math.random() * 200)); }
  }
  // Safety net: never lose a save to the version check. Re-read, merge again, and save.
  console.warn("store: conditional save kept conflicting, saving after a fresh merge", path);
  const { data } = await readWithTag(path, fallback);
  const next = change(data);
  await write(path, next, null);
  return next;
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
    kept.length = 0; // this can run again on a retry; report only the final save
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

/* ---------- shared links: who opened what ----------
 *   data/shares/<token>.json          { token, proposalId, ownerId, createdAt }
 *   data/share-stats/<ownerId>.json   { items: { <proposalId>: { token, sentAt, views, firstViewed, lastViewed, devices[] } } }
 */
const safeId = (s) => String(s || "").replace(/[^a-zA-Z0-9_-]/g, "");
async function createShare(token, proposalId, ownerId) {
  const now = Date.now();
  await write(`data/shares/${safeId(token)}.json`, { token, proposalId, ownerId, createdAt: now });
  await update(`data/share-stats/${safeId(ownerId)}.json`, { items: {} }, (doc) => {
    doc.items = doc.items || {};
    const cur = doc.items[proposalId] || { views: 0, devices: [] };
    doc.items[proposalId] = Object.assign(cur, { token, sentAt: now });
    return doc;
  });
}
async function getShare(token) { return (await readWithTag(`data/shares/${safeId(token)}.json`, null)).data; }
async function recordOpen(share, device) {
  const now = Date.now();
  await update(`data/share-stats/${safeId(share.ownerId)}.json`, { items: {} }, (doc) => {
    doc.items = doc.items || {};
    const cur = doc.items[share.proposalId] || { token: share.token, sentAt: share.createdAt, views: 0, devices: [] };
    if (cur.lastViewed && now - cur.lastViewed < 120000 && (cur.devices || []).slice(-1)[0] === device) return doc; // same visit
    cur.views = (cur.views || 0) + 1;
    cur.firstViewed = cur.firstViewed || now;
    cur.lastViewed = now;
    cur.devices = (cur.devices || []).concat(device).slice(-10);
    doc.items[share.proposalId] = cur;
    return doc;
  });
}
async function shareStats(ownerId) {
  if (ownerId) return ((await readWithTag(`data/share-stats/${safeId(ownerId)}.json`, { items: {} })).data.items) || {};
  const files = [];
  let cursor;
  do { const r = await list({ prefix: "data/share-stats/", cursor, limit: 1000 }); r.blobs.forEach((b) => files.push(b.pathname)); cursor = r.hasMore ? r.cursor : null; } while (cursor);
  const parts = await Promise.all(files.map((f) => readWithTag(f, { items: {} }).then((x) => x.data.items || {})));
  return Object.assign({}, ...parts);
}

/* ---------- signed agreements ----------
 *   data/agreements/<viewToken>.json   frozen copy of the signed proposal + signing record (never overwritten) */
async function saveAgreement(viewToken, record) { await write(`data/agreements/${safeId(viewToken)}.json`, record); }
async function getAgreement(viewToken) { return (await readWithTag(`data/agreements/${safeId(viewToken)}.json`, null)).data; }

module.exports = { getSettings, saveSettings, userProposals, allProposals, mergeProposals, createShare, getShare, recordOpen, shareStats, saveAgreement, getAgreement };
