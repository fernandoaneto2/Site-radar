const GRAPH = "https://graph.facebook.com/v21.0";

export interface WhatsAppCreds {
  accessToken: string;
  phoneNumberId: string;
  wabaId?: string;
}

export class WhatsAppError extends Error {
  constructor(message: string, public code?: number) {
    super(message);
  }
}

async function graph(creds: WhatsAppCreds, path: string, init?: RequestInit) {
  const res = await fetch(`${GRAPH}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${creds.accessToken}`, "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    const e = json.error ?? {};
    throw new WhatsAppError(explain(e.code, e.message ?? `HTTP ${res.status}`), e.code);
  }
  return json;
}

function explain(code: number | undefined, msg: string) {
  if (code === 131047 || code === 131026) return `${msg} — fora da janela de 24h só é possível enviar mensagem de template aprovado pela Meta.`;
  if (code === 190) return "Token de acesso inválido ou expirado. Atualize em Integrações.";
  if (code === 131030) return "Número de destino não está na lista de testes permitidos (modo de desenvolvimento da Meta).";
  return msg;
}

export async function verifyWhatsApp(creds: WhatsAppCreds) {
  const j = await graph(creds, `/${creds.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating,name_status`);
  return {
    display: (j.display_phone_number as string) ?? creds.phoneNumberId,
    verifiedName: j.verified_name as string | undefined,
    quality: j.quality_rating as string | undefined,
  };
}

const toDigits = (to: string) => to.replace(/\D/g, "");

export async function sendWhatsAppText(creds: WhatsAppCreds, to: string, body: string) {
  const j = await graph(creds, `/${creds.phoneNumberId}/messages`, {
    method: "POST",
    body: JSON.stringify({ messaging_product: "whatsapp", to: toDigits(to), type: "text", text: { body, preview_url: false } }),
  });
  return (j.messages?.[0]?.id as string) ?? null;
}

export async function sendWhatsAppTemplate(creds: WhatsAppCreds, to: string, template: string, lang: string, params: string[]) {
  const j = await graph(creds, `/${creds.phoneNumberId}/messages`, {
    method: "POST",
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: toDigits(to),
      type: "template",
      template: {
        name: template,
        language: { code: lang },
        components: params.length ? [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }] : [],
      },
    }),
  });
  return (j.messages?.[0]?.id as string) ?? null;
}
