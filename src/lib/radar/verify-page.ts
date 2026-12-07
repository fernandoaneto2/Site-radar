import { normalizeText } from "../utils";
import { digits } from "./phone";

const STOP = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em", "ltda", "me", "eireli", "epp", "sa", "the", "and", "&", "cia", "comercio", "servicos"]);

export function nameTokens(name: string) {
  return normalizeText(name)
    .split(" ")
    .filter((t) => t.length >= 3 && !STOP.has(t));
}

/** Fração (0–1) dos termos significativos do nome presentes no texto. */
export function nameMatchRatio(name: string, text: string) {
  const tokens = nameTokens(name);
  if (!tokens.length) return 0;
  const hay = " " + normalizeText(text) + " ";
  return tokens.filter((t) => hay.includes(t)).length / tokens.length;
}

export function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
}

export function extractEmails(text: string): string[] {
  const found = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}/g) ?? [];
  return [...new Set(found.map((e) => e.toLowerCase()))].filter(
    (e) => !/\.(png|jpe?g|gif|webp|svg)$/.test(e) && !/(sentry|wixpress|example|domain)\./.test(e),
  );
}

export interface PageVerification {
  reachable: boolean;
  score: number; // 0–100
  strong: boolean;
  signals: string[];
  emails: string[];
}

export interface BusinessRef {
  name: string;
  city: string | null;
  address: string | null;
  phone: string | null; // qualquer formato
}

/** Pontua o quanto uma página pertence ao estabelecimento: nome, telefone, endereço, cidade e domínio. */
export function verifyPage(biz: BusinessRef, html: string | null, finalUrl: string): PageVerification {
  if (!html) return { reachable: false, score: 0, strong: false, signals: ["Página não pôde ser acessada"], emails: [] };
  const text = stripHtml(html);
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "") + " " + (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? "");
  const signals: string[] = [];
  let score = 0;

  const ratio = nameMatchRatio(biz.name, text);
  if (ratio >= 0.99) {
    score += 40;
    signals.push("Nome comercial completo encontrado na página");
  } else if (ratio >= 0.6) {
    score += 25;
    signals.push("Nome comercial parcialmente encontrado na página");
  }
  if (ratio >= 0.6 && nameMatchRatio(biz.name, title) >= 0.6) {
    score += 10;
    signals.push("Nome aparece no título da página");
  }

  const host = (() => {
    try {
      return new URL(finalUrl).hostname.replace(/^www\./, "");
    } catch {
      return "";
    }
  })();
  const compactHost = normalizeText(host).replace(/\s/g, "");
  const toks = nameTokens(biz.name);
  if (toks.length && toks.filter((t) => compactHost.includes(t)).length / toks.length >= 0.6) {
    score += 10;
    signals.push("Domínio contém o nome da empresa");
  }

  let corroborated = false;
  const phone = digits(biz.phone);
  if (phone.length >= 8) {
    const tail = phone.slice(-8);
    if (digits(html).includes(tail)) {
      score += 35;
      corroborated = true;
      signals.push("Telefone do estabelecimento encontrado na página");
    }
  }
  if (biz.address) {
    const street = normalizeText(biz.address.split(",")[0] ?? "");
    const num = biz.address.match(/,\s*(\d+)/)?.[1];
    const hay = normalizeText(text);
    if (street.length > 6 && hay.includes(street)) {
      score += num && hay.includes(` ${num} `) ? 25 : 15;
      corroborated = true;
      signals.push("Endereço do estabelecimento encontrado na página");
    }
  }
  if (biz.city && normalizeText(text).includes(normalizeText(biz.city))) {
    score += 5;
    corroborated = true;
    signals.push(`Cidade (${biz.city}) mencionada na página`);
  }

  score = Math.min(100, score);
  return {
    reachable: true,
    score,
    strong: score >= 60 && ratio >= 0.6 && corroborated,
    signals,
    emails: extractEmails(html.replace(/mailto:/gi, " ")).slice(0, 3),
  };
}
