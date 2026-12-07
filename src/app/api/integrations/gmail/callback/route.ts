import { NextResponse, type NextRequest } from "next/server";
import { logActivity, requireUser } from "@/lib/api";
import { encryptJson } from "@/lib/crypto";
import { appUrl, exchangeCode } from "@/lib/messaging/gmail";

export async function GET(req: NextRequest) {
  const r = await requireUser();
  if ("error" in r) return NextResponse.redirect(`${appUrl()}/login`);
  const back = (q: string) => {
    const res = NextResponse.redirect(`${appUrl()}/integracoes?${q}`);
    res.cookies.delete({ name: "gmail_oauth_state", path: "/api/integrations/gmail" });
    return res;
  };
  const p = req.nextUrl.searchParams;
  if (p.get("error")) return back("erro=acesso_negado");
  const state = p.get("state");
  const code = p.get("code");
  if (!state || !code || state !== req.cookies.get("gmail_oauth_state")?.value) return back("erro=estado_invalido"); // proteção CSRF
  try {
    const { refreshToken, email } = await exchangeCode(code);
    const { error } = await r.supabase.from("integrations").upsert(
      {
        user_id: r.user.id,
        provider: "gmail",
        status: "connected",
        display: email,
        encrypted_credentials: encryptJson({ refreshToken, email }),
        meta: {},
        last_verified_at: new Date().toISOString(),
        last_error: null,
      },
      { onConflict: "user_id,provider" },
    );
    if (error) throw new Error(error.message);
    await logActivity(r.supabase, r.user.id, "integration.connected", "integration", "gmail");
    return back("gmail=ok");
  } catch (e) {
    return back(`erro=${encodeURIComponent((e as Error).message.slice(0, 160))}`);
  }
}
