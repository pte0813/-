export async function dbCall<T = any>(op: string, payload: Record<string, unknown> = {}): Promise<T> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_KEY;
  const token = process.env.MAIL_DB_TOKEN;
  if (!url || !key || !token) throw new Error("DB 환경변수가 설정되지 않았어요");
  const res = await fetch(`${url}/rest/v1/rpc/mail_call`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key, Authorization: `Bearer ${key}` },
    body: JSON.stringify({ p_token: token, p_op: op, p_payload: payload }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`DB 오류: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}
