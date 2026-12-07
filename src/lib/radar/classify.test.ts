import { describe, expect, it } from "vitest";
import { decide, type Facts } from "./classify";
import { hostKind } from "./domains";
import { verifyPage } from "./verify-page";
import { brMobile, toE164 } from "./phone";

const base: Facts = {
  mapsWebsite: null,
  searchState: "ok",
  queries: [],
  candidates: [],
  socials: [],
  directoryHits: [],
};

describe("decide", () => {
  it("Maps sem link e SEM pesquisa complementar nunca vira 'sem site confirmado'", () => {
    const d = decide({ ...base, searchState: "not_configured" });
    expect(d.status).toBe("possibly_no_site");
    expect(d.confidence).toBeLessThan(50);
  });

  it("Maps sem link + 2 pesquisas que acharam o negócio só em redes = sem site confirmado", () => {
    const d = decide({
      ...base,
      queries: [
        { q: "a", results: 8, matchedBusiness: true },
        { q: "b", results: 6, matchedBusiness: false },
      ],
      socials: [{ network: "instagram", url: "https://instagram.com/x" }],
    });
    expect(d.status).toBe("confirmed_no_site");
    expect(d.confidence).toBeGreaterThanOrEqual(70);
    expect(d.evidence.length).toBeGreaterThan(2);
  });

  it("pesquisas que não localizam o negócio = apenas 'possivelmente sem site'", () => {
    const d = decide({ ...base, queries: [{ q: "a", results: 5, matchedBusiness: false }, { q: "b", results: 5, matchedBusiness: false }] });
    expect(d.status).toBe("possibly_no_site");
  });

  it("falha na API de busca = não foi possível verificar", () => {
    expect(decide({ ...base, searchState: "failed", searchError: "x" }).status).toBe("unverifiable");
    expect(decide({ ...base, searchState: "limit_reached" }).status).toBe("unverifiable");
  });

  it("site no perfil do Google = possui site", () => {
    const d = decide({
      ...base,
      mapsWebsite: { url: "https://padariaboa.com.br", kind: "site" },
      candidates: [{ url: "https://padariaboa.com.br", origin: "maps", verification: { reachable: true, score: 80, strong: true, signals: ["ok"] } }],
    });
    expect(d.status).toBe("has_site");
    expect(d.detectedSite).toBe("https://padariaboa.com.br");
  });

  it("link do Maps que é Instagram não conta como site", () => {
    const d = decide({ ...base, mapsWebsite: { url: "https://instagram.com/x", kind: "social" }, searchState: "not_configured" });
    expect(d.status).toBe("possibly_no_site");
  });

  it("candidato ambíguo nunca vira sem site", () => {
    const d = decide({
      ...base,
      queries: [{ q: "a", results: 5, matchedBusiness: true }, { q: "b", results: 5, matchedBusiness: true }],
      candidates: [{ url: "https://x.com.br", origin: "search", verification: { reachable: true, score: 45, strong: false, signals: [] } }],
    });
    expect(d.status).toBe("unverifiable");
  });

  it("candidato forte da pesquisa = possui site", () => {
    const d = decide({
      ...base,
      candidates: [{ url: "https://x.com.br", origin: "search", verification: { reachable: true, score: 90, strong: true, signals: ["tel"] } }],
    });
    expect(d.status).toBe("has_site");
  });
});

describe("hostKind", () => {
  it("separa redes sociais, diretórios e sites", () => {
    expect(hostKind("https://www.instagram.com/padaria")).toBe("social");
    expect(hostKind("https://linktr.ee/padaria")).toBe("social");
    expect(hostKind("https://www.tripadvisor.com.br/x")).toBe("directory");
    expect(hostKind("https://padariaboa.com.br")).toBe("site");
  });
});

describe("verifyPage", () => {
  const biz = { name: "Padaria Boa Massa", city: "Campinas", address: "Rua das Flores, 120 - Centro", phone: "(19) 3234-5678" };
  it("pontua forte com nome + telefone", () => {
    const html = `<title>Padaria Boa Massa</title><body>Padaria Boa Massa em Campinas. Tel (19) 3234-5678</body>`;
    const v = verifyPage(biz, html, "https://boamassa.com.br");
    expect(v.strong).toBe(true);
  });
  it("página de outra empresa não é forte", () => {
    const v = verifyPage(biz, "<title>Auto Peças Silva</title><body>Peças</body>", "https://silva.com.br");
    expect(v.strong).toBe(false);
  });
  it("inacessível", () => {
    expect(verifyPage(biz, null, "https://x.com").reachable).toBe(false);
  });
});

describe("phone", () => {
  it("normaliza e detecta celular", () => {
    expect(toE164("+55 19 91234-5678")).toBe("+5519912345678");
    expect(toE164("(19) 3234-5678")).toBe("+551932345678");
    expect(brMobile("+5519912345678")).toBe("+5519912345678");
    expect(brMobile("+551932345678")).toBeNull();
  });
});
