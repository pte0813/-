// 운영 허브 API: 아침 브리핑(보기·메일·크론), 연결 점검, 고객관리, 작업 일지, 캘린더 링크
const { isAuthed, rpcCall, log, send, body, safeEq, siteUrl } = require('./_lib');
const B = require('./_brief');
const M = require('./_mail');
const PUSH = require('./_push');

const ops = (op, p) => rpcCall('fb_ops', op, p);
async function purge() { // 개인정보 보유 기간이 지난 문의 정리 (fb_purge 함수가 있을 때만)
  const r = await fetch(`${process.env.SUPABASE_URL}/rest/v1/rpc/fb_purge`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: process.env.SUPABASE_KEY, authorization: `Bearer ${process.env.SUPABASE_KEY}` }, body: JSON.stringify({ p_token: process.env.FB_DB_TOKEN }) });
  if (!r.ok) throw new Error('purge ' + r.status);
  return r.json();
}
const baseUrl = siteUrl;

async function sendBrief(req, brief) {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY가 없어요.');
  const to = process.env.MAIL_TEST_TO;
  if (!to) throw new Error('브리핑 받을 주소(MAIL_TEST_TO)가 없어요.');
  const html = B.briefHtml(brief, baseUrl(req));
  const text = [`아침 브리핑 ${brief.date}`, '', '오늘 할 일', ...brief.todo.map((t, i) => `${i + 1}. ${t.text}`), '', ...(brief.stops.length ? ['멈춰서 확인할 것', ...brief.stops.map((s) => `- ${s.text}`), ''] : []), ...brief.highlights.map((h) => `- ${h}`), '', `${baseUrl(req)}/flow`].join('\n');
  await M.resendBatch([{ from: M.FROM(), to: [to], subject: `☀ ${brief.brand} 아침 브리핑 · 할 일 ${brief.todo.length}개${brief.stops.length ? ` · 확인 ${brief.stops.length}건` : ''}`, html, text }]);
  await ops('cfg_set', { brief_last_sent: brief.date });
  await log('브리핑', 'ok', `아침 브리핑을 메일로 보냈어요 (할 일 ${brief.todo.length}개)`);
  return to;
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET' && String(req.headers.authorization || '').startsWith('Bearer ')) { // 매일 08:50 크론
      if (!process.env.CRON_SECRET || !safeEq(req.headers.authorization, `Bearer ${process.env.CRON_SECRET}`)) return send(res, 401, { error: 'unauthorized' });
      try { const p = await purge(); if (p && (p.inbox || p.spam)) await log('운영', 'info', `보유 기간이 지난 문의 ${p.inbox}건, 오래된 스팸 ${p.spam}건을 지웠어요`); } catch (_) { /* 정리 실패가 브리핑을 막지 않음 */ }
      try { // 트렌드 분석기: 일주일에 한 번 주제 후보 찾기
        const il = await rpcCall('fb_more', 'ideas_list');
        if (!il.last_run || (Date.now() - Date.parse(il.last_run + 'T00:00:00+09:00')) > 6 * 86400e3) await require('./report').runTrends();
      } catch (_) { /* 후보 찾기 실패가 브리핑을 막지 않음 */ }
      const cfg = await ops('cfg_get');
      const brief = await B.buildBrief();
      if (cfg.brief_email !== 'on') return send(res, 200, { skipped: 'off' });
      if (cfg.brief_last_sent === brief.date) return send(res, 200, { skipped: 'already' });
      const sent = await sendBrief(req, brief);
      await PUSH.notify({ title: '☀ 아침 브리핑', body: `오늘 할 일 ${brief.todo.length}개${brief.stops.length ? ` · 확인할 것 ${brief.stops.length}건` : ''}`, url: '/hub' });
      return send(res, 200, { sent });
    }
    if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams;
      if (q.get('pulse') === '1') return send(res, 200, await rpcCall('fb_more', 'push_last_get'));
      const [brief, cfg, conns, crm, work] = await Promise.all([B.buildBrief(), ops('cfg_get'), B.connections(q.get('check') === '1'), ops('crm'), ops('worklog', { days: 14 })]);
      const devices = PUSH.ready() ? (await rpcCall('fb_more', 'push_list')).length : 0;
      return send(res, 200, { push: { ready: PUSH.ready(), publicKey: process.env.VAPID_PUBLIC_KEY || '', devices }, brief, cfg, conns, crm, work, ics: `${baseUrl(req)}/api/calendar?k=${B.icsKey()}`, testTo: process.env.MAIL_TEST_TO || '', mode: M.MODE() });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const b = await body(req);
    if (b.action === 'brief_send') return send(res, 200, { to: await sendBrief(req, await B.buildBrief()) });
    if (b.action === 'push_subscribe') {
      if (!PUSH.ready()) return send(res, 503, { error: '푸시 키가 설정되지 않았어요.' });
      if (!PUSH.allowedEndpoint(b.endpoint)) return send(res, 400, { error: '지원하지 않는 알림 주소예요.' });
      await rpcCall('fb_more', 'push_add', { endpoint: b.endpoint, label: String(b.label || '').slice(0, 100) });
      await log('운영', 'ok', `알림 받을 기기를 등록했어요 (${String(b.label || '기기').slice(0, 30)})`);
      return send(res, 200, { ok: true });
    }
    if (b.action === 'push_unsubscribe') { await rpcCall('fb_more', 'push_del', { endpoint: String(b.endpoint || '') }); return send(res, 200, { ok: true }); }
    if (b.action === 'push_test') return send(res, 200, await PUSH.notify({ title: '플로우보드 알림 테스트', body: '알림이 잘 도착했어요. 승인할 초안·새 문의·아침 브리핑을 이렇게 알려 드려요.', url: '/hub' }));
    if (b.action === 'brief_toggle') { await ops('cfg_set', { brief_email: b.on ? 'on' : 'off' }); return send(res, 200, { ok: true }); }
    if (b.action === 'asker_to_contact') {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(b.email || ''))) return send(res, 400, { error: '이메일 주소가 아닌 연락처는 명부에 넣을 수 없어요.' });
      const c = await ops('asker_to_contact', { email: b.email, name: b.name });
      await log('고객관리', 'ok', '문의 고객을 고객 명부에 등록했어요 (뉴스레터 동의 전)');
      return send(res, 200, { contact: c });
    }
    if (b.action === 'tidy') { // 작업 정리 담당: 오늘의 작업 요약을 남김
      const w = await ops('worklog', { days: 1 });
      const by = {}; w.by_day.forEach((x) => { by[x.agent] = (by[x.agent] || 0) + x.n; });
      const top = Object.entries(by).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, n]) => `${k} ${n}`).join(' · ');
      await log('운영', 'ok', `오늘 작업 정리: 총 ${w.recent.length}건${top ? ` (${top})` : ''}`);
      return send(res, 200, { total: w.recent.length });
    }
    return send(res, 400, { error: '알 수 없는 동작이에요.' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
