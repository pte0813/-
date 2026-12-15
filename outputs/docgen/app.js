const $=s=>document.querySelector(s);let cur=null,data={};
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',2500)};
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function save(){try{localStorage.setItem('docbot:'+cur,JSON.stringify(data))}catch(e){}}
function load(k){try{return JSON.parse(localStorage.getItem('docbot:'+k))||{}}catch(e){return{}}}
$('#types').innerHTML=Object.entries(DOCS).map(([k,d])=>`<div class="type" data-k="${k}"><span class="tag">${d.tag}</span><h3>${d.label}</h3><p>${d.desc}</p></div>`).join('');
$('#types').onclick=e=>{const c=e.target.closest('.type');if(c)open(c.dataset.k)};
function open(k){cur=k;data=load(k);const d=DOCS[k];$('#dt').textContent=d.label;
 $('#form').innerHTML=(/^(gov|loan|bid)/.test(k)?'<div class="hint" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:8px 10px;margin-bottom:10px">※ 세부 양식·분량·배점은 '+(k.startsWith('bid')?'제안요청서(RFP)':k.startsWith('loan')?'기관·자금 종류':'공고')+'마다 달라요. 해당 <b>공고문/요청서의 평가항목</b>을 참고자료로 넣고 키워드에 항목명을 적어 주세요. 제출 전 공식 서식과 꼭 대조하세요.</div>':'')+d.sections.map(s=>`<div class="sec"><h4>${s.title}</h4>${s.guide?`<div class="g">${s.guide}</div>`:''}${s.f.map(f=>`<label>${f.label}</label>${f.type==='in'?`<input data-k="${f.k}" placeholder="${f.ph||''}">`:`<textarea data-k="${f.k}" placeholder="${f.ph||''}"></textarea>`}`).join('')}</div>`).join('');
 document.querySelectorAll('#form [data-k]').forEach(el=>{el.value=data[el.dataset.k]||'';el.oninput=()=>{data[el.dataset.k]=el.value;save()}});
 $('#out').innerHTML='<span class="hint">왼쪽에 내용을 입력하고 ‘문서 생성’을 누르세요. 생성 후 이 영역에서 바로 수정할 수 있어요.</span>';
 $('#pick').style.display='none';$('#work').style.display='';$('#home').style.display='';scrollTo(0,0)}
$('#home').onclick=()=>{$('#work').style.display='none';$('#pick').style.display='';$('#home').style.display='none'};
$('#reset').onclick=()=>{if(confirm('입력한 내용을 모두 지울까요?')){data={};save();open(cur)}};
const val=k=>(data[k]||'').trim();
function fmt(text){return text.split('\n').filter(l=>l.trim()).map(l=>{l=l.trim();return /^[-•·*]/.test(l)?'<p>• '+esc(l.replace(/^[-•·*]\s*/,''))+'</p>':'<p>'+esc(l)+'</p>'}).join('')}
function tplSection(s){
 const parts=s.f.map(f=>{const v=val(f.k);
  if(!v) return `<p style="color:#b45309">[작성 필요] ${esc(f.label)}</p>`;
  const multi=v.includes('\n');
  return f.type==='in'?`<p><b>${esc(f.label)}:</b> ${esc(v)}</p>`:`<p><b>${esc(f.label.replace(/\s*\(.*\)/,''))}</b></p>`+(multi||v.length>0?fmt(v.split('\n').map(l=>/^[-•·*]/.test(l.trim())||v.split('\n').length===1?l:'- '+l).join('\n')):'')}).join('');
 return `<h2>${esc(s.title)}</h2>${parts}`}
