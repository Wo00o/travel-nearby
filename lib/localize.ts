import anyAscii from "any-ascii";

function hasHangul(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xac00 && c <= 0xd7a3) return true; // Hangul syllables
    if (c >= 0x1100 && c <= 0x11ff) return true; // Hangul jamo
  }
  return false;
}

function hasNonAscii(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) > 0x7f) return true;
  }
  return false;
}

/**
 * Display-name policy:
 * - Korean (any Hangul) → keep as-is.
 * - Plain ASCII / English → keep as-is.
 * - Any other script (CJK, Cyrillic, Thai, accented Latin…) → romanize to Latin,
 *   so the user never sees a local script they can't read.
 */
export function localizeName(name: string): string {
  if (!name) return name;
  if (hasHangul(name)) return name;
  if (hasNonAscii(name)) return anyAscii(name).trim();
  return name;
}
