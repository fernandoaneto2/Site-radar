import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, getSettings, logActivity, requireUser } from "@/lib/api";
import { decryptJson } from "@/lib/crypto";
import { sendGmail, type GmailCreds } from "@/lib/messaging/gmail";
import { sendWhatsAppTemplate, sendWhatsAppText, type WhatsAppCreds } from "@/lib/messaging/whatsapp";
import { toE164 } from "@/lib/radar/phone";

const Body = z.object({
  establishmentId: z.string().uuid(),
  channel: z.enum(["whatsapp", "email"]),
  to: z.string().min(5).max(200),
  subject: z.string().max(300).optional(),
  body: z.string().min(1).max(8000),
  mode: z.enum(["text", "template"]).default("text"),
  /** Autorização expressa: só o clique em "Autorizar e enviar" envia true. Sem ela nada é enviado. */
  authorized: z.literal(true),
});

export async function POST(req: Request) {
  const r = await requireUser();
  if ("error" in r) return r.error;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return bad("Envio não autorizado ou dados inválidos. É necessária a autorização expressa do usuário.", 400);
  const b = parsed.data;

  const { data: est } = await r.supabase.from("establishments").select("*").eq("id", b.establishmentId).maybeSingle();
  if (!est) return bad("Estabelecimento não encontrado", 404);

  // Destinatário normalizado + lista de supressão (LGPD)
  const to = b.channel === "email" ? b.to.trim().toLowerCase() : toE164(b.to) ?? "";
  if (b.channel === "email" && !z.string().email().safeParse(to).success) return bad("Endereço de e-mail inválido");
  if (b.channel === "whatsapp" && !to) return bad("Número de WhatsApp inválido");
  const { data: blocked } = await r.supabase.from("opt_outs").select("id").eq("kind", b.channel === "email" ? "email" : "phone").eq("value", to).maybeSingle();
  if (blocked) return bad("Este contato pediu para não receber mensagens (lista de supressão). Envio bloqueado.", 403);

  const { data: integ } = await r.supabase.from("integrations").select("*").eq("provider", b.channel === "email" ? "gmail" : "whatsapp").maybeSingle();
  if (!integ || integ.status === "disconnected") return bad(`${b.channel === "email" ? "Gmail" : "WhatsApp Business"} não está conectado. Configure em Integrações.`, 409);

  const settings = await getSettings(r.supabase, r.user.id);
  const authorizedAt = new Date().toISOString();
  let externalId: string | null = null;
  let sendError: string | null = null;
  let recordedBody = b.body;

  try {
    if (b.channel === "email") {
      if (!b.subject?.trim()) return bad("Informe o assunto");
      const creds = decryptJson<GmailCreds>(integ.encrypted_credentials);
      externalId = await sendGmail(creds, { to, subject: b.subject.trim(), body: b.body, fromName: settings.sender_name || undefined });
    } else {
      const creds = decryptJson<WhatsAppCreds>(integ.encrypted_credentials);
      if (b.mode === "template") {
        if (!settings.whatsapp_template_name) return bad("Nenhum template do WhatsApp configurado em Configurações.");
        const params = [est.name, settings.sender_name || "—"].slice(0, settings.whatsapp_template_params);
        externalId = await sendWhatsAppTemplate(creds, to, settings.whatsapp_template_name, settings.whatsapp_template_lang, params);
        recordedBody = `[template ${settings.whatsapp_template_name}] ${params.join(" | ")}`;
      } else {
        externalId = await sendWhatsAppText(creds, to, b.body);
      }
    }
  } catch (e) {
    sendError = (e as Error).message;
  }

  const { data: inter } = await r.supabase
    .from("interactions")
    .insert({
      user_id: r.user.id,
      establishment_id: est.id,
      kind: b.channel,
      direction: "out",
      status: sendError ? "failed" : "sent",
      to_address: to,
      subject: b.subject ?? null,
      body: recordedBody,
      external_id: externalId,
      error: sendError,
      authorized_at: authorizedAt,
    })
    .select("*")
    .single();

  if (sendError) {
    await logActivity(r.supabase, r.user.id, "message.failed", "establishment", est.id, { channel: b.channel, error: sendError });
    return NextResponse.json({ error: sendError, interaction: inter }, { status: 502 });
  }

  // registra no Leads e avança o status (sem retroceder estágios mais avançados)
  const advance = ["novo", "em_analise", "contato_preparado"].includes(est.lead_status);
  await r.supabase
    .from("establishments")
    .update({
      in_leads: true,
      ...(advance ? { lead_status: "contatado" } : {}),
      ...(b.channel === "email" && !est.email ? { email: to } : {}),
      updated_at: authorizedAt,
    })
    .eq("id", est.id);
  await logActivity(r.supabase, r.user.id, "message.sent", "establishment", est.id, { channel: b.channel, to });
  return NextResponse.json({ ok: true, interaction: inter });
}
