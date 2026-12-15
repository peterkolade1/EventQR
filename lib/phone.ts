/** Digits-only international number for wa.me links, or null if it can't be made one. */
export function toWhatsappNumber(
  raw: string | null | undefined,
  defaultCc: string = process.env.DEFAULT_COUNTRY_CODE ?? "",
): string | null {
  if (!raw) return null;
  const hadPlus = raw.trim().startsWith("+");
  let d = raw.replace(/\D/g, "");
  if (!d) return null;
  if (!hadPlus) {
    if (d.startsWith("00")) d = d.slice(2);
    else if (d.startsWith("0") && defaultCc) d = defaultCc + d.slice(1);
  }
  return d.length >= 8 && d.length <= 15 ? d : null;
}

export function whatsappLink(phone: string | null, text: string): string | null {
  const n = toWhatsappNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}
