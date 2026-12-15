// 15종 매체 정의. kind: 'visual' = 디자인 렌더링, 'text' = 복사용 글
const T = (hint) => `{"items":[{"label":"항목 이름","text":"본문"}]}  // ${hint}`;

const SPECS = {
  detail: {
    label: '상세페이지', kind: 'visual',
    rules: '제품/서비스 상세페이지. highlights 4개, sections 3개, specs 4~6개, faq 3개.',
    schema: '{"headline":"","sub":"","highlights":[{"icon":"이모지1개","title":"","desc":""}],"sections":[{"title":"","body":""}],"specs":[{"k":"","v":""}],"faq":[{"q":"","a":""}],"cta":""}',
  },
  landing: {
    label: '랜딩페이지', kind: 'visual',
    rules: '전환형 랜딩페이지. problems 3개, features 3개, steps 3개, proof 2개(후기는 반드시 "샘플" 표시용 문구, 실존 고객·수치 금지), faq 3개.',
    schema: '{"hero":{"badge":"","title":"","sub":"","cta":""},"problems":[{"title":"","desc":""}],"features":[{"icon":"이모지1개","title":"","desc":""}],"steps":[{"title":"","desc":""}],"proof":[{"quote":"","who":""}],"faq":[{"q":"","a":""}],"cta":{"title":"","sub":"","button":""}}',
  },
  cardnews: {
    label: 'SNS 카드뉴스', kind: 'visual',
    rules: '정사각 카드뉴스 6~8장. 첫 장 kind=cover, 마지막 장 kind=cta, 나머지 body. title은 20자 내외, body는 60자 내외로 짧게.',
    schema: '{"slides":[{"kind":"cover|body|cta","title":"","body":""}],"caption":"게시글 캡션+해시태그"}',
  },
  banner: {
    label: '웹 배너', kind: 'visual',
    rules: '웹 배너 문구 시안 3개. headline 18자 이내, sub 30자 이내, cta 8자 이내.',
    schema: '{"variants":[{"headline":"","sub":"","cta":""}]}',
  },
  poster: {
    label: '이벤트 포스터·팝업', kind: 'visual',
    rules: '이벤트 포스터/팝업. details는 일정·대상·혜택 등 3~4줄(확정되지 않은 날짜·금액은 "[입력 필요]"로 표기).',
    schema: '{"badge":"","headline":"","sub":"","details":[{"k":"","v":""}],"cta":""}',
  },
  blog: {
    label: '블로그 글 (네이버 SEO)', kind: 'text',
    rules: '네이버 블로그용 SEO 글. 제목 후보 3개, 본문(소제목 3~4개, 1,200자 이상, 키워드 자연스럽게 5회 이상), 태그 10개. items의 label로 구분.',
    schema: T('제목 후보 / 본문 / 태그'),
  },
  sns: {
    label: '인스타·페이스북 홍보글', kind: 'text',
    rules: '인스타그램 캡션 2안(짧은 안/스토리형 안), 페이스북 글 1안, 추천 해시태그 15개.',
    schema: T('안별로 1항목'),
  },
  social_pro: {
    label: '링크드인·스레드·X 글', kind: 'text',
    rules: '링크드인 글 1안(전문적), 스레드 글 1안(대화체), X(트위터) 글 2안(각 140자 이내).',
    schema: T('플랫폼별 항목'),
  },
  newsletter: {
    label: '이메일 뉴스레터', kind: 'text',
    rules: '제목 후보 3개, 프리헤더 1개, 본문(인사→핵심 내용→혜택→CTA).',
    schema: T('제목 후보 / 프리헤더 / 본문'),
  },
  press: {
    label: '보도자료', kind: 'text',
    rules: '언론 배포용 보도자료. 제목, 부제, 리드문, 본문(역피라미드), 회사 소개, 문의처 자리표시자. 확인되지 않은 사실·수치는 "[확인 필요]"로 표기.',
    schema: T('제목 / 부제 / 본문 / 회사 소개 / 문의'),
  },
  shorts: {
    label: '릴스·쇼츠·틱톡 대본', kind: 'text',
    rules: '30~45초 세로 영상 대본 2안. 각 안: 후킹 첫 3초 / 장면별 나레이션과 화면 지시 / 마무리 CTA / 자막 문구.',
    schema: T('안별로 1항목'),
  },
  youtube: {
    label: '유튜브 제목·설명', kind: 'text',
    rules: '제목 후보 5개, 영상 설명문(첫 2줄 요약 포함), 챕터 구성안, 태그 10개, 썸네일 문구 3개.',
    schema: T('제목 / 설명 / 챕터 / 태그 / 썸네일 문구'),
  },
  adcopy: {
    label: '광고 카피 (구글·네이버·메타)', kind: 'text',
    rules: '구글 검색광고(제목 30자×5, 설명 90자×3), 네이버 검색광고(제목 15자×3, 설명 45자×3), 메타 광고(기본 문구 2안, 헤드라인 3개).',
    schema: T('플랫폼별 항목'),
  },
  kakao: {
    label: '카카오톡 채널 메시지', kind: 'text',
    rules: '친구톡 2안(각 400자 이내, 광고 표기 "(광고)" 포함, 버튼 문구 포함), 알림톡 톤 1안.',
    schema: T('안별 항목'),
  },
  intro: {
    label: '사업·서비스 소개 요약', kind: 'text',
    rules: '엘리베이터 피치 3문장, 한 줄 소개 3안, 200자 소개문, 영업/제휴용 소개 메일 초안.',
    schema: T('항목별'),
  },
};

module.exports = { SPECS };
