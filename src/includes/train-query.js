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
    if (!['page', 'limit'].includes(field)) {
      throw new TrainQueryError(field, 'Unsupported query parameter.');
    }
  }
  const page = positiveInteger(query.page, 'page', 1);
  const limit = positiveInteger(query.limit, 'limit', 10, 50);
  if (!Number.isSafeInteger((page - 1) * limit)) {
    throw new TrainQueryError('page', 'The requested page offset is too large.');
  }
  return { page, limit };
};
