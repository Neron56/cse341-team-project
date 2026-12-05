export class TrainQueryError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

const positiveInteger = (value, field, fallback, maximum = Number.MAX_SAFE_INTEGER) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    throw new TrainQueryError(field, `${field} must be a positive integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    throw new TrainQueryError(field, `${field} must not exceed ${maximum}.`);
  }
  return parsed;
};

export const parseTrainQuery = (query) => {
  for (const field of Object.keys(query)) {
    if (!['page', 'limit', 'q', 'powerSource', 'sort', 'order'].includes(field)) {
      throw new TrainQueryError(field, 'Unsupported query parameter.');
    }
  }
  const page = positiveInteger(query.page, 'page', 1);
  const limit = positiveInteger(query.limit, 'limit', 10, 50);
  if (!Number.isSafeInteger((page - 1) * limit)) {
    throw new TrainQueryError('page', 'The requested page offset is too large.');
  }
  const singleString = (field, fallback) => {
    const value = query[field];
    if (value === undefined) return fallback;
    if (typeof value !== 'string' || !value.trim()) {
      throw new TrainQueryError(field, `${field} must be a single nonempty string.`);
    }
    return value.trim();
  };
  const q = singleString('q', null);
  const powerSource = singleString('powerSource', null);
  const sort = singleString('sort', 'name');
  const order = singleString('order', 'asc');
  if (q !== null && q.length > 100) {
    throw new TrainQueryError('q', 'Search text must be at most 100 characters.');
  }
  if (powerSource !== null && !['Electric', 'Diesel', 'Steam'].includes(powerSource)) {
    throw new TrainQueryError('powerSource', 'powerSource must be Electric, Diesel or Steam.');
  }
  if (!['name', 'capacity', 'maxSpeedKmh'].includes(sort)) {
    throw new TrainQueryError('sort', 'sort must be name, capacity or maxSpeedKmh.');
  }
  if (!['asc', 'desc'].includes(order)) {
    throw new TrainQueryError('order', 'order must be asc or desc.');
  }
  return { page, limit, q, powerSource, sort, order };
};
