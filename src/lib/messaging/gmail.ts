export const GMAIL_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.send"];

export interface GmailCreds {
  refreshToken: string;
  email: string;
}

export function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
export const gmailRedirectUri = () => `${appUrl()}/api/integrations/gmail/callback`;

export function gmailConfigured() {
  return !!(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET);
}

export function buildAuthUrl(state: string) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!,
    redirect_uri: gmailRedirectUri(),
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(params: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_OAUTH_CLIENT_ID!, client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET!, ...params }),
  });
  const j = (await res.json()) as Record<string, any>;
  if (!res.ok) throw new Error(j.error_description ?? j.error ?? "Falha na autenticação com o Google");
  return j;
}

export async function exchangeCode(code: string) {
  const j = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: gmailRedirectUri() });
  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${j.access_token}` } }).then((r) => r.json());
  if (!j.refresh_token) throw new Error("O Google não retornou permissão offline. Revogue o acesso em myaccount.google.com/permissions e conecte novamente.");
  if (!String(j.scope ?? "").includes("gmail.send")) throw new Error("A permissão de envio de e-mails não foi concedida.");
  return { refreshToken: j.refresh_token as string, email: info.email as string };
}

export async function accessToken(creds: GmailCreds) {
  const j = await tokenRequest({ refresh_token: creds.refreshToken, grant_type: "refresh_token" });
  return j.access_token as string;
}

export async function verifyGmail(creds: GmailCreds) {
  const token = await accessToken(creds);
  const r = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error("Não foi possível validar a conta Google");
  return (await r.json()).email as string;
}

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
const encHeader = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${b64(s)}?=`);

export function buildMime(opts: { from: string; fromName?: string; to: string; subject: string; body: string }) {
  const from = opts.fromName ? `${encHeader(opts.fromName)} <${opts.from}>` : opts.from;
  const lines = [
    `From: ${from}`,
    `To: ${opts.to}`,
    `Subject: ${encHeader(opts.subject)}`,
    `List-Unsubscribe: <mailto:${opts.from}?subject=sair>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    (b64(opts.body).match(/.{1,76}/g) ?? []).join("\r\n"),
  ];
  return Buffer.from(lines.join("\r\n")).toString("base64url");
}

export async function sendGmail(creds: GmailCreds, opts: { to: string; subject: string; body: string; fromName?: string }) {
  if (/[\r\n]/.test(opts.to + opts.subject)) throw new Error("Cabeçalho inválido");
  const token = await accessToken(creds);
  const raw = buildMime({ from: creds.email, ...opts });
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ raw }),
  });
  const j = (await res.json()) as Record<string, any>;
  if (!res.ok) throw new Error(j.error?.message ?? `Gmail HTTP ${res.status}`);
  return j.id as string;
}
