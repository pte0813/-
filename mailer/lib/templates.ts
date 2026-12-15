export type Kind = "quote" | "meeting" | "order";

export const KINDS: Record<Kind, { label: string; hint: string; fields: { key: string; label: string; placeholder: string }[]; goal: string }> = {
  quote: {
    label: "견적·제안",
    hint: "견적 요청, 제안서 발송, 회신",
    goal: "견적 요청 또는 제안서 발송, 혹은 그에 대한 회신",
    fields: [
      { key: "situation", label: "상황", placeholder: "예: 신규 광고 대행 견적 요청 / 제안서 첨부 발송 / 견적서 회신" },
      { key: "detail", label: "핵심 내용", placeholder: "예: 월 광고비 500만원 기준, 3개월 계약, 11/30까지 회신 요청" },
    ],
  },
  meeting: {
    label: "미팅·일정",
    hint: "미팅 요청, 일정 확정, 리마인드",
    goal: "미팅 요청, 일정 확정, 또는 리마인드",
    fields: [
      { key: "situation", label: "상황", placeholder: "예: 첫 미팅 요청 / 일정 확정 안내 / 내일 미팅 리마인드" },
      { key: "detail", label: "핵심 내용", placeholder: "예: 12/18(목) 오후 2~3시, 화상회의, 안건: 캠페인 성과 리뷰" },
    ],
  },
  order: {
    label: "발주·납기·결제",
    hint: "발주서 전달, 납기 확인, 결제·세금계산서",
    goal: "발주서 전달, 납기 확인, 결제 또는 세금계산서 요청 안내",
    fields: [
      { key: "situation", label: "상황", placeholder: "예: 발주서 전달 / 납기 확인 요청 / 세금계산서 발행 요청" },
      { key: "detail", label: "핵심 내용", placeholder: "예: 발주번호 PO-1204, 납기 12/26, 대금 1,200,000원 월말 결제" },
    ],
  },
};

export const TONES = ["정중하고 격식 있게", "친근하면서 예의 바르게", "간결하고 사무적으로"];
