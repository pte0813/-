// Vercel Serverless Function: 섹션별 AI 작성 (ANTHROPIC_API_KEY 필요)
const A = require('./_auth');
module.exports = async (req, res) => {
  if (!A.check(req)) return res.status(401).json({ error: '로그인이 필요해요.', login: true });
  if (req.method === 'GET') return res.status(200).json({ ai: !!process.env.ANTHROPIC_API_KEY });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI 키가 설정되지 않았어요. 템플릿 모드를 사용해 주세요.' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  const { docLabel, title, guide, inputs, context, tone, refs, mode, fields, qa } = b || {};
  const refText = Array.isArray(refs) && refs.length ? refs.slice(0, 8).map(r => String(r).slice(0, 1200)).join('\n\n') : '';
  const call = async (system, content, max) => {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: max, system, messages: [{ role: 'user', content }] })
    });
    const j = await r.json();
    if (!r.ok) throw new Error((j.error && j.error.message) || 'AI 호출 실패');
    return (j.content || []).map(c => c.text || '').join('').trim();
  };
  if (mode === 'brief') {
    const { idea, name } = b;
    if (!idea || String(idea).trim().length < 5) return res.status(400).json({ error: '아이디어를 조금 더 적어 주세요.' });
    try {
      const out = await call('당신은 초기 창업 컨설턴트입니다. 사용자의 아이디어에서 도출 가능한 내용만 구조화하고, 아이디어에 없는 사실(수치·고객사·팀 이력·특허·매출)은 절대 지어내지 마세요. 추론한 부분은 [가정], 시장 규모 등 숫자는 [추정: 출처 확인 필요], 모르는 것은 [확인 필요: 무엇]으로 표시하세요.',
        `서비스/회사명: ${name || '(미정)'}\n\n[아이디어]\n${String(idea).slice(0, 3000)}\n\n아래 항목으로 "사업 브리프"를 한국어로 작성하세요(각 항목 2~5줄, 마크다운 제목 없이 "항목명:" 형식):\n한 줄 소개:\n타깃 고객:\n해결하는 문제:\n솔루션과 핵심 기능:\n차별점:\n시장(규모 가정과 성장 요인):\n경쟁 환경:\n수익 모델 가설:\n초기 고객 확보 전략:\n필요한 팀 역량:\n6~12개월 로드맵 가설:\n기대 효과:\n확인이 필요한 사항:`, 2500);
      return res.status(200).json({ brief: out });
    } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }
  if (mode === 'draft') {
    if (!title || !Array.isArray(fields) || !b.brief) return res.status(400).json({ error: '잘못된 요청이에요.' });
    try {
      const out = await call('사업 브리프를 근거로 문서 항목을 작성합니다. 브리프에 없는 사실(수치·고객사·팀 경력·특허·매출·수상)은 지어내지 말고 [확인 필요: 무엇]으로 표시하세요. 시장 규모 등 추정 숫자는 [추정: 출처 확인 필요]를 붙이세요. 평가자가 읽기 쉬운 합니다체 개조식(항목당 2~6줄)으로 쓰고, 표 형식(예: 이름 | 역할 | 경력)이 요구되면 그 형식을 지키되 근거 없는 칸은 [확인 필요]로 채우세요. 반드시 JSON 객체 하나만 출력하세요.',
        `문서 양식: ${docLabel}\n섹션: ${title}\n가이드: ${guide || '-'}\n\n[작성할 항목 key: 설명]\n${fields.map(f => f.key + ': ' + f.label).join('\n')}\n\n[사업 브리프]\n${String(b.brief).slice(0, 6000)}\n\n[참고자료 발췌]\n${refText || '(없음)'}\n\n출력 형식: {"key":"작성 내용"}`, 2500);
      const m = out.match(/\{[\s\S]*\}/);
      let values = {}; try { values = m ? JSON.parse(m[0]) : {}; } catch { values = {}; }
      Object.keys(values).forEach(k => { if (typeof values[k] !== 'string') values[k] = Array.isArray(values[k]) ? values[k].join('\n') : String(values[k] ?? ''); });
      return res.status(200).json({ values });
    } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }
  if (mode === 'slide') {
    if (!title) return res.status(400).json({ error: '잘못된 요청이에요.' });
    try {
      const sysS = '당신은 한국어 발표 자료(IR 피칭·발표평가) 전문가입니다. 입력된 정보에 없는 수치·사실·기관명·고객사는 절대 지어내지 말고, 부족한 곳은 [확인 필요: 무엇]으로 표시하세요. 반드시 JSON 객체 하나만 출력하세요: {"bullets":["..."],"notes":"..."}';
      const ask = qa
        ? 'bullets: 평가위원/투자자가 물을 만한 예상 질문 5개("Q. ..." 형식, 문서 전반 정보와 약점 기반). notes: 질문별 답변 가이드를 한 줄씩("1) ..."). 근거가 없는 답변은 [확인 필요]로 표시.'
        : 'bullets: 슬라이드에 들어갈 핵심 문장 3~5개. 각 45자 안팎의 짧은 한 줄, 핵심 수치 포함, 명사형 또는 간결체. notes: 발표자가 그대로 읽을 구어체 발표 멘트 3~5문장(약 40~60초).';
      const out = await call(sysS, `발표 자료: ${docLabel}\n슬라이드: ${title}\n작성 가이드: ${guide || '-'}\n\n[이 슬라이드 입력 정보]\n${inputs || '(미입력)'}\n\n[발표 전반 참고 정보]\n${context || '-'}\n\n[참고자료 발췌 — 사실 근거로만 사용]\n${refText || '(없음)'}\n\n${ask}`, 1200);
      const m = out.match(/\{[\s\S]*\}/);
      let o = null; try { o = m ? JSON.parse(m[0]) : null; } catch { o = null; }
      if (!o || !Array.isArray(o.bullets)) o = { bullets: out.split('\n').map(x => x.replace(/^[-•\d.\s]+/, '').trim()).filter(Boolean).slice(0, 6), notes: '' };
      return res.status(200).json({ bullets: o.bullets.map(String).slice(0, 8), notes: String(o.notes || '') });
    } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }
  if (mode === 'extract') {
    if (!title || !Array.isArray(fields) || !refText) return res.status(400).json({ error: '잘못된 요청이에요.' });
    try {
      const out = await call('참고자료에서 요청한 항목에 해당하는 사실만 추출합니다. 자료에 근거가 없는 항목은 빈 문자열로 두고, 추측·창작은 금지합니다. 각 값 끝에 (출처: 자료명)을 붙이세요. 반드시 JSON 객체 하나만 출력하세요.',
        `문서 양식: ${docLabel}\n섹션: ${title}\n가이드: ${guide || '-'}\n\n[채울 항목 key: 설명]\n${fields.map(f => f.key + ': ' + f.label).join('\n')}\n\n[참고자료]\n${refText}\n\n출력 형식 예: {"key":"값"}`, 1500);
      const m = out.match(/\{[\s\S]*\}/);
      let values = {}; try { values = m ? JSON.parse(m[0]) : {}; } catch { values = {}; }
      return res.status(200).json({ values });
    } catch (e) { return res.status(502).json({ error: String(e.message || e) }); }
  }
  if (!title || !inputs) return res.status(400).json({ error: '잘못된 요청이에요.' });
  const sys = '당신은 한국어 이력서·사업계획서 전문 컨설턴트입니다. 사용자가 준 정보만 근거로 작성하고, 없는 수치·사실·기관명은 절대 지어내지 마세요. 정보가 부족한 곳은 [확인 필요: 무엇]으로 표시하세요. 마크다운 제목(#)은 쓰지 말고, 필요하면 "- " 불릿과 짧은 문단만 사용하세요.';
  const user = `문서 양식: ${docLabel}\n작성 섹션: ${title}\n작성 가이드: ${guide || '-'}\n문체: ${tone || '격식 있는 합니다체'}\n\n[이 섹션 입력 정보]\n${inputs}\n\n[문서 전반 참고 정보]\n${context || '-'}\n\n[참고자료 발췌 — 사실 근거로만 사용하고 출처명은 (출처: 자료명)으로 표기. 섹션과 무관하면 무시]\n${refText || '(없음)'}\n\n위 정보를 바탕으로 해당 섹션 본문만 작성해 주세요. 평가자가 읽기 쉽게 구체적이고 간결하게 쓰세요.`;
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 1500, system: sys, messages: [{ role: 'user', content: user }] })
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'AI 호출 실패' });
    res.status(200).json({ text: (j.content || []).map(c => c.text || '').join('').trim() });
  } catch (e) { res.status(500).json({ error: String(e.message || e) }); }
};