function docTitle(){const d=DOCS[cur];const n=val('co')||val('name')||val('pj')||'';return (n?n+' ':'')+d.label.replace(/\s*\(.*\)/,'')}
async function ai(s){
 const inputs=s.f.map(f=>`${f.label}: ${val(f.k)||'(미입력)'}`).join('\n');
 const ctx=Object.values(DOCS[cur].sections).flatMap(x=>x.f.filter(f=>val(f.k)).slice(0,2).map(f=>`${f.label}: ${val(f.k).slice(0,120)}`)).slice(0,10).join('\n');
 const r=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({docLabel:DOCS[cur].label,title:s.title,guide:s.guide,inputs,context:ctx,refs:pickRefs(s)})});
 const j=await r.json();if(!r.ok)throw new Error(j.error||'AI 오류');return `<h2>${esc(s.title)}</h2>`+fmt(j.text)}
$('#gen').onclick=async()=>{
 const mode=document.querySelector('[name=mode]:checked').value,d=DOCS[cur],btn=$('#gen');
 let html=`<h1>${esc(docTitle())}</h1>`;
 if(mode==='tpl'){html+=d.sections.map(tplSection).join('');$('#out').innerHTML=html;toast('템플릿으로 생성했어요');return}
 btn.disabled=true;$('#out').innerHTML=html;
 try{for(let i=0;i<d.sections.length;i++){btn.textContent=`AI 작성 중… ${i+1}/${d.sections.length}`;
   const s=d.sections[i];const has=s.f.some(f=>val(f.k));
   html+=has?await ai(s):tplSection(s);$('#out').innerHTML=html}
  toast('AI 작성 완료! 내용을 확인·수정하세요')}
 catch(e){toast(e.message);html+=`<p style="color:#b91c1c">AI 작성 중단: ${esc(e.message)} — 템플릿 모드로 다시 시도해 보세요.</p>`;$('#out').innerHTML=html}
 btn.disabled=false;btn.textContent='문서 생성'};
fetch('/api/generate').then(r=>r.json()).then(j=>{$('#aihint').textContent=j.ai?'AI 작성 사용 가능 ✅ — 입력한 내용만 근거로 문장을 다듬어 써요.':'AI 키가 아직 설정되지 않아 AI 작성은 비활성이에요. 템플릿 모드는 바로 사용할 수 있어요.'}).catch(()=>{$('#aihint').textContent='템플릿 모드로 사용 중이에요.'});
const dl=(name,mime,body)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+body],{type:mime}));a.download=name;a.click()};
$('#print').onclick=()=>print();
$('#word').onclick=()=>dl(docTitle()+'.doc','application/msword','<html><head><meta charset="utf-8"></head><body style="font-family:Malgun Gothic">'+$('#out').innerHTML+'</body></html>');
$('#md').onclick=()=>dl(docTitle()+'.txt','text/plain',$('#out').innerText);
$('#copy').onclick=()=>navigator.clipboard.writeText($('#out').innerText).then(()=>toast('복사했어요'),()=>toast('복사 실패'));

// ===== 참고자료 =====
let refs=[];const RK='docbot:refs',MAXC=150000;
const loadRefs=()=>{try{refs=JSON.parse(localStorage.getItem(RK))||[]}catch(e){refs=[]}};
const saveRefs=()=>{try{localStorage.setItem(RK,JSON.stringify(refs))}catch(e){toast('저장 공간이 부족해 일부 자료는 새로고침 시 사라질 수 있어요')}};
function renderRefs(){$('#rl').innerHTML=refs.map((r,i)=>`<div class="ri"><span>📄 ${esc(r.name)} · ${r.text.length.toLocaleString()}자</span><button data-i="${i}">삭제</button></div>`).join('')}
$('#rl').onclick=e=>{const b=e.target.closest('button');if(!b)return;refs.splice(+b.dataset.i,1);saveRefs();renderRefs()};
function addRef(name,text){text=text.replace(/\r/g,'').replace(/[ \t]+/g,' ').trim();if(!text)return toast('내용이 비어 있어요: '+name);
 if(text.length>MAXC){text=text.slice(0,MAXC);toast(name+': 너무 길어 앞 '+MAXC.toLocaleString()+'자만 사용해요')}
 refs.push({name,text});saveRefs();renderRefs()}
