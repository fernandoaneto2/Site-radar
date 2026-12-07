export function digits(s: string | null | undefined) {
  return (s ?? "").replace(/\D/g, "");
}

/** Converte número do Places (internacional ou nacional) para E.164. Assume Brasil quando não há DDI. */
export function toE164(raw: string | null | undefined, defaultCountry = "55"): string | null {
  const d = digits(raw);
  if (!d) return null;
  if (raw!.trim().startsWith("+")) return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  if (defaultCountry === "55") {
    if (d.startsWith("55") && (d.length === 12 || d.length === 13)) return `+${d}`;
    if (d.length === 10 || d.length === 11) return `+55${d}`;
    return null;
  }
  return `+${defaultCountry}${d}`;
}

/** Celular brasileiro (+55 DDD 9XXXX-XXXX): candidato a ter WhatsApp. Não é garantia de que a conta exista. */
export function brMobile(e164: string | null): string | null {
  if (!e164) return null;
  return /^\+55[1-9]\d9\d{8}$/.test(e164) ? e164 : null;
}

export function formatPhone(e164: string | null | undefined) {
  if (!e164) return "";
  const m = e164.match(/^\+55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : e164;
}
