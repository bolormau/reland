import type { Key } from "./i18n";

/** Why the API held an AI answer back (HTTP 502 from /api/explain and /api/ask). */
const HELD: Record<string, Key> = { numbers: "heldNumbers", sources: "heldSources", empty: "heldEmpty" };

/** The message key for a failed API response: rate limit, a held-back answer with its reason, or a general fallback. */
export async function failKey(r: Response, held: Key, other: Key): Promise<Key> {
  if (r.status === 429) return "tooMany";
  if (r.status !== 502) return other;
  const reason = await r.json().then((b) => b?.reason, () => undefined);
  return (typeof reason === "string" && HELD[reason]) || held;
}
