import { NextRequest, NextResponse } from "next/server";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/login") || pathname === "/api/login") return NextResponse.next();
  const has = req.cookies.get("fb_mail_session")?.value;
  if (!has) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "로그인이 필요해요" }, { status: 401 });
    return NextResponse.redirect(new URL("/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next|favicon.ico).*)"] };
