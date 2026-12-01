// Vercel serverless function: emails an OncoNexa analysis request via Resend.
// Port of views/pricing.py :: send_analysis_request.
// Needs two environment variables in the Vercel project:
//   RESEND_API_KEY          – Resend API key
//   ONCONEXA_REQUEST_EMAIL  – address that receives the requests

const PACKAGES = ["Essential", "Advanced", "Custom Research"];
const str = (v, max = 5000) => String(v ?? "").slice(0, max);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  // trim: values pasted into the dashboard or CLI can carry stray whitespace / newlines
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  const recipient = (process.env.ONCONEXA_REQUEST_EMAIL || "").trim();
  if (!apiKey || !recipient) {
    return res.status(500).json({ error: "The request email service is not configured." });
  }

  let b = req.body;
  if (typeof b === "string") {
    try { b = JSON.parse(b || "{}"); } catch { return res.status(400).json({ error: "Invalid JSON body." }); }
  }
  b = b || {};

  const selected_package = str(b.selected_package, 40);
  const name = str(b.name, 200).trim();
  const organization = str(b.organization, 200).trim();
  const email = str(b.email, 200).trim();
  const data_type = str(b.data_type, 100);
  const dataset_size = str(b.dataset_size, 200).trim();
  const cancer_type = str(b.cancer_type, 200).trim();
  const project_description = str(b.project_description, 5000).trim();

  if (!PACKAGES.includes(selected_package)) return res.status(400).json({ error: "Unknown package." });
  if (!name || !email || !project_description) {
    return res.status(400).json({ error: "Please complete all required fields marked with *." });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Please enter a valid email address." });

  const text = `
New OncoNexa analysis request

Package:
${selected_package}

Name:
${name}

Organization:
${organization || "Not provided"}

Customer email:
${email}

Data type:
${data_type}

Dataset size:
${dataset_size || "Not provided"}

Cancer / disease area:
${cancer_type || "Not provided"}

Project description:
${project_description}

Please review this request and contact the customer at:
${email}
`;

  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: "OncoNexa <onboarding@resend.dev>",
        to: [recipient],
        subject: `OncoNexa Analysis Request — ${selected_package}`,
        reply_to: email,
        text,
      }),
    });
    if (!r.ok) {
      const detail = await r.json().catch(() => ({}));
      console.error("Resend error", r.status, detail);
      return res.status(502).json({ error: `Email service returned ${r.status}${detail.message ? `: ${detail.message}` : "."}` });
    }
    const out = await r.json().catch(() => ({}));
    return res.status(200).json({ ok: true, id: out.id ?? null });
  } catch {
    return res.status(502).json({ error: "Could not reach the email service." });
  }
}
