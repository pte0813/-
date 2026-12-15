// Vercel Serverless Function: 섹션별 AI 작성 (ANTHROPIC_API_KEY 필요)
module.exports = async (req, res) => {
  if (req.method === 'GET') return res.status(200).json({ ai: !!process.env.ANTHROPIC_API_KEY });
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI 키가 설정되지 않았어요. 템플릿 모드를 사용해 주세요.' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  const { docLabel, title, guide, inputs, context, tone } = b || {};
  if (!title || !inputs) return res.status(400).json({ error: '잘못된 요청이에요.' });
  const sys = '당신은 한국어 이력서·사업계획서 전문 컨설턴트입니다. 사용자가 준 정보만 근거로 작성하고, 없는 수치·사실·기관명은 절대 지어내지 마세요. 정보가 부족한 곳은 [확인 필요: 무엇]으로 표시하세요. 마크다운 제목(#)은 쓰지 말고, 필요하면 "- " 불릿과 짧은 문단만 사용하세요.';
  const user = `문서 양식: ${docLabel}\n작성 섹션: ${title}\n작성 가이드: ${guide || '-'}\n문체: ${tone || '격식 있는 합니다체'}\n\n[이 섹션 입력 정보]\n${inputs}\n\n[문서 전반 참고 정보]\n${context || '-'}\n\n위 정보를 바탕으로 해당 섹션 본문만 작성해 주세요. 평가자가 읽기 쉽게 구체적이고 간결하게 쓰세요.`;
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
