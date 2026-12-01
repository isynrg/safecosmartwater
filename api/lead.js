// Receives leads from both website forms and forwards them to GoHighLevel.
//
// Setup: in GoHighLevel create a Workflow with the "Inbound Webhook" trigger,
// copy its URL, and save it in Vercel as the environment variable
// GHL_WEBHOOK_URL (Project "safecopro" → Settings → Environment Variables).
// The URL stays on the server; it never appears in the page source.

const MAX_LEN = 2000;
const clean = (v) => (typeof v === "string" ? v.trim().slice(0, MAX_LEN) : "");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = body && typeof body === "object" ? body : {};

  // Honeypot: real visitors never fill this hidden field.
  if (clean(body.website)) return res.status(200).json({ ok: true });

  const name = clean(body.name);
  const email = clean(body.email);
  const phone = clean(body.phone);
  if (!name || (!email && !phone)) {
    return res.status(400).json({ ok: false, error: "Name and a phone or email are required." });
  }

  const [firstName, ...rest] = name.split(/\s+/);
  const site = clean(body.source) || "safecopro-website";
  const interest = clean(body.interest) || (site.includes("smartwater") ? "Water test" : "Install");

  const tags = ["website lead", site.includes("smartwater") ? "smartwater" : "safecopro"];
  if (interest) tags.push(interest.toLowerCase());

  const lead = {
    first_name: firstName,
    last_name: rest.join(" "),
    full_name: name,
    email,
    phone,
    postal_code: clean(body.zip),
    interest,
    concern: clean(body.concern),
    best_time: clean(body.time),
    message: clean(body.message),
    source: site,
    page: clean(body.page),
    tags,
    submitted_at: new Date().toISOString(),
  };

  const hook = process.env.GHL_WEBHOOK_URL;
  if (!hook) {
    console.error("GHL_WEBHOOK_URL is not set; lead not forwarded");
    return res.status(503).json({ ok: false, error: "Lead capture is not configured yet." });
  }

  try {
    const r = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead),
    });
    if (!r.ok) {
      console.error("GoHighLevel webhook returned", r.status);
      return res.status(502).json({ ok: false, error: "CRM rejected the lead." });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("GoHighLevel webhook failed", err);
    return res.status(502).json({ ok: false, error: "Could not reach the CRM." });
  }
};
