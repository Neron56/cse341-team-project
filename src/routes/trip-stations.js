import { getDb } from '../db/connect.js';

const tripStationsApi = async (req, res, next) => {
    try {
        const db = getDb();
        const { tripId } = req.params;

        const trip = await db.collection('trips').findOne({ id: tripId });

        if (!trip) {
            return res.status(404).json({
                error: 'Trip not found.'
            });
        }

        const startStation = await db.collection('stations').findOne({
            id: trip.startStation
        });

        const endStation = await db.collection('stations').findOne({
            id: trip.endStation
        });

        return res.json({
            trip,
            startStation,
            endStation
        });
    } catch (error) {
        return next(error);
    }
};

export default tripStationsApi;