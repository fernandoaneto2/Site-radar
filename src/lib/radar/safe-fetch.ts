import { lookup } from "node:dns/promises";
import net from "node:net";

/** Bloqueia destinos internos (SSRF): loopback, redes privadas, link-local, metadata de cloud. */
function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const v = ip.toLowerCase();
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v.startsWith("::ffff:10.") || v.startsWith("::ffff:192.168.");
}

async function assertPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol)) throw new Error("protocolo não permitido");
  if (url.port && !["80", "443", ""].includes(url.port)) throw new Error("porta não permitida");
  if (net.isIP(url.hostname)) {
    if (isPrivateIp(url.hostname)) throw new Error("endereço interno bloqueado");
    return;
  }
  const addrs = await lookup(url.hostname, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error("endereço interno bloqueado");
}

export interface FetchedPage {
  url: string;
  finalUrl: string;
  status: number;
  html: string;
}

/** Busca uma página pública (somente HTML, até ~600 KB, 3 redirecionamentos, 7 s). */
export async function fetchPage(rawUrl: string, timeoutMs = 7000): Promise<FetchedPage | null> {
  let current = new URL(rawUrl);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    for (let hop = 0; hop <= 3; hop++) {
      await assertPublic(current);
      const res = await fetch(current, {
        redirect: "manual",
        signal: ctrl.signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; SiteRadarBot/1.0; verificação de presença digital)",
          accept: "text/html,application/xhtml+xml",
          "accept-language": "pt-BR,pt;q=0.9",
        },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        current = new URL(res.headers.get("location")!, current);
        continue;
      }
      const type = res.headers.get("content-type") ?? "";
      if (!type.includes("html")) return { url: rawUrl, finalUrl: current.href, status: res.status, html: "" };
      const reader = res.body?.getReader();
      let html = "";
      let size = 0;
      const dec = new TextDecoder("utf-8", { fatal: false });
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        html += dec.decode(value, { stream: true });
        if (size > 600_000) {
          await reader.cancel();
          break;
        }
      }
      return { url: rawUrl, finalUrl: current.href, status: res.status, html };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
