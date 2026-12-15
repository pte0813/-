import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/guard";
import { makeDraft } from "@/lib/ai";
import { KINDS, Kind } from "@/lib/templates";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await isAuthed())) return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  if (!(b.kind in KINDS)) return NextResponse.json({ error: "메일 유형이 올바르지 않아요" }, { status: 400 });
  if (!String(b.situation || "").trim()) return NextResponse.json({ error: "상황을 입력해 주세요" }, { status: 400 });
  const draft = await makeDraft({
    kind: b.kind as Kind,
    company: String(b.company || ""),
    person: String(b.person || ""),
    situation: String(b.situation || ""),
    detail: String(b.detail || ""),
    tone: String(b.tone || "정중하고 격식 있게"),
    sender: String(b.sender || ""),
  });
  return NextResponse.json(draft);
}
