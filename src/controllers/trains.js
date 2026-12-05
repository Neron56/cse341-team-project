import { parseTrainQuery, TrainQueryError } from '../includes/train-query.js';
//src/controllers/trains.js
import {
  getTrainById as findTrainById,
  getAllTrains as findAllTrains,
  getPaginatedTrains,
} from "../models/trains.js";

export async function getTrainById(req, res) {
  try {
    const { id } = req.params;

    const train = await findTrainById(id);

    if (!train) {
      return res.status(404).json({
        error: "Train not found",
      });
    }

    return res.status(200).json(train);
  } catch (error) {
    console.error("Error fetching train:", error);

    return res.status(500).json({
      error: "Failed to fetch train",
    });
  }
}

export async function getAllTrains(req, res) {
  try {
    const trains = await findAllTrains();

    return res.status(200).json(trains);
  } catch (error) {
    console.error("Error fetching trains:", error);

    return res.status(500).json({
      error: "Failed to fetch trains",
    });
  }
}

export const trainsApi = async (req, res) => {
  try {
    const options = parseTrainQuery(req.query);
    return res.json(await getPaginatedTrains(options));
  } catch (error) {
    if (error instanceof TrainQueryError) {
      return res.status(400).json({ errors: [{ field: error.field, message: error.message }] });
    }
    return res.status(500).json({ error: 'Unable to load trains.' });
  }
};
