import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/guard";
import { dbCall } from "@/lib/db";
import { sendMail } from "@/lib/mail";

export async function POST(req: Request) {
  if (!(await isAuthed())) return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const to = String(b.to || "").trim();
  const subject = String(b.subject || "").trim();
  const body = String(b.body || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return NextResponse.json({ error: "받는 사람 이메일이 올바르지 않아요" }, { status: 400 });
  if (!subject || !body) return NextResponse.json({ error: "제목과 본문을 입력해 주세요" }, { status: 400 });
  const log = await dbCall("log_save", { contact_id: b.contact_id || "", kind: b.kind || "quote", to_email: to, subject, body, status: "draft" });
  try {
    const id = await sendMail({ to, subject, body, replyTo: b.replyTo || undefined });
    await dbCall("log_save", { id: log.id, status: "sent", resend_id: id });
    return NextResponse.json({ ok: true, id });
  } catch (e: any) {
    await dbCall("log_save", { id: log.id, status: "failed", error: String(e.message).slice(0, 300) }).catch(() => {});
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
