// 클로드코드 팀: 아침 브리핑 담당 · 연결 점검(고객관리·캘린더·SNS) · 작업 정리 담당
const crypto = require('crypto');
const { db, db2, rpcCall, aiAvailable } = require('./_lib');
const R = require('./_report');
const M = require('./_mail');

const LABEL = { instagram: '인스타그램', threads: '스레드', blog: '네이버 블로그', newsletter: '뉴스레터' };
const KST = 9 * 3600e3;
const kDate = (t) => new Date(new Date(t).getTime() + KST).toISOString().slice(0, 10);
const kTime = (t) => new Date(new Date(t).getTime() + KST).toISOString().slice(11, 16);

function icsKey() { return crypto.createHmac('sha256', process.env.FB_DB_TOKEN || 'x').update('ics-feed').digest('hex').slice(0, 24); }

// 아침 브리핑 담당: 모든 팀의 상태를 한 장으로
async function buildBrief(now = Date.now()) {
  const [st, sched, inbox, rep, mail, ideas] = await Promise.all([
    db('state'), db2('schedule_list'), rpcCall('fb_cs', 'summary'), rpcCall('fb_report', 'report_data'), rpcCall('fb_mail', 'mail_state'),
    rpcCall('fb_more', 'ideas_list').catch(() => ({ ideas: [] })),
  ]);
  const a = R.analyze(rep, now);
  const today = kDate(now);
  const pending = st.drafts.filter((d) => d.status === 'pending' || d.status === 'revising');
  const todayPub = sched.filter((s) => s.status === 'scheduled' && kDate(s.scheduled_at) === today).sort((x, y) => new Date(x.scheduled_at) - new Date(y.scheduled_at));
  const due = sched.filter((s) => s.status === 'scheduled' && new Date(s.scheduled_at) <= now);
  const held = sched.filter((s) => s.status === 'held');
  const failedTopics = st.topics.filter((t) => t.status === 'failed');
  const yday = st.events.filter((e) => now - new Date(e.created_at) < 24 * 3600e3);
  const subs = (mail.contacts || []).filter((c) => c.status === 'subscribed' && c.consent).length;
  const draftCampaigns = (mail.campaigns || []).filter((c) => c.status === 'draft').length;

  const stops = [];
  if (pending.length) stops.push({ key: 'approve', text: `승인을 기다리는 초안 ${pending.length}개` });
  if (held.length) stops.push({ key: 'held', text: `발행 검수에서 보류된 글 ${held.length}개` });
  if (inbox.overdue) stops.push({ key: 'overdue', text: `24시간 넘게 답하지 못한 문의 ${inbox.overdue}건` });
  if (inbox.escalated) stops.push({ key: 'cs', text: `사람이 직접 봐야 하는 상담 ${inbox.escalated}건` });
  if (a.quiet.length) stops.push({ key: 'quiet', text: `${a.quiet.map((c) => LABEL[c]).join('·')} 14일째 발행 없음` });
  if (failedTopics.length) stops.push({ key: 'failed', text: `초안 생성에 실패한 주제 ${failedTopics.length}개` });

  const todo = [];
  if (pending.length) todo.push({ href: '/', text: `초안 ${pending.length}개 승인하기` });
  todayPub.forEach((s) => todo.push({ href: '/', text: `${kTime(s.scheduled_at)} ${LABEL[s.channel]} 올리기 — ${(s.title || s.final_text.split('\n')[0]).slice(0, 30)}` }));
  if (due.length && !todayPub.length) todo.push({ href: '/', text: `지금 올릴 차례인 글 ${due.length}개 발행하기` });
  if (inbox.open) todo.push({ href: '/inbox', text: `댓글·문의 ${inbox.open}개 답하기` });
  if (a.pending.length) todo.push({ href: '/report', text: `발행 글 ${a.pending.length}개 성과 숫자 넣기` });
  if ((ideas.ideas || []).length) todo.push({ href: '/', text: `이번 주 주제 후보 ${ideas.ideas.length}개 중 골라 초안 만들기 — 1순위: ${ideas.ideas[0].title.slice(0, 26)}` });
  if (draftCampaigns) todo.push({ href: '/mail', text: `작성해 둔 뉴스레터 ${draftCampaigns}통 확인하기` });
  if (!todo.length) todo.push({ href: '/flow', text: '급한 일은 없어요. 새 주제를 하나 넣어 보세요.' });

  const highlights = [
    `어제부터 에이전트가 한 일 ${yday.length}건`,
    a.top[0] ? `반응 1위: 「${a.top[0].title.split('|')[0].trim().slice(0, 28)}」 참여율 ${R.pct(a.top[0].eng)}` : null,
    a.kpi.views30 ? `최근 30일 조회 ${a.kpi.views30.toLocaleString('ko-KR')} · 평균 참여율 ${R.pct(a.kpi.eng30)}` : null,
    inbox.replied24 ? `댓글·문의 ${inbox.replied24}개에 답했어요` : null,
    `뉴스레터 구독자 ${subs}명`,
  ].filter(Boolean);

  return {
    date: today, generated_at: new Date(now).toISOString(), brand: (st.rules && st.rules.brand_name) || '플로우보드',
    counts: { pending: pending.length, todayPub: todayPub.length, due: due.length, held: held.length, inboxOpen: inbox.open, overdue: inbox.overdue, escalated: inbox.escalated, subs },
    todo, stops, highlights, recs: a.recs.filter((r) => r.kind !== 'todo' && !r.quiet).slice(0, 3).map((r) => r.text),
    today: todayPub.map((s) => ({ time: kTime(s.scheduled_at), channel: LABEL[s.channel], title: (s.title || s.final_text.split('\n')[0]).slice(0, 60) })),
  };
}

