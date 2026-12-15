"use client";
import { useEffect, useState } from "react";
import { KINDS, TONES, Kind } from "@/lib/templates";

type Contact = { id: string; company: string; person: string; email: string; memo: string };
type Log = { id: string; kind: string; to_email: string; subject: string; status: string; created_at: string; error?: string };

async function api(path: string, method = "GET", body?: unknown) {
  const r = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { location.href = "/login"; throw new Error("로그인이 필요해요"); }
  if (!r.ok) throw new Error(j.error || "오류가 발생했어요");
  return j;
}

export default function Home() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [sel, setSel] = useState("");
  const [kind, setKind] = useState<Kind>("quote");
  const [f, setF] = useState<Record<string, string>>({});
  const [tone, setTone] = useState(TONES[0]);
  const [sender, setSender] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [src, setSrc] = useState("");
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [nc, setNc] = useState({ company: "", person: "", email: "", memo: "" });

  const contact = contacts.find((c) => c.id === sel);
  const note = (t: string, ok = false) => setMsg({ t, ok });

  async function load() {
    try { setContacts(await api("/api/contacts")); setLogs(await api("/api/logs")); } catch (e: any) { note(e.message); }
  }
  useEffect(() => { load(); setSender(localStorage.getItem("fb_sender") || ""); }, []);

  async function addContact() {
    try {
      const c = await api("/api/contacts", "POST", nc);
      setNc({ company: "", person: "", email: "", memo: "" });
      await load(); setSel(c.id); note("업체를 저장했어요", true);
    } catch (e: any) { note(e.message); }
  }
  async function delContact() {
    if (!contact || !confirm(`${contact.company}을(를) 삭제할까요? (발송 이력은 남아요)`)) return;
    try { await api("/api/contacts", "DELETE", { id: contact.id }); setSel(""); await load(); } catch (e: any) { note(e.message); }
  }
  async function draft() {
    if (!contact) return note("먼저 업체를 선택해 주세요");
    setBusy("draft"); setMsg(null);
    try {
      localStorage.setItem("fb_sender", sender);
      const d = await api("/api/draft", "POST", { kind, company: contact.company, person: contact.person, ...f, tone, sender });
      setSubject(d.subject); setBody(d.body); setSrc(d.source === "ai" ? "AI 초안" : "기본 템플릿 초안 (AI 미연결)");
    } catch (e: any) { note(e.message); }
    setBusy("");
  }
  async function send() {
    if (!contact) return;
    if (!confirm(`${contact.email} 로 메일을 발송할까요?`)) return;
    setBusy("send"); setMsg(null);
    try {
      await api("/api/send", "POST", { to: contact.email, subject, body, kind, contact_id: contact.id });
      note("발송했어요", true); setSubject(""); setBody(""); setSrc(""); await load();
    } catch (e: any) { note(e.message); await load(); }
    setBusy("");
  }

  const K = KINDS[kind];
  return (
    <>
      <header>
        <div><b>플로우보드 메일 자동화</b><small>업체 간 비즈니스 메일</small></div>
        <button className="sub" onClick={async () => { await api("/api/logout", "POST"); location.href = "/login"; }}>로그아웃</button>
      </header>
      <main>
        <div className="banner">테스트 모드: 발신 도메인이 아직 연결되지 않아 Resend 계정 본인 이메일로만 발송돼요. 도메인을 연결하면 실제 업체로 보낼 수 있어요.</div>

        <section className="card">
          <h2>1. 받는 업체</h2>
          <select value={sel} onChange={(e) => setSel(e.target.value)}>
            <option value="">업체 선택…</option>
            {contacts.map((c) => <option key={c.id} value={c.id}>{c.company} {c.person && `· ${c.person}`} ({c.email})</option>)}
          </select>
          {contact?.memo && <div className="msg">메모: {contact.memo}</div>}
          {contact && <div style={{ marginTop: 8 }}><button className="sub" onClick={delContact}>선택 업체 삭제</button></div>}
          <label>새 업체 추가</label>
          <div className="row">
            <input placeholder="업체명 *" value={nc.company} onChange={(e) => setNc({ ...nc, company: e.target.value })} style={{ flex: 1 }} />
            <input placeholder="담당자" value={nc.person} onChange={(e) => setNc({ ...nc, person: e.target.value })} style={{ flex: 1 }} />
          </div>
          <input placeholder="이메일 *" value={nc.email} onChange={(e) => setNc({ ...nc, email: e.target.value })} style={{ marginTop: 6 }} />
          <input placeholder="메모 (선택)" value={nc.memo} onChange={(e) => setNc({ ...nc, memo: e.target.value })} style={{ marginTop: 6 }} />
          <div style={{ marginTop: 8 }}><button onClick={addContact} disabled={!nc.company || !nc.email}>업체 저장</button></div>
        </section>

        <section className="card">
          <h2>2. 메일 내용 입력</h2>
          <div className="tabs">
            {(Object.keys(KINDS) as Kind[]).map((k) => <button key={k} className={`tab ${k === kind ? "on" : ""}`} onClick={() => setKind(k)}>{KINDS[k].label}</button>)}
          </div>
          <div className="msg" style={{ marginTop: 0 }}>{K.hint}</div>
          {K.fields.map((fl) => (
            <div key={fl.key}>
              <label>{fl.label}</label>
              <textarea value={f[fl.key] || ""} placeholder={fl.placeholder} onChange={(e) => setF({ ...f, [fl.key]: e.target.value })} />
            </div>
          ))}
          <div className="row">
            <div style={{ flex: 1 }}><label>톤</label><select value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map((t) => <option key={t}>{t}</option>)}</select></div>
            <div style={{ flex: 1 }}><label>보내는 사람 (서명)</label><input value={sender} onChange={(e) => setSender(e.target.value)} placeholder="예: 마케팅팀 홍길동" /></div>
          </div>
          <div style={{ marginTop: 12 }}><button onClick={draft} disabled={busy === "draft"}>{busy === "draft" ? "작성 중…" : "초안 만들기"}</button></div>
        </section>

        <section className="card full">
          <h2>3. 검토 후 발송 {src && <span className="tag">{src}</span>}</h2>
          <label>제목</label>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="초안을 만들면 여기에 나와요" />
          <label>본문 (직접 수정할 수 있어요)</label>
          <textarea style={{ minHeight: 220 }} value={body} onChange={(e) => setBody(e.target.value)} />
          <div className="row" style={{ marginTop: 12 }}>
            <button className="ok" onClick={send} disabled={!contact || !subject || !body || busy === "send"}>{busy === "send" ? "발송 중…" : `발송${contact ? ` → ${contact.email}` : ""}`}</button>
            <button className="sub" onClick={draft} disabled={!contact || busy === "draft"}>다시 작성</button>
          </div>
          {msg && <div className={`msg ${msg.ok ? "good" : "err"}`}>{msg.t}</div>}
        </section>

        <section className="card full">
          <h2>발송 이력</h2>
          {logs.length === 0 && <div className="msg">아직 이력이 없어요</div>}
          {logs.map((l) => (
            <div className="item" key={l.id}>
              <span><span className={`tag ${l.status}`}>{l.status === "sent" ? "발송됨" : l.status === "failed" ? "실패" : "대기"}</span> {KINDS[l.kind as Kind]?.label} · {l.subject} → {l.to_email}{l.error && <span className="err"> ({l.error})</span>}</span>
              <span style={{ color: "var(--mut)" }}>{new Date(l.created_at).toLocaleString("ko-KR")}</span>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
