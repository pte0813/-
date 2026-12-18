// 홈 화면 앱 등록 + 휴대폰 하단 탭 바 (모든 화면 공통)
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

(function () {
  const TABS = [
    ['/', '승인', '승인 대기열', '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'],
    ['/flow', '흐름', '업무 흐름', '<circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="18" r="2"/><path d="M7 6h10M6 8l5 8M18 8l-5 8"/>'],
    ['/mail', '메일', '이메일', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'],
    ['/report', '성과', '성과 분석', '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
    ['/inbox', '문의', '댓글·문의', '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'],
    ['/hub', '운영', '운영', '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'],
  ];
  const here = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
  if (!TABS.some(t => t[0] === here)) return; // 공개 문의 폼 등은 제외

  const css = document.createElement('style');
  css.textContent = `
.fb-tabs{display:none}
@media (max-width:760px){
  .fb-tabs{position:fixed;left:0;right:0;bottom:0;z-index:15;display:grid;grid-template-columns:repeat(6,1fr);background:rgba(255,255,255,.96);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-top:1px solid #E2E8F0;padding:6px 4px calc(6px + env(safe-area-inset-bottom))}
  .fb-tabs a{display:flex;flex-direction:column;align-items:center;gap:3px;padding:5px 0;font-size:11px;font-weight:700;color:#64748B;text-decoration:none;border-radius:10px;-webkit-tap-highlight-color:transparent}
  .fb-tabs a svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .fb-tabs a[aria-current]{color:#0F172A}
  .fb-tabs a[aria-current] svg{stroke:#F97316;stroke-width:2.1}
  body{padding-bottom:calc(76px + env(safe-area-inset-bottom)) !important}
  .fb-navlink{display:none !important}
  .toast{bottom:calc(84px + env(safe-area-inset-bottom)) !important}
}`;
  document.head.appendChild(css);

  function build() {
    // 머리말의 페이지 이동 버튼은 휴대폰에서 하단 탭으로 대신해요
    const labels = TABS.map(t => t[2]).concat(['업무 흐름 보기']);
    document.querySelectorAll('a.btn[href], span.btn').forEach(el => {
      if (el.closest('.card, main section, .fb-tabs')) return;
      const href = el.getAttribute('href');
      const txt = el.textContent.trim();
      if ((href && TABS.some(t => t[0] === href)) || (!href && labels.includes(txt))) el.classList.add('fb-navlink');
    });
    const nav = document.createElement('nav');
    nav.className = 'fb-tabs'; nav.setAttribute('aria-label', '화면 이동');
    nav.innerHTML = TABS.map(([href, short, , icon]) =>
      `<a href="${href}"${href === here ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${short}</a>`).join('');
    document.body.appendChild(nav);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
