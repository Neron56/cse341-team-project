//src/models/trains.js. 
import Train from "./schemas/trains.js";

export async function getTrainById(id) {
  return Train.findOne({ id }).lean();
}

export async function getAllTrains() {
  return Train.find({}).lean();
}

export const getPaginatedTrains = async ({ page, limit, q, powerSource, sort, order }) => {
  const filter = {};
  if (q) filter.$text = { $search: q };
  if (powerSource) filter.powerSource = powerSource;
  const direction = order === 'desc' ? -1 : 1;
  const [data, totalItems] = await Promise.all([
    Train.find(filter)
      .select('_id id name operator imageUrl imageAlt type maxSpeedKmh capacity powerSource bestFor description')
      .sort({ [sort]: direction, _id: direction })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Train.countDocuments(filter)
  ]);
  const totalPages = Math.ceil(totalItems / limit);
  return {
    data,
    trains: data,
    query: { q, powerSource, sort, order },
    pagination: {
      page, limit, totalItems, totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && totalItems > 0
    }
  };
};
