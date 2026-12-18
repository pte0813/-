// 시장조사 팀: 트렌드 분석기(시즌·검색 추세) · 고객 리서처(문의에서 질문 찾기) → 이번 주 주제 후보
const KST = 9 * 3600e3;

// 음력 명절은 연도별 날짜표 (양력 기준)
const LUNAR = {
  2026: { seollal: '2026-02-17', chuseok: '2026-09-25' },
  2027: { seollal: '2027-02-06', chuseok: '2027-09-15' },
  2028: { seollal: '2028-01-26', chuseok: '2028-10-03' },
};
function nthWeekday(y, m, dow, n) { // m: 1~12, dow: 0=일, n번째
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return `${y}-${String(m).padStart(2, '0')}-${String(1 + ((dow - first + 7) % 7) + (n - 1) * 7).padStart(2, '0')}`;
}
function seasonEvents(y) {
  const d = (m, day) => `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const L = LUNAR[y] || {};
  return [
    { date: d(1, 1), name: '새해', ideas: ['새해 첫 주문 고객을 위한 작은 선물 기획', '올해 우리 가게가 달라지는 3가지'] },
    L.seollal && { date: L.seollal, name: '설 연휴', ideas: ['설 연휴 영업 안내와 선물 세트 미리 보기', '명절 선물로 고르기 좋은 메뉴 정리'] },
    { date: d(2, 14), name: '발렌타인데이', ideas: ['발렌타인데이 한정 메뉴·패키지 소개', '선물 고민 끝! 발렌타인 추천 조합'] },
    { date: d(2, 20), name: '졸업·입학 시즌', ideas: ['졸업·입학 축하 선물 추천', '새 학기 시작하는 고객을 위한 응원 이벤트'] },
    { date: d(3, 14), name: '화이트데이', ideas: ['화이트데이 선물 패키지 미리 주문 안내', '화이트데이에 가장 많이 찾는 메뉴 TOP 3'] },
    { date: d(4, 5), name: '벚꽃 시즌', ideas: ['벚꽃 시즌 한정 메뉴 출시', '꽃놀이 가기 전 들르기 좋은 이유'] },
    { date: d(5, 5), name: '어린이날', ideas: ['어린이날 가족 고객을 위한 혜택', '아이와 함께 오기 좋은 공간 소개'] },
    { date: d(5, 8), name: '어버이날', ideas: ['어버이날 감사 선물 세트 안내', '부모님께 드리기 좋은 메뉴 추천'] },
    { date: d(5, 15), name: '스승의 날', ideas: ['스승의 날 단체 주문 안내', '감사 인사와 함께 전하기 좋은 선물'] },
    { date: d(7, 10), name: '장마철', ideas: ['비 오는 날 할인·배달 안내', '장마철에 더 생각나는 메뉴'] },
    { date: d(7, 25), name: '여름 휴가철', ideas: ['휴가 기간 영업 안내', '여름에 시원하게 즐기는 시즌 메뉴'] },
    L.chuseok && { date: L.chuseok, name: '추석 연휴', ideas: ['추석 연휴 영업 안내와 선물 세트 예약', '명절 귀성길에 챙기기 좋은 메뉴'] },
    { date: d(10, 31), name: '할로윈', ideas: ['할로윈 한정 메뉴·인테리어 공개', '할로윈 인증샷 이벤트'] },
    { date: d(11, 11), name: '빼빼로데이', ideas: ['빼빼로데이 기념 한정 이벤트', '11월 11일, 소중한 사람에게 전할 선물'] },
    { date: nthWeekday(y, 11, 4, 3), name: '수능', ideas: ['수험생 응원 이벤트', '수능 끝난 날 친구와 오기 좋은 곳'] },
    { date: nthWeekday(y, 11, 5, 4), name: '블랙프라이데이', ideas: ['블랙프라이데이 연중 최대 할인 안내', '이번 할인 때 꼭 챙길 상품 3가지'] },
    { date: d(11, 20), name: '김장철', ideas: ['김장하는 날 함께 먹기 좋은 메뉴', '김장철 단체 주문 안내'] },
    { date: d(12, 25), name: '크리스마스', ideas: ['크리스마스 한정 메뉴와 예약 안내', '크리스마스 선물 추천 리스트'] },
    { date: d(12, 31), name: '연말', ideas: ['올해 고마웠던 고객께 드리는 감사 이벤트', '연말 모임 예약 안내'] },
  ].filter(Boolean);
}

// 트렌드 분석기 ① 시즌: 앞으로 7~35일 안의 날을 미리 준비 (2~3주 전이 가장 좋음)
function seasonIdeas(now = Date.now()) {
  const today = new Date(now + KST); const y = today.getUTCFullYear();
  const list = [...seasonEvents(y), ...seasonEvents(y + 1)];
  const out = [];
  list.forEach((e) => {
    const days = Math.round((Date.parse(e.date + 'T00:00:00+09:00') - now) / 86400e3);
    if (days < 5 || days > 35) return;
    const score = Math.round(90 - Math.abs(days - 18) * 2); // 18일 전이 가장 높음
    e.ideas.forEach((t, k) => out.push({ source: 'season', title: t, why: `${e.name}까지 ${days}일 — 지금 올리면 미리 알릴 수 있어요`, score: score - k * 3 }));
  });
  return out;
}

// 고객 리서처: 최근 문의·댓글에서 자주 나온 질문을 콘텐츠로
const CAT_IDEA = {
  purchase: ['가격·주문 방법 한눈에 정리', '구매 문의'],
  booking: ['예약하는 방법과 자리 잡는 꿀팁', '예약 문의'],
  info: ['영업시간·위치·주차 안내 카드', '영업·위치 문의'],
  complaint: ['자주 생기는 불편과 이렇게 해결해요', '불편 사항'],
  partner: ['협업·제휴 제안은 이렇게 보내 주세요', '협업 제안'],
  question: ['고객이 가장 많이 묻는 질문 5가지', '기타 문의'],
};
const STOP = new Set(['가능한가요', '있나요', '있어요', '궁금해요', '그리고', '혹시', '정말', '너무', '이번', '오늘', '내일', '어떻게', '얼마', '언제', '어디', '감사합니다', '안녕하세요', '문의', '부탁드려요']);
function customerIdeas(items, now = Date.now()) {
  const recent = items.filter((i) => i.status !== 'spam' && now - new Date(i.received_at) < 30 * 86400e3);
  if (!recent.length) return [];
  const by = {}; recent.forEach((i) => { by[i.category] = (by[i.category] || 0) + 1; });
  const words = {}; recent.forEach((i) => String(i.body).replace(/[^\p{Script=Hangul}A-Za-z0-9\s]/gu, ' ').split(/\s+/).forEach((w) => {
    const k = w.replace(/(은|는|이|가|을|를|에|에서|도|로|으로|요|나요|까요)$/u, '');
    if (k.length >= 2 && !STOP.has(w) && !STOP.has(k)) words[k] = (words[k] || 0) + 1;
  }));
  const top = Object.entries(words).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => w);
  const out = Object.entries(by).filter(([c, n]) => CAT_IDEA[c] && n >= 2).sort((a, b) => b[1] - a[1]).map(([c, n]) => ({
    source: 'customer', title: CAT_IDEA[c][0], why: `최근 30일 ${CAT_IDEA[c][1]} ${n}건 — 미리 답해 두면 문의가 줄어요`, score: Math.min(95, 60 + n * 5),
  }));
  const used = out.map((o) => o.why).join(' ');
  if (top.length && !used.includes(top[0])) out.push({ source: 'customer', title: `고객이 자주 말한 '${top[0]}' 이야기`, why: `문의·댓글에 자주 나온 말: ${top.join(', ')}`, score: 62 });
  return out;
}

// 트렌드 분석기 ② 검색 추세: 네이버 데이터랩 키가 있을 때만 (NAVER_CLIENT_ID / NAVER_CLIENT_SECRET)
async function searchTrendIdeas(keywords) {
  if (!process.env.NAVER_CLIENT_ID || !process.env.NAVER_CLIENT_SECRET || !keywords.length) return [];
  const end = new Date(Date.now() + KST), start = new Date(end.getTime() - 56 * 86400e3);
  const f = (d) => d.toISOString().slice(0, 10);
  const groups = [...new Set(keywords)].slice(0, 5).map((k) => ({ groupName: k, keywords: [k] }));
  const r = await fetch('https://openapi.naver.com/v1/datalab/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'X-Naver-Client-Id': process.env.NAVER_CLIENT_ID, 'X-Naver-Client-Secret': process.env.NAVER_CLIENT_SECRET },
    body: JSON.stringify({ startDate: f(start), endDate: f(end), timeUnit: 'week', keywordGroups: groups }),
  });
  if (!r.ok) throw new Error('데이터랩 ' + r.status);
  const j = await r.json();
  return (j.results || []).map((g) => {
    const v = (g.data || []).map((x) => x.ratio); if (v.length < 6) return null;
    const recent = v.slice(-3).reduce((a, b) => a + b, 0) / 3, before = v.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
    const up = before > 0 ? (recent - before) / before : 0;
    return up > 0.15 ? { source: 'trend', title: `요즘 검색이 늘어난 '${g.title}' 이야기`, why: `최근 3주 검색량이 그 전보다 ${Math.round(up * 100)}% 늘었어요 (네이버 데이터랩)`, score: Math.min(98, 70 + Math.round(up * 50)) } : null;
  }).filter(Boolean);
}

module.exports = { seasonIdeas, customerIdeas, searchTrendIdeas, seasonEvents };
