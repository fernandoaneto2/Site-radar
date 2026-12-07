import type { LeadStatus, SiteStatus } from "./constants";

export interface Evidence {
  kind: "places" | "search" | "page" | "social" | "info";
  text: string;
  url?: string;
  /** a favor (+) ou contra (-) a existência de site */
  supports?: "has_site" | "no_site" | "neutral";
}

export interface Establishment {
  id: string;
  user_id: string;
  place_id: string;
  name: string;
  niche: string;
  address: string | null;
  city: string | null;
  state: string | null;
  neighborhood: string | null;
  country: string | null;
  phone: string | null;
  phone_e164: string | null;
  whatsapp_e164: string | null;
  email: string | null;
  instagram: string | null;
  facebook: string | null;
  other_socials: { network: string; url: string }[];
  maps_url: string | null;
  rating: number | null;
  rating_count: number | null;
  maps_website: string | null;
  site_status: SiteStatus;
  confidence: number;
  detected_site: string | null;
  evidence: Evidence[];
  sources: { label: string; url?: string }[];
  verified_at: string | null;
  in_leads: boolean;
  lead_status: LeadStatus;
  favorite: boolean;
  excluded: boolean;
  notes: string;
  discovered_at: string;
  updated_at: string;
}

export interface Interaction {
  id: string;
  establishment_id: string;
  kind: "whatsapp" | "email" | "note" | "status_change" | "call_note";
  direction: "out" | "in" | "internal";
  status: "recorded" | "sent" | "delivered" | "read" | "failed" | "received";
  to_address: string | null;
  subject: string | null;
  body: string | null;
  error: string | null;
  created_at: string;
}

export interface SearchParams {
  country: string;
  state: string;
  city: string;
  neighborhood: string;
  scope: "neighborhood" | "city" | "state";
  niches: { id: string; label: string; query: string }[];
  perNiche: number;
}

export interface SearchRow {
  id: string;
  params: SearchParams;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  phase: string | null;
  found: number;
  analyzed: number;
  opportunities: number;
  new_count: number;
  duplicates: number;
  places_requests: number;
  search_queries: number;
  error: string | null;
  created_at: string;
  finished_at: string | null;
}

export interface UserSettings {
  user_id: string;
  sender_name: string;
  sender_company: string;
  whatsapp_template_name: string;
  whatsapp_template_lang: string;
  whatsapp_template_params: number;
  whatsapp_body_template: string;
  email_subject_template: string;
  email_body_template: string;
  optout_footer: string;
  max_places_requests_per_day: number;
  max_search_queries_per_day: number;
  max_results_per_niche: number;
  revalidate_after_days: number;
}
