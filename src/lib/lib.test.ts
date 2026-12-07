import { describe, expect, it, beforeAll } from "vitest";
import { randomBytes } from "node:crypto";
import { decryptJson, encryptJson } from "./crypto";
import { buildMime } from "./messaging/gmail";
import { buildDraft } from "./messaging/templates";
import { fetchPage } from "./radar/safe-fetch";
import type { UserSettings } from "./types";

beforeAll(() => {
  process.env.ENCRYPTION_KEY = randomBytes(32).toString("base64");
});

const settings = { sender_name: "Fernando", sender_company: "", whatsapp_body_template: "", email_subject_template: "", email_body_template: "", optout_footer: 'Responda "sair" para não receber mais.' } as UserSettings;
const est = { name: "Padaria Boa Massa", niche: "Padarias", city: "Campinas", site_status: "possibly_no_site", confidence: 50, instagram: "https://instagram.com/x", facebook: null, detected_site: null, other_socials: [] } as any;

describe("crypto", () => {
  it("round-trip e adulteração detectada", () => {
    const c = encryptJson({ t: "segredo" });
    expect(c).not.toContain("segredo");
    expect(decryptJson<{ t: string }>(c).t).toBe("segredo");
    const parts = c.split(".");
    parts[3] = Buffer.from("x" + parts[3]).toString("base64url");
    expect(() => decryptJson(parts.join("."))).toThrow();
  });
});

describe("gmail MIME", () => {
  it("codifica assunto/corpo UTF-8 e gera base64url", () => {
    const raw = buildMime({ from: "a@gmail.com", to: "b@x.com", subject: "Olá, presença digital — ótima", body: "Olá!\nAção" });
    const text = Buffer.from(raw, "base64url").toString();
    expect(text).toContain("Subject: =?UTF-8?B?");
    expect(text).toContain("Content-Transfer-Encoding: base64");
    expect(raw).not.toMatch(/[+/=]/);
  });
});

describe("mensagens", () => {
  it("não afirma ausência de site quando não confirmado", () => {
    const d = buildDraft("whatsapp", est, settings);
    expect(d.body).not.toMatch(/não identifiquei um site próprio da empresa/);
    expect(d.body).toContain("Padaria Boa Massa");
    expect(d.warnings.join(" ")).toMatch(/NÃO está confirmada/);
  });
  it("afirma quando confirmado e inclui descadastro no e-mail", () => {
    const d = buildDraft("email", { ...est, site_status: "confirmed_no_site" }, settings);
    expect(d.body).toMatch(/não identifiquei um site próprio/);
    expect(d.body).toContain("sair");
    expect(d.subject).toContain("Padaria Boa Massa");
  });
});

describe("safeFetch (SSRF)", () => {
  it("bloqueia destinos internos", async () => {
    expect(await fetchPage("http://127.0.0.1:3000/")).toBeNull();
    expect(await fetchPage("http://169.254.169.254/latest/meta-data/")).toBeNull();
    expect(await fetchPage("http://localhost/")).toBeNull();
    expect(await fetchPage("file:///etc/passwd")).toBeNull();
  });
});
