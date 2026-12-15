import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/guard";
import { dbCall } from "@/lib/db";

const bad = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET() {
  if (!(await isAuthed())) return bad("로그인이 필요해요", 401);
  try { return NextResponse.json(await dbCall("contacts_list")); } catch (e: any) { return bad(e.message, 500); }
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return bad("로그인이 필요해요", 401);
  const b = await req.json().catch(() => ({}));
  const company = String(b.company || "").trim();
  const email = String(b.email || "").trim();
  if (!company) return bad("업체명을 입력해 주세요");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad("이메일 형식이 올바르지 않아요");
  try {
    return NextResponse.json(await dbCall("contact_save", { id: b.id, company, person: String(b.person || "").trim(), email, memo: String(b.memo || "").trim() }));
  } catch (e: any) { return bad(e.message, 500); }
}

export async function DELETE(req: Request) {
  if (!(await isAuthed())) return bad("로그인이 필요해요", 401);
  const { id } = await req.json().catch(() => ({}));
  if (!id) return bad("id가 필요해요");
  try { return NextResponse.json(await dbCall("contact_delete", { id })); } catch (e: any) { return bad(e.message, 500); }
}
