import schedule from "./schemas/schedules.js";
import trip from "./schemas/trips.js";

export async function findAllSchedules() {
  return schedule.find({}).lean();
}

export async function findScheduleById(id) {
  return schedule.findOne({ id }).lean();
}

export async function findSchedulesByTripId(tripId, month) {
  const foundTrip = await trip.findOne({ id: tripId }).lean();

  if (!foundTrip) {
    return null;
  }

  if (month) {
    if (!foundTrip.operatingMonths.includes(Number(month))) {
      return [];
    }
  }

  return schedule.find({ tripId }).lean();
}