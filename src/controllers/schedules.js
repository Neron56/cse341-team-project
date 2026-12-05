import {
  findAllSchedules,
  findScheduleById,
  findSchedulesByTripId
} from '../models/schedules.js';

const handleScheduleError = (res, error) => {
  console.error('Error fetching schedules:', error);
  return res.status(500).json({ error: 'Failed to fetch schedules' });
};

export async function getAllSchedules(req, res) {
  try {
    const schedules = await findAllSchedules();
    return res.status(200).json(schedules);
  } catch (error) {
    return handleScheduleError(res, error);
  }
}

export async function getScheduleById(req, res) {
  const idText = req.params.id;
  if (!/^\d+$/.test(idText)) {
    return res.status(400).json({ error: 'Schedule ID must be an integer' });
  }

  const id = Number(idText);
  if (!Number.isSafeInteger(id)) {
    return res.status(400).json({ error: 'Schedule ID must be an integer' });
  }

  try {
    const schedule = await findScheduleById(id);
    if (!schedule) {
      return res.status(404).json({ error: 'Schedule not found' });
    }
    return res.status(200).json(schedule);
  } catch (error) {
    return handleScheduleError(res, error);
  }
}

export async function getSchedulesByTripId(req, res) {
  try {
    const schedules = await findSchedulesByTripId(req.params.tripId);
    if (schedules === null) {
      return res.status(404).json({ error: 'Trip not found' });
    }
    return res.status(200).json(schedules);
  } catch (error) {
    return handleScheduleError(res, error);
  }
}

export async function getSchedulesByTripAndMonth(req, res) {
  const month = Number(req.query.month);
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return res.status(400).json({ error: 'month must be a number from 1 to 12' });
  }

  try {
    const schedules = await findSchedulesByTripId(req.params.tripId, month);
    if (schedules === null) {
      return res.status(404).json({ error: 'Trip not found' });
    }
    return res.status(200).json(schedules);
  } catch (error) {
    return handleScheduleError(res, error);
  }
}