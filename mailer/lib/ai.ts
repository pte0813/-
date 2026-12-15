import { KINDS, Kind } from "./templates";

export type DraftInput = {
  kind: Kind;
  company: string;
  person: string;
  situation: string;
  detail: string;
  tone: string;
  sender: string;
};

export type Draft = { subject: string; body: string; source: "ai" | "template" };

function templateDraft(i: DraftInput): Draft {
  const who = i.person ? `${i.company} ${i.person}님` : `${i.company} 담당자님`;
  const label = KINDS[i.kind].label;
  const subject = `[${label}] ${i.situation || KINDS[i.kind].goal}`.slice(0, 80);
  const body = `안녕하세요, ${who}.\n${i.sender ? i.sender + "입니다." : ""}\n\n${i.situation}\n\n${i.detail}\n\n확인 후 회신 부탁드립니다.\n감사합니다.\n${i.sender}`.replace(/\n{3,}/g, "\n\n");
  return { subject, body, source: "template" };
}

export async function makeDraft(i: DraftInput): Promise<Draft> {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key) return templateDraft(i);
  const prompt = `당신은 한국 기업의 업무 이메일을 쓰는 비서입니다. 아래 정보로 업체 간 비즈니스 이메일을 한국어로 작성하세요.

- 유형: ${KINDS[i.kind].label} (${KINDS[i.kind].goal})
- 받는 업체: ${i.company}
- 받는 사람: ${i.person || "(담당자명 미상)"}
- 보내는 사람: ${i.sender || "(미입력)"}
- 상황: ${i.situation}
- 핵심 내용: ${i.detail}
- 톤: ${i.tone}

규칙: 입력에 없는 금액·날짜·약속을 지어내지 말 것. 인사 → 용건 → 요청사항(기한 포함) → 맺음 순서. 6~10문장 이내.
반드시 JSON만 출력: {"subject":"제목","body":"본문(줄바꿈은 \\n)"}`;
  try {
    const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "anthropic/claude-sonnet-4.5",
        messages: [{ role: "user", content: prompt }],
        max_tokens: 1200,
      }),
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    const text: string = data.choices?.[0]?.message?.content ?? "";
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("parse");
    const j = JSON.parse(m[0]);
    if (!j.subject || !j.body) throw new Error("empty");
    return { subject: String(j.subject), body: String(j.body), source: "ai" };
  } catch (e) {
    console.error("AI draft failed:", e);
    return templateDraft(i);
  }
}
