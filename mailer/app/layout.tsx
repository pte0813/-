import "./globals.css";
export const metadata = { title: "플로우보드 메일 자동화", description: "업체 간 비즈니스 이메일 AI 초안 · 검토 · 발송" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="ko"><body>{children}</body></html>);
}
