/* Email for signed agreements.
 * Sends through the email service connected to this Vercel project. Until one is connected
 * (no API key in the environment) nothing is sent and callers are told email isn't set up,
 * so signing never fails because of email.
 */
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function configured() { return !!process.env.RESEND_API_KEY; }

async function send({ to, subject, html, replyTo }) {
  if (!configured()) return { ok: false, reason: "not-configured" };
  const from = process.env.MAIL_FROM || "SafeCo SmartWater <agreements@floquote.pro>";
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(Object.assign({ from, to: [].concat(to), subject, html }, replyTo ? { reply_to: replyTo } : {})),
  });
  if (!r.ok) { const t = await r.text().catch(() => ""); console.error("mail send failed", r.status, t.slice(0, 300)); return { ok: false, reason: "send-failed" }; }
  return { ok: true };
}

function agreementEmail({ company, customerName, optionName, total, monthly, link, forOffice, repName }) {
  const title = forOffice ? `Signed: ${esc(customerName)} — ${esc(optionName)}` : `Your ${esc(company.name || "SafeCo SmartWater")} agreement`;
  const intro = forOffice
    ? `<p><b>${esc(customerName)}</b> signed the agreement for <b>${esc(optionName)}</b>${repName ? ` with ${esc(repName)}` : ""}.</p>`
    : `<p>Hi ${esc(String(customerName || "").split(" ")[0] || "there")},</p><p>Thank you for choosing ${esc(company.name || "SafeCo SmartWater Systems")}. Your signed agreement is ready to view, download or print any time.</p>`;
  return `<!doctype html><html><body style="margin:0;background:#eef3f8;font-family:Arial,Helvetica,sans-serif;color:#0b1a2e">
  <div style="max-width:560px;margin:0 auto;padding:24px">
    <div style="background:#071326;border-radius:14px 14px 0 0;padding:18px 24px;color:#fff;font-weight:bold;font-size:18px">${esc(company.name || "SafeCo SmartWater Systems")}</div>
    <div style="background:#fff;border-radius:0 0 14px 14px;padding:24px">
      <h1 style="font-size:20px;margin:0 0 12px">${title}</h1>
      ${intro}
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:15px">
        <tr><td style="padding:6px 0;color:#64758a">System</td><td style="padding:6px 0;text-align:right"><b>${esc(optionName)}</b></td></tr>
        <tr><td style="padding:6px 0;color:#64758a">Total investment</td><td style="padding:6px 0;text-align:right"><b>${esc(total)}</b></td></tr>
        ${monthly ? `<tr><td style="padding:6px 0;color:#64758a">Estimated monthly</td><td style="padding:6px 0;text-align:right"><b>${esc(monthly)}</b></td></tr>` : ""}
      </table>
      <p style="text-align:center;margin:24px 0"><a href="${esc(link)}" style="background:#1f6fe0;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:bold;display:inline-block">View signed agreement</a></p>
      <p style="font-size:13px;color:#64758a">Questions? Call ${esc(company.phone || "")}. ${esc(company.website || "")}</p>
    </div>
  </div></body></html>`;
}

module.exports = { configured, send, agreementEmail };
