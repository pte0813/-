import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/guard";
import { dbCall } from "@/lib/db";

export async function GET() {
  if (!(await isAuthed())) return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
  try { return NextResponse.json(await dbCall("logs_list", { limit: 50 })); } catch (e: any) { return NextResponse.json({ error: e.message }, { status: 500 }); }
}
