import { cookies } from "next/headers";
import { COOKIE_NAME, verify } from "./auth";

export async function isAuthed() {
  const c = await cookies();
  return verify(c.get(COOKIE_NAME)?.value);
}
