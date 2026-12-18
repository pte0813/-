// 발행 팀 에이전트: 일정 매니저 → 채널 리사이저 → 발행 검수자 → SNS 발행 매니저
const KST = 9 * 3600 * 1000;

// 채널별 추천 발행 시각(한국 시간). 요일 0=일 ... 6=토
const SLOTS = {
  instagram: (dow) => (dow === 0 || dow === 6 ? ['11:00'] : ['19:00']),
  threads: () => ['12:30', '21:00'],
  blog: (dow) => (dow === 0 || dow === 6 ? ['10:00'] : ['09:00']),
  newsletter: (dow) => (dow === 2 || dow === 4 ? ['10:00'] : []),
};
const LIMITS = { instagram: { max: 2200, tags: 30 }, threads: { max: 500, tags: 1 }, blog: { max: 30000, tags: 30 }, newsletter: { max: 20000, tags: 0 } };
const LABEL = { instagram: '인스타그램', threads: '스레드', blog: '네이버 블로그', newsletter: '뉴스레터' };

// 일정 매니저: 지금부터 30분 뒤 이후의 첫 빈 슬롯 (같은 채널 같은 시각은 하나만)
function pickSlot(channel, taken, from = Date.now()) {
  const busy = new Set(taken.filter((s) => s.channel === channel && s.status !== 'canceled').map((s) => new Date(s.scheduled_at).getTime()));
  const start = from + 30 * 60 * 1000;
  const k0 = new Date(start + KST); // KST 벽시계
  for (let d = 0; d < 45; d++) {
    const day = new Date(Date.UTC(k0.getUTCFullYear(), k0.getUTCMonth(), k0.getUTCDate() + d));
    for (const hm of SLOTS[channel](day.getUTCDay())) {
      const [h, m] = hm.split(':').map(Number);
      const t = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, m) - KST;
      if (t >= start && !busy.has(t)) return new Date(t).toISOString();
    }
  }
  return new Date(start).toISOString();
}

// 채널 리사이저: 채널 규격에 맞는 최종 게시 글로 변환
function resize(d) {
  const tags = (d.hashtags || []).map((h) => '#' + String(h).replace(/^#/, '').replace(/\s+/g, ''));
  const lim = LIMITS[d.channel];
  let title = d.title || '', text;
  if (d.channel === 'instagram') {
    const tg = tags.slice(0, lim.tags).join(' ');
    text = `${d.body.trim()}${tg ? '\n.\n.\n' + tg : ''}`;
  } else if (d.channel === 'threads') {
    text = `${d.body.trim()}${tags[0] ? ' ' + tags[0] : ''}`;
  } else if (d.channel === 'blog') {
    text = d.body.trim().replace(/^##\s*(.+)$/gm, '■ $1') + (tags.length ? '\n\n' + tags.join(' ') : '');
  } else {
    text = d.body.trim();
  }
  return { title, text };
}

// 발행 검수자: 올리면 안 되는 상태면 보류(held)
function finalCheck(channel, title, text, rules) {
  const out = [];
  const lim = LIMITS[channel];
  if (text.length > lim.max) out.push({ level: 'bad', msg: `${LABEL[channel]} 최대 ${lim.max}자를 넘어요 (${text.length}자)` });
  if (text.includes('[확인 필요]')) out.push({ level: 'bad', msg: '[확인 필요] 표시가 남아 있어요' });
  const forb = String(rules.forbidden || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean).filter((w) => `${title}\n${text}`.includes(w));
  if (forb.length) out.push({ level: 'bad', msg: `금지 표현: ${forb.join(', ')}` });
  if ((channel === 'blog' || channel === 'newsletter') && !title.trim()) out.push({ level: 'bad', msg: '제목이 비어 있어요' });
  if (channel === 'instagram') out.push({ level: 'warn', msg: '인스타그램은 이미지가 필요해요 — 올릴 때 사진을 함께 선택하세요' });
  if (!out.some((c) => c.level === 'bad')) out.unshift({ level: 'ok', msg: '최종 검수 통과' });
  return out;
}

// SNS 발행 매니저: 스레드는 토큰이 있으면 자동 발행, 나머지는 '발행 키트'(복사 + 앱 열기)로 사람이 올림
function autoCapable(channel) {
  return channel === 'threads' && !!(process.env.THREADS_ACCESS_TOKEN && process.env.THREADS_USER_ID);
}
async function publishThreads(text) {
  const base = 'https://graph.threads.net/v1.0';
  const uid = process.env.THREADS_USER_ID, tk = process.env.THREADS_ACCESS_TOKEN;
  const c = await fetch(`${base}/${uid}/threads`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ media_type: 'TEXT', text, access_token: tk }) });
  const cj = await c.json().catch(() => ({}));
  if (!c.ok || !cj.id) throw new Error('스레드 컨테이너 생성 실패: ' + JSON.stringify(cj.error || cj).slice(0, 200));
  const p = await fetch(`${base}/${uid}/threads_publish`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ creation_id: cj.id, access_token: tk }) });
  const pj = await p.json().catch(() => ({}));
  if (!p.ok || !pj.id) throw new Error('스레드 발행 실패: ' + JSON.stringify(pj.error || pj).slice(0, 200));
  return pj.id;
}

module.exports = { LABEL, pickSlot, resize, finalCheck, autoCapable, publishThreads };
