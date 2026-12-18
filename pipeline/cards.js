// 이미지 디자이너 에이전트: 인스타 글 → 카드뉴스(1080×1350, 4:5) 자동 생성. 브라우저 캔버스로 그려서 비용 0
(function () {
  const W = 1080, H = 1350;
  const FONT = "'Noto Sans KR','Pretendard','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
  const THEMES = {
    navy: { name: '네이비', bg: '#0F172A', bg2: '#1E293B', text: '#FFFFFF', sub: '#CBD5E1', accent: '#F97316', chip: '#1E293B' },
    light: { name: '라이트', bg: '#F8FAFC', bg2: '#E2E8F0', text: '#0F172A', sub: '#475569', accent: '#F97316', chip: '#FFFFFF' },
    orange: { name: '오렌지', bg: '#F97316', bg2: '#EA580C', text: '#FFFFFF', sub: '#FFEDD5', accent: '#0F172A', chip: '#EA580C' },
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 글 → 슬라이드 (표지 · 핵심 3~5장 · 마무리)
  function slidesFrom(text, title) {
    const lines = String(text || '').split('\n').map((l) => l.trim())
      .filter((l) => l && l !== '.' && !/^(#\S+\s*)+$/.test(l) && !/\[확인 필요/.test(l));
    const hook = (title || lines.shift() || '').replace(/^##\s*/, '').split('|')[0].trim();
    const cta = lines.length && /(저장|공유|댓글|팔로우|링크|DM)/.test(lines[lines.length - 1]) ? lines.pop() : '';
    let points = lines.filter((l) => /^(\d+[.)]|[-•■])\s*/.test(l)).map((l) => l.replace(/^(\d+[.)]|[-•■])\s*/, ''));
    if (points.length < 2) points = lines.map((l) => l.replace(/^##\s*/, ''));
    points = points.filter(Boolean).slice(0, 5);
    const out = [{ kind: 'cover', title: hook || '오늘의 이야기', body: points.length ? `${points.length}가지로 정리했어요` : '' }];
    points.forEach((p, i) => {
      const [head, ...rest] = p.split(/(?<=[.!?。])\s+|:\s+/);
      out.push({ kind: 'point', title: head.slice(0, 60), body: rest.join(' ').slice(0, 140), n: i + 1 });
    });
    out.push({ kind: 'end', title: cta ? cta.replace(/[#].*$/, '').trim().slice(0, 60) : '도움이 됐다면 저장해 두세요', body: '필요할 때 다시 꺼내 볼 수 있어요' });
    return out;
  }

  function wrap(ctx, text, maxW) {
    const out = []; let line = '';
    String(text || '').split(/(\s+)/).forEach((tok) => {
      if (!tok) return;
      const test = line + tok;
      if (ctx.measureText(test).width <= maxW) { line = test; return; }
      if (line.trim()) { out.push(line.trim()); line = ''; }
      if (ctx.measureText(tok).width > maxW) { // 긴 단어는 글자 단위로
        for (const ch of tok) { if (ctx.measureText(line + ch).width > maxW) { out.push(line); line = ch; } else line += ch; }
      } else line = tok.trimStart();
    });
    if (line.trim()) out.push(line.trim());
    return out;
  }
  function fitText(ctx, text, maxW, maxLines, size, min, weight) {
    let s = size, lines;
    do { ctx.font = `${weight} ${s}px ${FONT}`; lines = wrap(ctx, text, maxW); s -= 4; } while (lines.length > maxLines && s >= min);
    return { lines: lines.slice(0, maxLines), size: s + 4 };
  }
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  function render(canvas, s, i, total, themeKey, brand) {
    const t = THEMES[themeKey] || THEMES.navy, ctx = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H);
    // 배경 장식: 점 격자 + 큰 원
    ctx.fillStyle = t.bg2; for (let x = 40; x < W; x += 44) for (let y = 40; y < H; y += 44) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 0.18; ctx.fillStyle = t.accent; ctx.beginPath(); ctx.arc(W - 120, s.kind === 'cover' ? 260 : H - 160, 300, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    // 머리: 브랜드 + 쪽수
    ctx.fillStyle = t.accent; rr(ctx, 80, 84, 28, 28, 7); ctx.fill();
    ctx.fillStyle = t.text; ctx.font = `800 34px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText(brand || '플로우보드', 124, 99);
    ctx.font = `700 30px ${FONT}`; ctx.fillStyle = t.sub; ctx.textAlign = 'right'; ctx.fillText(`${i + 1} / ${total}`, W - 80, 99); ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const L = 80, maxW = W - 160;
    if (s.kind === 'cover') {
      ctx.fillStyle = t.accent; rr(ctx, L, 380, 120, 12, 6); ctx.fill();
      const f = fitText(ctx, s.title, maxW, 5, 104, 64, 900); let y = 520;
      ctx.fillStyle = t.text; f.lines.forEach((ln) => { ctx.fillText(ln, L, y); y += f.size * 1.28; });
      if (s.body) { ctx.font = `600 40px ${FONT}`; ctx.fillStyle = t.sub; wrap(ctx, s.body, maxW).slice(0, 2).forEach((ln) => { y += 20; ctx.fillText(ln, L, y + 30); y += 50; }); }
      ctx.font = `800 34px ${FONT}`; ctx.fillStyle = t.text; ctx.fillText('넘겨서 보기  →', L, H - 110);
    } else if (s.kind === 'point') {
      ctx.fillStyle = t.accent; rr(ctx, L, 260, 120, 120, 28); ctx.fill();
      ctx.fillStyle = themeKey === 'orange' ? '#FFFFFF' : '#FFFFFF'; ctx.font = `900 64px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(String(s.n).padStart(2, '0'), L + 60, 342); ctx.textAlign = 'left';
      const f = fitText(ctx, s.title, maxW, 4, 84, 56, 900); let y = s.body ? 520 : 600;
      ctx.fillStyle = t.text; f.lines.forEach((ln) => { ctx.fillText(ln, L, y); y += f.size * 1.3; });
      if (s.body) {
        y += 30; ctx.fillStyle = t.chip; const bl = (ctx.font = `500 42px ${FONT}`, wrap(ctx, s.body, maxW - 80).slice(0, 5));
        rr(ctx, L, y, maxW, bl.length * 64 + 70, 28); ctx.fill();
        ctx.fillStyle = t.sub; bl.forEach((ln, k) => ctx.fillText(ln, L + 40, y + 78 + k * 64));
      }
    } else {
      const f = fitText(ctx, s.title, maxW, 4, 92, 60, 900); let y = 600;
      ctx.fillStyle = t.text; f.lines.forEach((ln) => { ctx.fillText(ln, L, y); y += f.size * 1.3; });
      if (s.body) { ctx.font = `600 42px ${FONT}`; ctx.fillStyle = t.sub; wrap(ctx, s.body, maxW).slice(0, 2).forEach((ln) => { y += 10; ctx.fillText(ln, L, y + 30); y += 56; }); }
      ctx.fillStyle = t.accent; rr(ctx, L, H - 230, 520, 110, 55); ctx.fill();
      ctx.fillStyle = '#FFFFFF'; ctx.font = `800 40px ${FONT}`; ctx.fillText('🔖 저장  ·  ↗ 공유', L + 60, H - 160);
    }
    if (s.kind === 'point') { // 진행 표시줄
      const bw = (maxW - (total - 1) * 12) / total;
      for (let k = 0; k < total; k++) { ctx.fillStyle = k <= i ? t.accent : t.bg2; rr(ctx, L + k * (bw + 12), H - 120, bw, 10, 5); ctx.fill(); }
    }
  }

  // ---- 편집 창 ----
  let st = null;
  function css() {
    if (document.getElementById('cn-css')) return;
    const s = document.createElement('style'); s.id = 'cn-css';
    s.textContent = `.cn-bg{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:60;display:grid;place-items:center;padding:12px}
.cn-box{background:#fff;border-radius:18px;width:100%;max-width:980px;max-height:94vh;overflow:auto;padding:18px;box-shadow:0 20px 50px rgba(15,23,42,.3)}
.cn-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}.cn-h b{font-size:17px;flex:1;min-width:160px}
.cn-th{display:flex;gap:6px}.cn-th button{border:1px solid #D5DCE6;background:#fff;border-radius:999px;padding:5px 11px;font-weight:800;font-size:12px;cursor:pointer}
.cn-th button.on{background:#0F172A;color:#fff;border-color:#0F172A}
.cn-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}
.cn-it{border:1px solid #E2E8F0;border-radius:12px;padding:8px;background:#F8FAFC}
.cn-it canvas{width:100%;height:auto;border-radius:8px;display:block;background:#0F172A}
.cn-it input,.cn-it textarea{width:100%;border:1px solid #D5DCE6;border-radius:8px;padding:6px 8px;font:inherit;font-size:12.5px;margin-top:6px;background:#fff;box-sizing:border-box}
.cn-it textarea{min-height:52px;resize:vertical}
.cn-row{display:flex;gap:6px;margin-top:6px}.cn-btn{border:1px solid #D5DCE6;background:#fff;border-radius:9px;padding:7px 11px;font-weight:800;font-size:12.5px;cursor:pointer}
.cn-btn.or{background:#F97316;border-color:#F97316;color:#fff}.cn-btn.nv{background:#0F172A;border-color:#0F172A;color:#fff}
.cn-note{font-size:12px;color:#64748B;margin:10px 0 0}`;
    document.head.appendChild(s);
  }
  function draw() { st.slides.forEach((s, i) => render(st.box.querySelector(`canvas[data-i="${i}"]`), s, i, st.slides.length, st.theme, st.brand)); }
  async function blobs() { return Promise.all([...st.box.querySelectorAll('canvas')].map((c) => new Promise((r) => c.toBlob(r, 'image/png')))); }
  function name(i) { return `cardnews-${new Date().toISOString().slice(0, 10)}-${String(i + 1).padStart(2, '0')}.png`; }
  async function open(opt) {
    css();
    try { await Promise.race([Promise.all([document.fonts.load(`900 80px 'Noto Sans KR'`), document.fonts.load(`500 40px 'Noto Sans KR'`)]), new Promise((r) => setTimeout(r, 1500))]); } catch (_) { /* 시스템 글꼴로 */ }
    const bg = document.createElement('div'); bg.className = 'cn-bg';
    st = { slides: slidesFrom(opt.text, opt.title), theme: 'navy', brand: opt.brand || '플로우보드', box: bg, onLog: opt.onLog };
    const canShare = !!(navigator.canShare && window.File && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] }));
    bg.innerHTML = `<div class="cn-box" role="dialog" aria-label="카드뉴스 만들기">
      <div class="cn-h"><b>카드뉴스 · ${st.slides.length}장</b>
        <div class="cn-th">${Object.entries(THEMES).map(([k, v]) => `<button data-th="${k}" class="${k === 'navy' ? 'on' : ''}">${v.name}</button>`).join('')}</div>
        <button class="cn-btn" data-x>닫기</button></div>
      <div class="cn-grid">${st.slides.map((s, i) => `<div class="cn-it"><canvas data-i="${i}" width="${W}" height="${H}"></canvas>
        <input data-f="title" data-i="${i}" value="${esc(s.title)}" aria-label="${i + 1}번 카드 제목">
        <textarea data-f="body" data-i="${i}" aria-label="${i + 1}번 카드 설명">${esc(s.body)}</textarea>
        <div class="cn-row"><button class="cn-btn" data-dl="${i}">이 장 저장</button></div></div>`).join('')}</div>
      <div class="cn-row" style="margin-top:14px;flex-wrap:wrap">
        ${canShare ? '<button class="cn-btn or" data-share>휴대폰 사진에 저장 (공유)</button>' : ''}
        <button class="cn-btn ${canShare ? '' : 'or'}" data-all>모두 PNG로 저장</button></div>
      <p class="cn-note">글자를 고치면 바로 다시 그려져요. 인스타그램에 올릴 때 순서대로 여러 장 선택하면 돼요. (1080×1350, 4:5)</p></div>`;
    document.body.appendChild(bg);
    draw();
    let logged = false;
    const log = () => { if (!logged && st.onLog) { logged = true; st.onLog(st.slides.length); } };
    bg.addEventListener('input', (e) => { const i = e.target.dataset.i, f = e.target.dataset.f; if (i == null || !f) return; st.slides[+i][f] = e.target.value; render(bg.querySelector(`canvas[data-i="${i}"]`), st.slides[+i], +i, st.slides.length, st.theme, st.brand); });
    bg.addEventListener('click', async (e) => {
      if (e.target === bg || e.target.hasAttribute('data-x')) { bg.remove(); return; }
      const th = e.target.dataset.th; if (th) { st.theme = th; bg.querySelectorAll('[data-th]').forEach((b) => b.classList.toggle('on', b.dataset.th === th)); draw(); return; }
      const dl = e.target.dataset.dl;
      const save = (blob, i) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name(i); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); };
      if (dl != null) { const b = await new Promise((r) => bg.querySelector(`canvas[data-i="${dl}"]`).toBlob(r, 'image/png')); save(b, +dl); log(); return; }
      if (e.target.hasAttribute('data-all')) { const bs = await blobs(); for (let i = 0; i < bs.length; i++) { save(bs[i], i); await new Promise((r) => setTimeout(r, 350)); } log(); return; }
      if (e.target.hasAttribute('data-share')) {
        const bs = await blobs(); const files = bs.map((b, i) => new File([b], name(i), { type: 'image/png' }));
        try { await navigator.share({ files, title: '카드뉴스' }); log(); } catch (_) { /* 사용자가 취소 */ }
      }
    });
  }
  window.CardNews = { open, slidesFrom, render, THEMES };
})();
