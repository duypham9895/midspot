import {
  FORBIDDEN_ENTERPRISE_PLACE_FIELDS,
  LIMITS,
  PRO_ALLOWED_PLACE_FIELDS,
  type CityId,
  type OriginPoint,
  type VenueCandidate,
} from '../contracts/midspot.ts';
import { selectBoundaryOrigins } from './fairness.ts';

const PRO_FIELD_SET = new Set<string>(PRO_ALLOWED_PLACE_FIELDS);
const FORBIDDEN_FIELD_SET = new Set<string>(FORBIDDEN_ENTERPRISE_PLACE_FIELDS);

/**
 * Validates that Places X-Goog-FieldMask contains strictly $0 Pro-tier fields
 * and throws immediately on wildcards or Enterprise SKU fields.
 */
export function assertProFieldMask(fieldMask: string | readonly string[]): string {
  const rawTokens = Array.isArray(fieldMask)
    ? fieldMask
    : String(fieldMask).split(',');
  const tokens = rawTokens.map((token) => token.trim()).filter(Boolean);

  if (tokens.length === 0) {
    throw new Error('FIELD_MASK_VIOLATION: FieldMask cannot be empty');
  }

  const unique: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    if (token === '*' || token.includes('*')) {
      throw new Error(`FIELD_MASK_VIOLATION: Wildcard "${token}" is forbidden on shared Pro tier`);
    }
    if (FORBIDDEN_FIELD_SET.has(token)) {
      throw new Error(`FIELD_MASK_VIOLATION: Forbidden Enterprise field "${token}"`);
    }
    if (!PRO_FIELD_SET.has(token)) {
      throw new Error(`FIELD_MASK_VIOLATION: Non-Pro field "${token}" is not in allowlist`);
    }
    if (!seen.has(token)) {
      seen.add(token);
      unique.push(token);
    }
  }

  return unique.join(',');
}

/** Clamps Route Matrix requests to <= 5 boundary origins x <= 4 venues (<= 20 elements, TRAFFIC_UNAWARE). */
export function clampRouteMatrixBudget(
  origins: readonly OriginPoint[],
  venues: readonly VenueCandidate[],
  city: CityId,
) {
  const { selected, reducedFromCount } = selectBoundaryOrigins(
    origins,
    city,
    LIMITS.MAX_EXACT_ETA_ORIGINS,
  );
  const cappedVenues = venues.slice(0, LIMITS.MAX_EXACT_ETA_VENUES);
  const elementCount = selected.length * cappedVenues.length;

  if (elementCount > LIMITS.MAX_ROUTE_MATRIX_ELEMENTS) {
    throw new Error(
      `ROUTE_MATRIX_BUDGET_EXCEEDED: ${elementCount} > ${LIMITS.MAX_ROUTE_MATRIX_ELEMENTS}`,
    );
  }

  return {
    origins: selected,
    venues: cappedVenues,
    reducedFromCount,
    elementCount,
    travelMode: 'DRIVE' as const,
    routingPreference: 'TRAFFIC_UNAWARE' as const,
  };
}
