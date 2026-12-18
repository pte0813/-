// 발행: 예약(승인 시 자동), 시간 변경, 발행 완료 표시, 보류 해제, 취소, 자동 발행(크론)
const { isAuthed, db, db2, log, send, body, safeEq } = require('./_lib');
const { LABEL, pickSlot, resize, finalCheck, autoCapable, publishThreads } = require('./_publish');

async function scheduleDraft(draftId, rules, opts = {}) {
  const d = await db('draft_get', { id: draftId });
  if (!d) throw new Error('초안을 찾지 못했어요.');
  const taken = await db2('schedule_list');
  const others = taken.filter((s) => s.draft_id !== d.id);
  const at = opts.at || pickSlot(d.channel, others);
  const r0 = resize(d);
  const title = opts.title != null ? String(opts.title).slice(0, 300) : r0.title;
  const text = opts.text != null ? String(opts.text).slice(0, 30000) : r0.text;
  const checks = finalCheck(d.channel, title, text, rules);
  const held = checks.some((c) => c.level === 'bad');
  const row = await db2('schedule_upsert', { draft_id: d.id, channel: d.channel, scheduled_at: at, title, final_text: text, checks, status: held ? 'held' : 'scheduled', mode: autoCapable(d.channel) ? 'auto' : 'manual' });
  const when = new Date(at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });
  await log('일정', 'ok', `${LABEL[d.channel]} ${when} 발행 예약`, d.topic_id);
  await log('리사이저', 'ok', `${LABEL[d.channel]} 규격으로 변환 (${text.length}자)`, d.topic_id);
  await log('발행검수', held ? 'warn' : 'ok', held ? `발행 보류: ${checks.filter((c) => c.level === 'bad').map((c) => c.msg).join(' / ')}` : `${LABEL[d.channel]} 최종 검수 통과`, d.topic_id);
  return row;
}

async function runDue() {
  const due = await db2('schedule_due');
  let ok = 0, fail = 0;
  for (const s of due) {
    try {
      if (s.channel !== 'threads') continue;
      const id = await publishThreads(s.final_text);
      await db2('schedule_update', { id: s.id, status: 'published', post_url: `threads:${id}` });
      await log('발행', 'ok', `스레드 자동 발행 완료`, null); ok++;
    } catch (e) {
      await db2('schedule_update', { id: s.id, status: 'failed', error: e.message.slice(0, 500) });
      await log('발행', 'error', `스레드 자동 발행 실패: ${e.message}`.slice(0, 300), null); fail++;
    }
  }
  return { ok, fail, checked: due.length };
}

module.exports = async (req, res) => {
  try {
    // 크론: Authorization: Bearer CRON_SECRET
    if (req.method === 'GET') {
      const auth = String(req.headers.authorization || '');
      if (!process.env.CRON_SECRET || !safeEq(auth, `Bearer ${process.env.CRON_SECRET}`)) return send(res, 401, { error: 'unauthorized' });
      return send(res, 200, await runDue());
    }
    if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const b = await body(req);
    const rules = (await db('state')).rules || {};

    if (b.action === 'schedule') return send(res, 200, { item: await scheduleDraft(b.draft_id, rules) });
    if (b.action === 'run_due') return send(res, 200, await runDue());
    if (b.action === 'card_log') { // 이미지 디자이너 에이전트 기록
      await log('디자이너', 'ok', `인스타 카드뉴스 ${Math.max(1, Math.min(20, parseInt(b.count, 10) || 1))}장을 만들었어요`);
      return send(res, 200, { ok: true });
    }

    const s = await db2('schedule_get', { id: b.id });
    if (!s) return send(res, 404, { error: '예약을 찾지 못했어요.' });
    const label = LABEL[s.channel];

    if (b.action === 'reschedule') {
      const t = new Date(b.at);
      if (isNaN(t)) return send(res, 400, { error: '시간 형식이 맞지 않아요.' });
      const r = await db2('schedule_update', { id: s.id, scheduled_at: t.toISOString() });
      await log('일정', 'info', `${label} 발행 시간을 바꿨어요`, null);
      return send(res, 200, { item: r });
    }
    if (b.action === 'recheck') { // 초안을 고친 뒤 다시 변환·검수
      const keep = b.text != null ? { title: b.title ?? s.title, text: b.text } : { title: s.title, text: s.final_text };
      return send(res, 200, { item: await scheduleDraft(s.draft_id, rules, { at: s.scheduled_at, ...keep }) });
    }
    if (b.action === 'published') {
      const url = String(b.url || '').trim();
      if (url && !/^https?:\/\//i.test(url)) return send(res, 400, { error: '링크는 http로 시작해야 해요.' });
      const r = await db2('schedule_update', { id: s.id, status: 'published', post_url: url || null, error: null });
      await log('발행', 'ok', `${label} 발행 완료${url ? '' : ' (직접 게시)'}`, null);
      return send(res, 200, { item: r });
    }
    if (b.action === 'cancel') {
      const r = await db2('schedule_update', { id: s.id, status: 'canceled' });
      await log('일정', 'warn', `${label} 예약을 취소했어요`, null);
      return send(res, 200, { item: r });
    }
    return send(res, 400, { error: '알 수 없는 동작이에요.' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};

module.exports.scheduleDraft = scheduleDraft;
