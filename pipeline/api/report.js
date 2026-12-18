// 성과 분석 API: 데이터 + 분석(GET), 성과 입력·분석 실행·후속 주제 보내기(POST)
const { isAuthed, db, log, send, body } = require('./_lib');
const R = require('./_report');
const TR = require('./_trends');
const { rpcCall } = require('./_lib');

// 트렌드 분석기 + 고객 리서처 + 성과 기반 → 이번 주 주제 후보 (운영 크론에서도 호출)
async function runTrends() {
  const [st, ib, rep] = await Promise.all([db('state'), rpcCall('fb_cs', 'inbox_state'), rpc('report_data')]);
  const ideas = [...TR.seasonIdeas(), ...TR.customerIdeas(ib.items || [])];
  const a = R.analyze(rep);
  const fu = await R.followUps(a.top, st.rules || {});
  if (fu[0]) ideas.push({ source: 'performance', title: fu[0].title, why: `반응 좋았던 글을 이어 가요 — ${fu[0].why}`, score: 85 });
  let trendErr = null;
  try {
    const kws = st.topics.flatMap((t) => (t.plan && t.plan.keywords) || []).filter(Boolean);
    ideas.push(...await TR.searchTrendIdeas(kws));
  } catch (e) { trendErr = e.message; }
  const r = await rpcCall('fb_more', 'ideas_add', { ideas });
  const seas = ideas.filter((i) => i.source === 'season').length, cust = ideas.filter((i) => i.source === 'customer').length;
  await log('트렌드', 'ok', `다가오는 시즌에서 주제 후보 ${seas}개를 찾았어요${process.env.NAVER_CLIENT_ID ? '' : ' (검색 추세는 데이터랩 키 연결 후)'}`);
  await log('고객리서치', cust ? 'ok' : 'info', cust ? `고객 문의에서 주제 후보 ${cust}개를 찾았어요` : '최근 문의가 적어 고객 질문 후보는 없어요');
  return { added: r.added, total: ideas.length, trendErr };
}

async function rpc(op, payload = {}) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_KEY, t = process.env.FB_DB_TOKEN;
  const r = await fetch(`${url}/rest/v1/rpc/fb_report`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${key}` }, body: JSON.stringify({ p_token: t, p_op: op, p_payload: payload }) });
  const text = await r.text();
  if (!r.ok) throw new Error(`DB 오류(${r.status}): ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}
const n = (v) => Math.max(0, Math.min(2e9, parseInt(String(v ?? '0').replace(/[^\d]/g, ''), 10) || 0));

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams;
      if (q.get('ideas') === '1') return send(res, 200, await rpcCall('fb_more', 'ideas_list'));
      const demo = q.get('demo') === '1', lite = q.get('lite') === '1';
      const data = demo ? R.sample() : await rpc('report_data');
      const a = R.analyze(data);
      const rules = demo ? {} : ((await db('state')).rules || {});
      const ideas = lite ? [] : await R.followUps(a.top, rules);
      return send(res, 200, { demo, posts: data.posts, campaigns: data.campaigns, ...a, ideas });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const b = await body(req);
    if (b.action === 'metrics_save') {
      const m = await rpc('metrics_upsert', { schedule_id: b.id, views: n(b.views), likes: n(b.likes), comments: n(b.comments), saves: n(b.saves), shares: n(b.shares), clicks: n(b.clicks), leads: n(b.leads), revenue: n(b.revenue), note: String(b.note || '') });
      await log('데이터정리', 'ok', `${R.LABEL[b.channel] || '발행 글'} 성과를 정리했어요 (조회 ${m.views.toLocaleString('ko-KR')})`);
      return send(res, 200, { metrics: m });
    }
    if (b.action === 'analyze') {
      const a = R.analyze(await rpc('report_data'));
      await log('콘텐츠분석', 'ok', a.byChannel.length ? `채널 ${a.byChannel.length}곳 · 글 ${a.kpi.measured}개 분석, 평균 참여율 ${R.pct(a.kpi.eng30)}` : '분석할 성과 데이터가 아직 없어요');
      if (a.money.length) await log('매출분석', 'ok', `글당 매출 1위: ${a.money[0].label}`);
      await log('전략', a.quiet.length ? 'warn' : 'ok', a.recs[0] ? a.recs[0].text.slice(0, 120) : '제안할 내용이 없어요');
      return send(res, 200, { ok: true, recs: a.recs.length });
    }
    if (b.action === 'trends_run') return send(res, 200, await runTrends());
    if (b.action === 'idea_dismiss') return send(res, 200, { idea: await rpcCall('fb_more', 'idea_update', { id: b.id, status: 'dismissed' }) });
    if (b.action === 'idea_done') {
      const r = await rpcCall('fb_more', 'idea_update', { id: b.id, status: 'sent', topic_id: b.topic_id || '' });
      await log('기획', 'info', `주제 후보로 초안을 만들었어요: ${r ? r.title : ''}`.slice(0, 200));
      return send(res, 200, { idea: r });
    }
    if (b.action === 'to_topic') {
      const title = String(b.title || '').trim().slice(0, 300);
      if (!title) return send(res, 400, { error: '주제가 비어 있어요.' });
      const t = await db('topic_add', { title, notes: String(b.why || '').slice(0, 500), audience: '', channels: ['instagram', 'threads', 'blog'] });
      await log('기획반영', 'ok', `성과 기반 후속 주제를 기획으로 보냈어요: ${title}`, t.id);
      return send(res, 200, { topic: t });
    }
    return send(res, 400, { error: '알 수 없는 동작이에요.' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};

module.exports.runTrends = runTrends;
