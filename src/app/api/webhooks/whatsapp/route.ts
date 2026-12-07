import { NextResponse, type NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/** Verificação do webhook (handshake da Meta). */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  if (p.get("hub.mode") === "subscribe" && process.env.WHATSAPP_VERIFY_TOKEN && p.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(p.get("hub.challenge") ?? "", { status: 200 });
  }
  return new NextResponse("forbidden", { status: 403 });
}

function validSignature(raw: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  const got = Buffer.from(header.slice(7), "hex");
  return got.length === expected.length && timingSafeEqual(got, expected);
}

const STOP_WORDS = /^\s*(sair|parar|pare|stop|descadastrar|remover|nao quero|não quero)\b/i;

/** Recebe status de entrega e respostas. Atualiza histórico, status do lead e lista de supressão. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-hub-signature-256"))) return new NextResponse("invalid signature", { status: 401 });
  const admin = createAdminClient();
  const payload = JSON.parse(raw) as any;

  for (const entry of payload.entry ?? []) {
    for (const ch of entry.changes ?? []) {
      const v = ch.value;
      const phoneNumberId = v?.metadata?.phone_number_id as string | undefined;
      if (!phoneNumberId) continue;
      const { data: integ } = await admin.from("integrations").select("user_id").eq("provider", "whatsapp").eq("meta->>phone_number_id", phoneNumberId).maybeSingle();
      if (!integ) continue;
      const userId = integ.user_id as string;

      for (const st of v.statuses ?? []) {
        const map: Record<string, string> = { sent: "sent", delivered: "delivered", read: "read", failed: "failed" };
        if (!map[st.status]) continue;
        await admin
          .from("interactions")
          .update({ status: map[st.status], ...(st.status === "failed" ? { error: st.errors?.[0]?.title ?? "Falha na entrega" } : {}) })
          .eq("user_id", userId)
          .eq("external_id", st.id);
      }

      for (const m of v.messages ?? []) {
        const from = String(m.from ?? "").replace(/\D/g, "");
        if (!from) continue;
        const text: string = m.text?.body ?? `[${m.type}]`;
        const tail = from.slice(-8); // tolera a diferença do 9º dígito em números brasileiros
        const { data: est } = await admin
          .from("establishments")
          .select("id, lead_status")
          .eq("user_id", userId)
          .or(`whatsapp_e164.like.%${tail},phone_e164.like.%${tail}`)
          .limit(1)
          .maybeSingle();
        if (!est) continue;
        await admin.from("interactions").insert({ user_id: userId, establishment_id: est.id, kind: "whatsapp", direction: "in", status: "received", to_address: `+${from}`, body: text, external_id: m.id });
        if (STOP_WORDS.test(text)) {
          await admin.from("opt_outs").upsert({ user_id: userId, kind: "phone", value: `+${from}`, reason: "Pediu para sair (WhatsApp)" }, { onConflict: "user_id,kind,value" });
          await admin.from("establishments").update({ lead_status: "nao_interessado" }).eq("id", est.id);
        } else if (["novo", "em_analise", "contato_preparado", "contatado"].includes(est.lead_status)) {
          await admin.from("establishments").update({ lead_status: "respondeu", in_leads: true }).eq("id", est.id);
        }
      }
    }
  }
  return NextResponse.json({ ok: true });
}
