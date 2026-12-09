import "server-only";
import { cookies } from "next/headers";
import { MODE_COOKIE, parseMode, type Mode } from "./model";

/** Área atual (Jogar ou Mestrar), lembrada num cookie. */
export async function getMode(): Promise<Mode> {
  return parseMode((await cookies()).get(MODE_COOKIE)?.value);
}
