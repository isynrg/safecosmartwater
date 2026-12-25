// Vercel serverless function: receives the "Book a free water test" form and
// sends the lead into GoHighLevel (GHL).
//
// Configure ONE of these in Vercel → Project → Settings → Environment Variables:
//   GHL_WEBHOOK_URL   – an "Inbound Webhook" trigger URL from a GHL workflow.
//                       The raw form JSON is forwarded to it as-is.
//   GHL_TOKEN         – a GHL Private Integration token (contacts.write scope),
//   GHL_LOCATION_ID     plus the sub-account (location) id. The contact is
//                       upserted directly through the GHL API, tagged and noted.
// Secrets stay server-side; the browser only ever talks to /api/lead.

const GHL_API = "https://services.leadconnectorhq.com";

const clean = (v, max = 200) => String(v ?? "").trim().slice(0, max);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = body || {};

  // Honeypot: bots fill hidden fields.
  if (clean(body.company)) return res.status(200).json({ ok: true });

  const lead = {
    name: clean(body.name, 120),
    phone: clean(body.phone, 40),
    zip: clean(body.zip, 10),
    email: clean(body.email, 160),
    concern: clean(body.concern, 120),
    time: clean(body.time, 40),
    page: clean(body.page, 300),
  };

  const digits = lead.phone.replace(/\D/g, "");
  if (!lead.name || digits.length < 10 || !/^\d{5}$/.test(lead.zip)) {
    return res.status(400).json({ ok: false, error: "Name, phone and 5-digit ZIP are required." });
  }

  const { GHL_WEBHOOK_URL, GHL_TOKEN, GHL_LOCATION_ID } = process.env;

  try {
    if (GHL_WEBHOOK_URL) {
      const r = await fetch(GHL_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lead, source: "SmartWater website", submittedAt: new Date().toISOString() }),
      });
      if (!r.ok) throw new Error(`Webhook responded ${r.status}`);
      return res.status(200).json({ ok: true });
    }

    if (GHL_TOKEN && GHL_LOCATION_ID) {
      const headers = {
        Authorization: `Bearer ${GHL_TOKEN}`,
        Version: "2021-07-28",
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      const [firstName, ...rest] = lead.name.split(/\s+/);
      const contact = {
        locationId: GHL_LOCATION_ID,
        firstName,
        lastName: rest.join(" ") || undefined,
        phone: lead.phone,
        email: lead.email || undefined,
        postalCode: lead.zip,
        source: "SmartWater website",
        tags: ["website lead", "free water test"],
      };
      const up = await fetch(`${GHL_API}/contacts/upsert`, { method: "POST", headers, body: JSON.stringify(contact) });
      if (!up.ok) throw new Error(`Upsert responded ${up.status}`);
      const data = await up.json();
      const id = data?.contact?.id;
      if (id) {
        const note = [
          "Free water test request (SmartWater website)",
          `Main concern: ${lead.concern || "not given"}`,
          `Best time to call: ${lead.time || "not given"}`,
          `ZIP: ${lead.zip}`,
        ].join("\n");
        // A failed note shouldn't lose the lead; the contact already exists.
        await fetch(`${GHL_API}/contacts/${id}/notes`, { method: "POST", headers, body: JSON.stringify({ body: note }) }).catch(() => {});
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(503).json({ ok: false, error: "Lead destination not configured." });
  } catch (err) {
    console.error("lead forward failed:", err.message);
    return res.status(502).json({ ok: false, error: "Could not reach CRM." });
  }
}
