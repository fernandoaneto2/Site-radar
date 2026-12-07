import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, getSettings, requireUser } from "@/lib/api";
import { buildDraft } from "@/lib/messaging/templates";
import { formatPhone } from "@/lib/radar/phone";
import type { Establishment } from "@/lib/types";

const Body = z.object({ establishmentId: z.string().uuid(), channel: z.enum(["whatsapp", "email"]) });

/** Prepara a mensagem para REVISÃO. Não envia nada e não altera o estabelecimento. */
export async function POST(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Dados inválidos");
  const { data: est } = await r.supabase.from("establishments").select("*").eq("id", parsed.data.establishmentId).maybeSingle();
  if (!est) return bad("Estabelecimento não encontrado", 404);
  const e = est as Establishment;
  const settings = await getSettings(r.supabase, r.user.id);

  const { data: integ } = await r.supabase.from("integrations").select("status, display, meta").eq("provider", parsed.data.channel === "email" ? "gmail" : "whatsapp").maybeSingle();
  const connected = integ?.status === "connected";

  const draft = buildDraft(parsed.data.channel, e, settings);
  const to = parsed.data.channel === "email" ? e.email ?? "" : e.whatsapp_e164 ?? e.phone_e164 ?? "";
  if (parsed.data.channel === "whatsapp" && !e.whatsapp_e164 && e.phone_e164) draft.warnings.push("O telefone parece fixo (sem 9º dígito de celular): pode não ter WhatsApp.");
  if (!to) draft.warnings.push(parsed.data.channel === "email" ? "Nenhum e-mail público foi encontrado. Informe o endereço manualmente." : "Nenhum telefone disponível.");
  if (!connected) draft.warnings.push(`Conecte ${parsed.data.channel === "email" ? "o Gmail" : "o WhatsApp Business"} em Integrações para enviar.`);

  return NextResponse.json({
    draft,
    to,
    toLabel: parsed.data.channel === "whatsapp" ? formatPhone(to) || to : to,
    connected,
    account: integ?.display ?? null,
    whatsapp: parsed.data.channel === "whatsapp" ? { templateName: settings.whatsapp_template_name, templateParams: settings.whatsapp_template_params, lang: settings.whatsapp_template_lang } : null,
  });
}
