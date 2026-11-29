
import Trip from './schemas/trips.js';
import { buildPaginationMetadata } from '../includes/pagination.js';

export async function getTripById(id) {
  return Trip.findOne({ id }).lean();
}

export async function getAllTrips() {
  return Trip.find({}).lean();
}

export async function getPaginatedTrips({
  page = 1,
  limit = 10,
  filter = {},
  sort = 'name',
  order = 'asc',
} = {}) {
  const skip = (page - 1) * limit;
  const sortDirection = order === 'desc' ? -1 : 1;
  const [data, total] = await Promise.all([
    Trip.find(filter)
      .sort({ [sort]: sortDirection, id: sortDirection })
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