$('#ra').onclick=()=>{const t=$('#rp').value;addRef($('#rn').value.trim()||'붙여넣은 자료 '+(refs.length+1),t);$('#rp').value='';$('#rn').value=''};
async function pdfText(f){
 if(!window.pdfjsLib){await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=ok;s.onerror=()=>no(new Error('PDF 모듈 로드 실패'));document.head.appendChild(s)});
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'}
 const pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;let out='';
 for(let i=1;i<=pdf.numPages&&out.length<MAXC;i++){const p=await pdf.getPage(i);out+=(await p.getTextContent()).items.map(x=>x.str).join(' ')+'\n\n'}
 return out}
$('#rf').onchange=async e=>{
 for(const f of e.target.files){try{
  let t;if(/\.pdf$/i.test(f.name)||f.type==='application/pdf')t=await pdfText(f);
  else{t=await f.text();if(/\.html?$/i.test(f.name))t=t.replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ')}
  addRef(f.name,t)}catch(err){toast(f.name+' 읽기 실패: '+err.message)}}
 e.target.value=''};
const kws=()=>($('#kw').value||'').split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
$('#kw').oninput=()=>{try{localStorage.setItem('docbot:kw',$('#kw').value)}catch(e){}};
function chunks(){const out=[];refs.forEach(r=>{let buf='';r.text.split(/\n+/).forEach(p=>{if((buf+p).length>700&&buf){out.push({n:r.name,t:buf});buf=''}buf+=(buf?'\n':'')+p});if(buf)out.push({n:r.name,t:buf})});return out}
// 섹션 키워드 + 사용자 입력 + 전역 키워드로 관련 구간 선별
function pickRefs(s,max=5){if(!refs.length)return[];
 const src=[s.title,s.guide,...s.f.map(f=>f.label+' '+val(f.k)),...kws(),...kws()].join(' ');
 const terms=[...new Set(src.replace(/[^\p{L}\p{N}]+/gu,' ').split(' ').filter(w=>w.length>=2))];
 return chunks().map(c=>({c,sc:terms.reduce((a,t)=>a+(c.t.includes(t)?1:0),0)+(kws().some(k=>c.t.includes(k))?2:0)}))
  .filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc).slice(0,max).map(x=>`[출처: ${x.c.n}]\n${x.c.t.slice(0,900)}`)}
$('#auto').onclick=async()=>{
 if(!refs.length)return toast('먼저 참고자료를 추가해 주세요');
 const btn=$('#auto'),d=DOCS[cur];btn.disabled=true;let filled=0;
 try{for(let i=0;i<d.sections.length;i++){const s=d.sections[i];const empty=s.f.filter(f=>!val(f.k));if(!empty.length)continue;
  btn.textContent=`자료에서 찾는 중… ${i+1}/${d.sections.length}`;const rs=pickRefs(s,6);if(!rs.length)continue;
  const r=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'extract',docLabel:d.label,title:s.title,guide:s.guide,fields:empty.map(f=>({key:f.k,label:f.label})),refs:rs})});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'AI 오류');
  for(const f of empty){const v=j.values&&j.values[f.k];if(v&&String(v).trim()){data[f.k]=String(v).trim();const el=document.querySelector(`#form [data-k="${f.k}"]`);if(el)el.value=data[f.k];filled++}}}
  save();toast(filled?`${filled}개 칸을 채웠어요. 내용을 꼭 검토하세요`:'참고자료에서 찾은 내용이 없어요')}
 catch(e){toast(e.message)}
 btn.disabled=false;btn.textContent='참고자료로 빈 입력칸 자동 채우기 (AI)'};
loadRefs();renderRefs();try{$('#kw').value=localStorage.getItem('docbot:kw')||''}catch(e){}
