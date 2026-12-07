import type { Establishment, UserSettings } from "../types";

type Ctx = Pick<Establishment, "name" | "niche" | "city" | "site_status" | "confidence" | "instagram" | "facebook" | "detected_site" | "other_socials">;

/** Frase sobre o site, SEM afirmar ausência quando isso não está confirmado. */
function siteObservation(e: Ctx, channel: "whatsapp" | "email") {
  const hasSocial = !!(e.instagram || e.facebook || e.other_socials?.length);
  switch (e.site_status) {
    case "confirmed_no_site":
      return hasSocial
        ? "Percebi que vocês têm presença nas redes sociais, mas não identifiquei um site próprio da empresa."
        : "Pesquisei e não identifiquei um site próprio da empresa.";
    case "possibly_no_site":
      return hasSocial
        ? "Vi a presença de vocês nas redes sociais e não localizei com facilidade um site próprio — se já existir, me desculpe por não ter encontrado."
        : "Pesquisei por vocês e não localizei com facilidade um site próprio — se já existir, me desculpe por não ter encontrado.";
    case "has_site":
      return channel === "whatsapp"
        ? "Vi o site de vocês e identifiquei oportunidades de melhoria para atrair mais clientes."
        : "Vi o site atual de vocês e identifiquei oportunidades de modernizá-lo para atrair mais clientes.";
    default:
      return "Encontrei a empresa de vocês pela internet e vi uma possível oportunidade de fortalecer a presença digital.";
  }
}

const BENEFIT: [RegExp, string][] = [
  [/restaurante|pizzaria|cafeteria|padaria|lanchonete|bar/i, "apresentar o cardápio, mostrar o ambiente e facilitar pedidos e reservas"],
  [/odont|médic|medic|clínica|clinica|veterin/i, "apresentar a equipe e os tratamentos, transmitir confiança e facilitar o agendamento de consultas"],
  [/advoc|arquitet|engenhar/i, "apresentar áreas de atuação e projetos, reforçar a credibilidade e facilitar o primeiro contato"],
  [/academia|studio|pilates/i, "apresentar planos e modalidades e facilitar a matrícula de novos alunos"],
  [/salão|salao|barbearia|beleza|estética|estetica/i, "apresentar serviços e valores, mostrar trabalhos e facilitar o agendamento"],
  [/oficina|mecânic|mecanic|auto/i, "apresentar serviços, gerar confiança e facilitar pedidos de orçamento"],
  [/loja|roupas|pet/i, "mostrar produtos e novidades e facilitar o contato e a compra"],
  [/imobili/i, "apresentar imóveis e facilitar o contato de interessados"],
  [/hotel|pousada/i, "apresentar acomodações e facilitar reservas diretas"],
  [/escola|curso/i, "apresentar cursos e metodologia e facilitar matrículas"],
];

function benefit(niche: string) {
  return BENEFIT.find(([re]) => re.test(niche))?.[1] ?? "apresentar seus serviços, transmitir profissionalismo e facilitar o contato com clientes";
}

export function fill(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

function vars(e: Ctx, s: Pick<UserSettings, "sender_name" | "sender_company">, channel: "whatsapp" | "email") {
  return {
    nome: e.name,
    nicho: e.niche.toLowerCase(),
    cidade: e.city ?? "",
    remetente: s.sender_name,
    empresa: s.sender_company,
    observacao_site: siteObservation(e, channel),
    beneficio: benefit(e.niche),
    assinatura: s.sender_company ? `${s.sender_name} — ${s.sender_company}` : s.sender_name,
  };
}

export const DEFAULT_WHATSAPP = `Olá, tudo bem? Meu nome é {{remetente}} e trabalho com desenvolvimento de sites profissionais para empresas.

Estava conhecendo alguns estabelecimentos da região e encontrei o {{nome}}. {{observacao_site}}

Trabalho desenvolvendo sites que ajudam negócios a {{beneficio}}.

Gostaria de apresentar uma ideia de como isso poderia funcionar para vocês. Teria interesse em conhecer?`;

export const DEFAULT_EMAIL_SUBJECT = "Uma oportunidade para fortalecer a presença digital da {{nome}}";

export const DEFAULT_EMAIL_BODY = `Olá, equipe da {{nome}}.

Meu nome é {{remetente}} e trabalho com desenvolvimento de soluções web para empresas.

Ao pesquisar estabelecimentos do segmento de {{nicho}}, encontrei a empresa de vocês. {{observacao_site}}

A proposta seria desenvolver uma página profissional para {{beneficio}}.

Gostaria de conversar brevemente e apresentar algumas possibilidades.

Fico à disposição!
{{assinatura}}`;

export interface Draft {
  channel: "whatsapp" | "email";
  subject?: string;
  body: string;
  warnings: string[];
}

export function buildDraft(channel: "whatsapp" | "email", e: Ctx, s: UserSettings): Draft {
  const v = vars(e, s, channel);
  const warnings: string[] = [];
  if (!s.sender_name.trim()) warnings.push("Defina seu nome em Configurações para personalizar a assinatura.");
  if (e.site_status !== "confirmed_no_site") warnings.push("A ausência de site NÃO está confirmada para este estabelecimento; a mensagem foi redigida sem afirmar isso.");
  const footer = s.optout_footer?.trim();
  if (channel === "whatsapp") {
    const body = fill(s.whatsapp_body_template || DEFAULT_WHATSAPP, v);
    return { channel, body, warnings };
  }
  const body = fill(s.email_body_template || DEFAULT_EMAIL_BODY, v) + (footer ? `\n\n--\n${footer}` : "");
  return { channel, subject: fill(s.email_subject_template || DEFAULT_EMAIL_SUBJECT, v), body, warnings };
}
