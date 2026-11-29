import { PaginationValidationError } from './pagination.js';

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseTripQuery(query) {
  const q = getSingleString(query.q, 'q');
  const region = getSingleString(query.region, 'region');
  const season = getSingleString(query.season, 'season');
  const sort = getSingleString(query.sort, 'sort') ?? 'name';
  const order = getSingleString(query.order, 'order') ?? 'asc';

  if (q !== null && q.length > 100) {
    throw new PaginationValidationError('q must be 100 characters or fewer');
  }
  if (!['name', 'region'].includes(sort)) {
    throw new PaginationValidationError('sort must be name or region');
  }
  if (!['asc', 'desc'].includes(order)) {
    throw new PaginationValidationError('order must be asc or desc');
  }
  if (region !== null && !['central', 'northern', 'kansai', 'hokkaido'].includes(region)) {
    throw new PaginationValidationError('region is not allowed');
  }
  if (season !== null && !['spring', 'summer', 'autumn', 'winter'].includes(season)) {
    throw new PaginationValidationError('season is not allowed');
  }

  return { q, region, season, sort, order };
}

function getSingleString(value, name) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || value.length === 0) {
    throw new PaginationValidationError(`${name} must be a single non-empty string`);
  }
  return value.trim();
}

export function buildTripFilter({ q, region, season }) {
  const filter = {};
  if (q) {
    const escaped = escapeRegex(q);
    filter.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { description: { $regex: escaped, $options: 'i' } },
    ];
  }
  if (region) filter.region = region;
  if (season) filter.bestSeason = season;
  return filter;
}
