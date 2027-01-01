/* POST /api/leads/inbound — a website form (sent by a GoHighLevel workflow webhook) becomes a draft proposal.
 *  - Needs the shared key in LEADS_KEY, sent as an `x-lead-key` header or a `lead_key` custom-data field.
 *  - The draft goes to LEADS_OWNER_EMAIL, or to the first active owner when that isn't set.
 *  - One draft per contact: a repeat submission only adds a line to the activity log, so a rep's edits are never overwritten.
 */
const A = require("../../auth");
const D = require("../../store");

const sha = (s) => A.crypto.createHash("sha256").update(String(s)).digest();
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const text = (v, max = 120) => (Array.isArray(v) ? v.join(", ") : v == null || typeof v === "object" ? "" : String(v)).replace(/\s+/g, " ").trim().slice(0, max);

/* look a value up by any of its likely labels, in the custom data first and then the contact itself */
function reader(b) {
  const flat = {};
  [b.contact, b, b.customData].forEach((o) => { if (o && typeof o === "object") Object.keys(o).forEach((k) => { const v = text(o[k], 400); if (v) flat[norm(k)] = v; }); });
  return (max, ...names) => { for (const n of names) if (flat[norm(n)]) return flat[norm(n)].slice(0, max); return ""; };
}
/* which of the company's preset options fits what they asked for; null when they're not sure */
function wantedOption(options, system) {
  const s = system.toLowerCase();
  const re = /complete/.test(s) ? /complete/i : /whole|softener/.test(s) ? /whole/i : /\bro\b|drinking|osmosis/.test(s) ? /drink|\bro\b|osmosis/i : null;
  if (!re) return -1;
  return options.findIndex((o) => re.test(o.name));
}
function defaults() {
  const g = globalThis, had = g.window; g.window = g.window || g;
  try { require("../../../../js/data.js"); require("../../../../js/pricing.js"); return (g.SC || (g.window && g.window.SC) || {}).DEFAULTS || null; }
  finally { if (had === undefined) delete g.window; }
}
const monthly = (n, plan) => { const t = +plan.term || 1, r = (+plan.apr || 0) / 1200; return r === 0 ? n / t : (n * r) / (1 - Math.pow(1 + r, -t)); };

function build({ id, owner, settings, lead }) {
  const uid = () => A.crypto.randomBytes(5).toString("hex");
  const now = Date.now();
  const d = new Date(new Date(now).toLocaleString("en-US", { timeZone: "America/Chicago" }));
  const pad = (n) => String(n).padStart(2, "0");
  const products = settings.products || [];
  const item = (pid) => { const p = products.find((x) => x.id === pid); return p ? { pid: p.id, name: p.name, short: p.short, category: p.category, price: +p.price, redLine: +p.redLine, includes: (p.includes || []).slice(), bullets: (p.bullets || []).slice(), image: p.image } : null; };
  const options = (settings.optionPresets || []).map((o) => ({ id: uid(), label: o.label, name: o.name, recommended: !!o.recommended, items: (o.items || []).map(item).filter(Boolean), addons: [] }));
  let chosen = wantedOption(options, lead.system);
  if (chosen < 0) chosen = options.findIndex((o) => o.recommended);
  if (chosen < 0) chosen = Math.max(0, options.length - 1);
  const plan = (settings.financePlans || []).slice().sort((a, b) => monthly(10000, a) - monthly(10000, b))[0];
  return {
    id, ownerId: owner.id, order: `SC-${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${Math.floor(1000 + Math.random() * 9000)}`,
    status: "draft", created: now, updated: now, rep: owner.name, source: lead.source, leadContactId: lead.contactId,
    customer: { name: lead.name, co: "", phone: lead.phone, email: lead.email, address: lead.address, city: lead.city, state: lead.state || "TX", zip: lead.zip },
    test: { hardness: null, chlorine: null, tds: null, iron: null, ph: null, notes: lead.concern ? `Main water concern: ${lead.concern}` : "" }, // shown to the homeowner
    area: { zip: lead.zip, utility: "", served: "", source: "", url: "", pws: "", contaminants: [], pulledAt: null },
    options, chosen, savings: JSON.parse(JSON.stringify(settings.savings || {})),
    payment: { method: "finance", planId: plan ? plan.id : null, down: 0 }, installFee: settings.installFee,
    site: { people: "", flooring: "", ice: "", notes: "", installDate: "" },
    checklist: {}, initials: {}, initialsText: "", sigs: {}, signedAt: null,
    history: [{ t: now, e: summary(lead) }], // rep-only activity log
  };
}
const summary = (l) => [`Lead from ${l.source}`, l.system && `Wants: ${l.system}`, l.concern && `Concern: ${l.concern}`, l.owns && `Owns the home: ${l.owns}`].filter(Boolean).join(" · ");

module.exports = async (req, res) => {
  A.noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const key = process.env.LEADS_KEY;
  if (!key) return res.status(503).json({ error: "Lead inbox isn't set up." });
  const b = await A.body(req);
  const get = reader(b);
  const given = req.headers["x-lead-key"] || get(200, "lead_key");
  if (!given || !A.crypto.timingSafeEqual(sha(given), sha(key))) return res.status(401).json({ error: "Not allowed." });

  const lead = {
    contactId: get(60, "contact_id"), name: [get(60, "first_name"), get(60, "last_name")].filter(Boolean).join(" ") || get(120, "full_name", "name"),
    phone: get(30, "phone"), email: get(120, "email"), address: get(160, "address1", "address"), city: get(80, "city"), state: get(20, "state"),
    zip: (get(20, "postal_code", "zip").match(/\d{5}/) || [""])[0],
    system: get(120, "which_system", "Which system do you want?"), concern: get(120, "main_water_concern"), owns: get(20, "owns_home", "Do you own the home?"),
    source: get(80, "lead_source") || "SmartWater website form",
  };
  if (!lead.phone && !lead.email) return res.status(400).json({ error: "A lead needs a phone number or an email." });

  try {
    const want = A.normEmail(process.env.LEADS_OWNER_EMAIL);
    const team = (await A.getUsers()).filter((u) => u.active !== false);
    const owner = want ? team.find((u) => A.normEmail(u.email) === want) : team.find((u) => u.role === "owner");
    if (!owner) { console.error("lead inbox: no matching team member"); return res.status(503).json({ error: "No one to assign this lead to." }); }

    const id = "ld" + sha(lead.contactId || lead.email.toLowerCase() || lead.phone.replace(/\D/g, "")).toString("hex").slice(0, 12);
    const all = await D.allProposals(); // the deal may since have been moved to another rep
    const cur = all[id];
    if (cur && !cur.deleted) {
      if (!cur.signedAt) {
        cur.history = (cur.history || []).concat({ t: Date.now(), e: "Sent the form again. " + summary(lead) }).slice(-200);
        cur.updated = Date.now();
        await D.mergeProposals(cur.ownerId || owner.id, [cur]);
      }
      return res.status(200).json({ ok: true, id, created: false });
    }
    const doc = await D.getSettings();
    const settings = Object.assign({}, defaults() || {}, (doc && doc.settings) || {});
    await D.mergeProposals(owner.id, [build({ id, owner, settings, lead })]);
    res.status(200).json({ ok: true, id, created: true });
  } catch (e) {
    console.error("lead inbox failed", e);
    res.status(503).json({ error: "Couldn't save the lead right now." }); // the sender can retry
  }
};