function briefHtml(b, base) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const li = (arr, color) => arr.map((t) => `<li style="margin:0 0 6px;color:${color || '#1E293B'}">${esc(t)}</li>`).join('');
  const tile = (n, l, hot) => `<td style="padding:10px;text-align:center;background:${hot ? '#FFF7ED' : '#F8FAFC'};border-radius:10px"><div style="font-size:22px;font-weight:800;color:${hot ? '#C2410C' : '#0F172A'}">${n}</div><div style="font-size:12px;color:#64748B">${l}</div></td>`;
  const c = b.counts;
  return `<!doctype html><html lang="ko"><body style="margin:0;background:#EEF2F7;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif">
<div style="max-width:600px;margin:0 auto;padding:20px 12px">
<div style="background:#0F172A;color:#fff;border-radius:16px 16px 0 0;padding:20px 24px"><div style="font-size:13px;color:#FDBA74;font-weight:700">☀ 아침 브리핑 · ${esc(b.date)}</div><div style="font-size:20px;font-weight:800;margin-top:4px">${esc(b.brand)} 오늘 할 일</div></div>
<div style="background:#fff;border-radius:0 0 16px 16px;padding:20px 24px">
<table role="presentation" width="100%" cellspacing="6" style="margin:-6px -6px 10px"><tr>${tile(c.pending, '승인 대기', c.pending)}${tile(c.todayPub, '오늘 발행', false)}${tile(c.inboxOpen, '답할 문의', c.overdue)}${tile(c.escalated, '상담 대기', c.escalated)}</tr></table>
<h3 style="font-size:15px;margin:16px 0 8px">오늘 할 일</h3><ol style="padding-left:20px;margin:0;font-size:14px;line-height:1.6">${li(b.todo.map((t) => t.text))}</ol>
${b.stops.length ? `<h3 style="font-size:15px;margin:18px 0 8px;color:#B91C1C">멈춰서 확인할 것</h3><ul style="padding-left:20px;margin:0;font-size:14px;line-height:1.6">${li(b.stops.map((s) => s.text), '#B91C1C')}</ul>` : ''}
<h3 style="font-size:15px;margin:18px 0 8px">어제의 흐름</h3><ul style="padding-left:20px;margin:0;font-size:14px;line-height:1.6">${li(b.highlights)}</ul>
${b.recs.length ? `<h3 style="font-size:15px;margin:18px 0 8px">전략 분석가의 제안</h3><ul style="padding-left:20px;margin:0;font-size:14px;line-height:1.6">${li(b.recs)}</ul>` : ''}
<a href="${base}/flow" style="display:inline-block;margin-top:20px;background:#F97316;color:#fff;text-decoration:none;font-weight:800;padding:11px 18px;border-radius:10px">업무 흐름 열기</a>
</div><p style="font-size:12px;color:#94A3B8;text-align:center">매일 아침 9시 전에 자동으로 보내요. 운영 화면에서 끌 수 있어요.</p></div></body></html>`;
}

// SNS·서비스 연결 점검
async function connections(check) {
  const out = [
    { key: 'supabase', name: '데이터 저장 (Supabase)', ok: !!(process.env.SUPABASE_URL && process.env.FB_DB_TOKEN), how: '' },
    { key: 'ai', name: 'AI 작성 (Claude)', ok: aiAvailable(), how: 'Vercel 환경변수에 AI_GATEWAY_API_KEY를 넣으면 초안·답변·뉴스레터를 AI가 써요.' },
    { key: 'mail', name: `메일 발송 (Resend · ${M.MODE() === 'live' ? '실제 발송' : '테스트 모드'})`, ok: !!process.env.RESEND_API_KEY, warn: M.MODE() !== 'live', how: '발신 도메인을 Resend에 인증하고 MAIL_FROM, MAIL_MODE=live로 바꾸면 고객에게 보낼 수 있어요.' },
    { key: 'threads', name: '스레드 자동 발행', ok: !!(process.env.THREADS_ACCESS_TOKEN && process.env.THREADS_USER_ID), how: 'Meta 개발자 앱에서 Threads API 토큰을 받아 THREADS_ACCESS_TOKEN, THREADS_USER_ID를 넣어요.' },
    { key: 'instagram', name: '인스타그램', ok: false, manual: true, how: '사진이 필요해서 발행 키트로 직접 올려요. 자동 발행은 비즈니스 계정과 Graph API 연결이 필요해요.' },
    { key: 'naver', name: '네이버 블로그', ok: false, manual: true, how: '글쓰기 API가 없어 발행 키트로 직접 올려요.' },
    { key: 'calendar', name: '캘린더 구독 (발행 일정)', ok: true, how: '' },
    { key: 'cron', name: '매일 자동 실행 (아침 브리핑·자동 발행)', ok: !!process.env.CRON_SECRET, how: '' },
  ];
  if (check && process.env.THREADS_ACCESS_TOKEN) {
    try {
      const r = await fetch(`https://graph.threads.net/v1.0/me?fields=id,username&access_token=${encodeURIComponent(process.env.THREADS_ACCESS_TOKEN)}`);
      const j = await r.json().catch(() => ({}));
      const t = out.find((x) => x.key === 'threads'); t.ok = r.ok && !!j.id; t.detail = r.ok ? `@${j.username || j.id} 연결됨` : '토큰이 만료됐거나 잘못됐어요';
    } catch (_) { /* 점검 실패는 표시만 */ }
  }
  return out;
}

module.exports = { buildBrief, briefHtml, connections, icsKey, kDate };
