export async function sendMail(opts: { to: string; subject: string; body: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY가 설정되지 않았어요");
  const from = process.env.MAIL_FROM || "FlowBoard <onboarding@resend.dev>";
  const html = `<div style="font-family:-apple-system,'Malgun Gothic',sans-serif;font-size:14px;line-height:1.7;white-space:pre-wrap">${opts.body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")}</div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ from, to: [opts.to], subject: opts.subject, text: opts.body, html, reply_to: opts.replyTo }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.message || `Resend 오류 ${res.status}`);
  return data.id as string;
}
