import { sleep } from "../utils";

const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";

const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.addressComponents",
  "places.location",
  "places.nationalPhoneNumber",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.googleMapsUri",
  "places.primaryTypeDisplayName",
  "places.businessStatus",
  "places.rating",
  "places.userRatingCount",
  "nextPageToken",
].join(",");

export interface PlaceResult {
  placeId: string;
  name: string;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  lat: number | null;
  lng: number | null;
  nationalPhone: string | null;
  intlPhone: string | null;
  website: string | null;
  mapsUrl: string | null;
  category: string | null;
  rating: number | null;
  ratingCount: number | null;
  businessStatus: string | null;
}

export class PlacesError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}

interface RawPlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  addressComponents?: { longText: string; shortText: string; types: string[] }[];
  location?: { latitude: number; longitude: number };
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  googleMapsUri?: string;
  primaryTypeDisplayName?: { text: string };
  businessStatus?: string;
  rating?: number;
  userRatingCount?: number;
}

function comp(p: RawPlace, ...types: string[]) {
  for (const t of types) {
    const c = p.addressComponents?.find((c) => c.types.includes(t));
    if (c) return c;
  }
  return undefined;
}

export function mapPlace(p: RawPlace): PlaceResult {
  return {
    placeId: p.id,
    name: p.displayName?.text ?? "",
    address: p.formattedAddress ?? null,
    neighborhood: comp(p, "sublocality_level_1", "sublocality", "neighborhood")?.longText ?? null,
    city: comp(p, "administrative_area_level_2", "locality")?.longText ?? null,
    state: comp(p, "administrative_area_level_1")?.shortText ?? null,
    country: comp(p, "country")?.shortText ?? null,
    lat: p.location?.latitude ?? null,
    lng: p.location?.longitude ?? null,
    nationalPhone: p.nationalPhoneNumber ?? null,
    intlPhone: p.internationalPhoneNumber ?? null,
    website: p.websiteUri ?? null,
    mapsUrl: p.googleMapsUri ?? null,
    category: p.primaryTypeDisplayName?.text ?? null,
    rating: p.rating ?? null,
    ratingCount: p.userRatingCount ?? null,
    businessStatus: p.businessStatus ?? null,
  };
}

/** Uma página (até 20) da Text Search da Places API (New). `onRequest` é chamado antes de cada chamada paga. */
export async function searchPlacesPage(opts: {
  query: string;
  regionCode: string;
  pageToken?: string;
}): Promise<{ places: PlaceResult[]; nextPageToken?: string }> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) throw new PlacesError("GOOGLE_PLACES_API_KEY não configurada");
  const body: Record<string, unknown> = {
    textQuery: opts.query,
    languageCode: "pt-BR",
    regionCode: opts.regionCode,
    pageSize: 20,
  };
  if (opts.pageToken) body.pageToken = opts.pageToken;

  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELD_MASK },
      body: JSON.stringify(body),
    });
    if (res.status === 429 || res.status >= 500) {
      await sleep(1000 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      const t = await res.text();
      let msg = t;
      try {
        msg = JSON.parse(t).error?.message ?? t;
      } catch {}
      throw new PlacesError(`Google Places: ${msg}`, res.status);
    }
    const json = (await res.json()) as { places?: RawPlace[]; nextPageToken?: string };
    return { places: (json.places ?? []).map(mapPlace), nextPageToken: json.nextPageToken };
  }
  throw new PlacesError("Google Places indisponível (limite de requisições). Tente novamente em instantes.", 429);
}
