export const NICHES = [
  { id: "restaurantes", label: "Restaurantes", query: "restaurantes" },
  { id: "pizzarias", label: "Pizzarias", query: "pizzarias" },
  { id: "cafeterias", label: "Cafeterias", query: "cafeterias" },
  { id: "padarias", label: "Padarias", query: "padarias" },
  { id: "odonto", label: "Clínicas odontológicas", query: "clínicas odontológicas" },
  { id: "medicas", label: "Clínicas médicas", query: "clínicas médicas" },
  { id: "veterinarias", label: "Clínicas veterinárias", query: "clínicas veterinárias" },
  { id: "advocacia", label: "Escritórios de advocacia", query: "escritórios de advocacia" },
  { id: "arquitetura", label: "Escritórios de arquitetura", query: "escritórios de arquitetura" },
  { id: "engenharia", label: "Engenharias", query: "empresas de engenharia" },
  { id: "academias", label: "Academias", query: "academias" },
  { id: "saloes", label: "Salões de beleza", query: "salões de beleza" },
  { id: "barbearias", label: "Barbearias", query: "barbearias" },
  { id: "oficinas", label: "Oficinas mecânicas", query: "oficinas mecânicas" },
  { id: "roupas", label: "Lojas de roupas", query: "lojas de roupas" },
  { id: "imobiliarias", label: "Imobiliárias", query: "imobiliárias" },
  { id: "hoteis", label: "Hotéis e pousadas", query: "hotéis e pousadas" },
  { id: "petshops", label: "Pet shops", query: "pet shops" },
  { id: "escolas", label: "Escolas e cursos", query: "escolas e cursos" },
  { id: "servicos", label: "Empresas de serviços", query: "empresas de serviços" },
  { id: "outros", label: "Outros estabelecimentos", query: "comércio local" },
] as const;

export type NicheDef = (typeof NICHES)[number];

export const SITE_STATUS = {
  confirmed_no_site: { label: "Sem site confirmado", tone: "ok" },
  possibly_no_site: { label: "Possivelmente sem site", tone: "warn" },
  has_site: { label: "Possui site", tone: "info" },
  unverifiable: { label: "Não foi possível verificar", tone: "muted" },
  unverified: { label: "Aguardando análise", tone: "muted" },
} as const;
export type SiteStatus = keyof typeof SITE_STATUS;

export const LEAD_STATUS = {
  novo: "Novo",
  em_analise: "Em análise",
  contato_preparado: "Contato preparado",
  contatado: "Contatado",
  respondeu: "Respondeu",
  em_negociacao: "Em negociação",
  convertido: "Convertido",
  nao_interessado: "Não interessado",
} as const;
export type LeadStatus = keyof typeof LEAD_STATUS;

export const COUNTRIES = [
  { code: "BR", name: "Brasil" },
  { code: "PT", name: "Portugal" },
  { code: "US", name: "Estados Unidos" },
  { code: "AR", name: "Argentina" },
  { code: "CL", name: "Chile" },
  { code: "UY", name: "Uruguai" },
  { code: "MX", name: "México" },
  { code: "ES", name: "Espanha" },
];

export const BR_STATES = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];
