"use client";
import { useState } from "react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) location.href = "/"; else { setErr((await r.json()).error || "로그인 실패"); setBusy(false); }
  }
  return (
    <form className="login card" onSubmit={go}>
      <h2>플로우보드 메일 자동화</h2>
      <label>공유 비밀번호</label>
      <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
      <div style={{ marginTop: 12 }}><button disabled={busy || !pw}>들어가기</button></div>
      {err && <div className="msg err">{err}</div>}
    </form>
  );
}
