import type { CityId, VenueCandidate } from '../contracts/midspot';

const REAL_PLACE_ID_RE = /^(?:ChIJ|Ei|GhIJ)[A-Za-z0-9_-]{10,}$/;
const FAKE_CID_RE = /[?&]cid=\d{1,8}(?:&|$)/;
const OFFICIAL_MAPS_HOST_RE = /^https:\/\/(?:maps\.google\.com\/|(?:www\.)?google\.com\/maps\/|maps\.app\.goo\.gl\/)/i;

/** Returns true only for genuine Google Place IDs (never mock-* placeholders). */
export function isRealGooglePlaceId(placeId: string): boolean {
  return REAL_PLACE_ID_RE.test(placeId.trim());
}

/** Returns true for real Google Maps place URLs while rejecting synthetic short ?cid= placeholders. */
export function isValidOfficialMapsUri(uri: string | undefined): boolean {
  const trimmed = uri?.trim() ?? '';
  if (!trimmed || !OFFICIAL_MAPS_HOST_RE.test(trimmed)) return false;
  return !FAKE_CID_RE.test(trimmed);
}

/** Formats a clean street address query for the selected city, falling back to lat,lng. */
export function buildAddressQuery(
  venue: Pick<VenueCandidate, 'lat' | 'lng' | 'shortAddress'>,
  city: CityId,
): string {
  const cityLabel = city === 'hcmc' ? 'TP.HCM' : 'Hà Nội';
  const addr = venue.shortAddress.trim();
  return addr ? `${addr}, ${cityLabel}` : `${venue.lat},${venue.lng}`;
}

/** Builds an accurate outbound Google Maps place link for real Places Pro results or mock addresses. */
export function buildPlaceMapsUrl(
  venue: Pick<VenueCandidate, 'lat' | 'lng' | 'placeId' | 'name' | 'shortAddress' | 'googleMapsUri'>,
  city: CityId,
): string {
  if (isValidOfficialMapsUri(venue.googleMapsUri)) {
    return venue.googleMapsUri.trim();
  }
  const params = new URLSearchParams({ api: '1' });
  if (isRealGooglePlaceId(venue.placeId)) {
    params.set('query', `${venue.name}, ${venue.shortAddress}`);
    params.set('query_place_id', venue.placeId.trim());
  } else {
    params.set('query', buildAddressQuery(venue, city));
  }
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

/** Builds an accurate outbound Google Maps driving-directions link without synthetic place IDs. */
export function buildDirectionsMapsUrl(
  venue: Pick<VenueCandidate, 'lat' | 'lng' | 'placeId' | 'shortAddress'>,
  city: CityId,
): string {
  const params = new URLSearchParams({ api: '1' });
  if (isRealGooglePlaceId(venue.placeId)) {
    params.set('destination', `${venue.lat},${venue.lng}`);
    params.set('destination_place_id', venue.placeId.trim());
  } else {
    params.set('destination', buildAddressQuery(venue, city));
  }
  params.set('travelmode', 'driving');
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
