export type HostKind = "social" | "directory" | "site";

const SOCIAL: Record<string, string> = {
  "instagram.com": "instagram",
  "facebook.com": "facebook",
  "fb.com": "facebook",
  "fb.me": "facebook",
  "m.facebook.com": "facebook",
  "tiktok.com": "tiktok",
  "youtube.com": "youtube",
  "youtu.be": "youtube",
  "twitter.com": "x",
  "x.com": "x",
  "linkedin.com": "linkedin",
  "pinterest.com": "pinterest",
  "wa.me": "whatsapp",
  "whatsapp.com": "whatsapp",
  "api.whatsapp.com": "whatsapp",
  "linktr.ee": "linktree",
  "beacons.ai": "linktree",
  "bio.link": "linktree",
  "linkin.bio": "linktree",
  "taplink.cc": "linktree",
};

/** Diretórios, marketplaces e agregadores: aparecem nos resultados mas NÃO são site próprio da empresa. */
const DIRECTORY = [
  "google.com", "google.com.br", "goo.gl", "maps.app.goo.gl", "business.site", "g.page",
  "tripadvisor.com", "tripadvisor.com.br", "yelp.com", "foursquare.com", "ifood.com.br", "rappi.com.br", "99food.com.br",
  "guiamais.com.br", "telelistas.net", "apontador.com.br", "solutudo.com.br", "cylex.com.br", "hagah.com.br", "yellowpages.com",
  "cnpj.biz", "cnpja.com", "casadosdados.com.br", "econodata.com.br", "empresas.serasaexperian.com.br", "cnpj.info", "consultasocio.com",
  "listamais.com.br", "infoplanet.com.br", "empresaqui.com.br", "mapacnpj.com.br", "transparencia.cc", "informecadastral.com.br",
  "doctoralia.com.br", "doctoralia.com", "boaconsulta.com", "dentalspeed.com", "topdentistas.com.br", "docplanner.com",
  "booking.com", "airbnb.com.br", "airbnb.com", "decolar.com", "hoteis.com", "expedia.com.br", "trivago.com.br", "kayak.com.br",
  "mercadolivre.com.br", "olx.com.br", "shopee.com.br", "amazon.com.br", "getninjas.com.br", "habitissimo.com.br", "triider.com.br",
  "reclameaqui.com.br", "jusbrasil.com.br", "oab.org.br", "vivareal.com.br", "zapimoveis.com.br", "quintoandar.com.br", "wikipedia.org",
  "wikidata.org", "gympass.com", "wellhub.com", "tudogostoso.com.br", "restaurantguru.com", "pagina.com", "glassdoor.com.br", "indeed.com",
  "petlove.com.br", "cobasi.com.br", "uber.com", "waze.com", "bing.com", "yahoo.com", "duckduckgo.com", "tiktok.com", "kwai.com",
];

function hostOf(url: string) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function matches(host: string, list: string[]) {
  return list.some((d) => host === d || host.endsWith("." + d));
}

export function socialNetwork(url: string): string | null {
  const h = hostOf(url);
  for (const d of Object.keys(SOCIAL)) {
    if (d && (h === d || h.endsWith("." + d))) return SOCIAL[d];
  }
  return null;
}

export function hostKind(url: string): HostKind {
  const h = hostOf(url);
  if (!h) return "directory";
  if (socialNetwork(url)) return "social";
  if (matches(h, DIRECTORY)) return "directory";
  return "site";
}

export { hostOf };

/** Perfil/handle em redes sociais (primeiro segmento do path), ignorando páginas genéricas. */
export function socialHandle(url: string): string | null {
  try {
    const u = new URL(url);
    const seg = u.pathname.split("/").filter(Boolean)[0];
    if (!seg) return null;
    if (["p", "reel", "reels", "explore", "stories", "tv", "watch", "groups", "events", "photo", "share", "sharer", "hashtag", "pages", "public", "login", "policies"].includes(seg.toLowerCase())) return null;
    return seg;
  } catch {
    return null;
  }
}

export function rootUrl(url: string) {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host}/`;
  } catch {
    return url;
  }
}
