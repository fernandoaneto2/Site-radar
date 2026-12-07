import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { requireUser } from "@/lib/api";
import { appUrl, buildAuthUrl, gmailConfigured } from "@/lib/messaging/gmail";

export async function GET() {
  const r = await requireUser();
  if ("error" in r) return r.error;
  if (!gmailConfigured()) return NextResponse.redirect(`${appUrl()}/integracoes?erro=gmail_nao_configurado`);
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(buildAuthUrl(state));
  res.cookies.set("gmail_oauth_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/api/integrations/gmail" });
  return res;
}
