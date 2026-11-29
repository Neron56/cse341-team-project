
import Trip from './schemas/trips.js';
import { buildPaginationMetadata } from '../includes/pagination.js';

export async function getTripById(id) {
  return Trip.findOne({ id }).lean();
}

export async function getAllTrips() {
  return Trip.find({}).lean();
}

export async function getPaginatedTrips({ page = 1, limit = 10, filter = {} } = {}) {
  const skip = (page - 1) * limit;
  const [data, total] = await Promise.all([
    Trip.find(filter)
      .sort({ name: 1, id: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Trip.countDocuments(filter),
  ]);

  return {
    data,
    pagination: buildPaginationMetadata({ page, limit, total }),
  };
}
