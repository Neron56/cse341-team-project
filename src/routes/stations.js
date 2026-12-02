import { getDb } from '../db/connect.js';

const stationsApi = async (req, res, next) => {
    try {
        const stations = await getDb()
            .collection('stations')
            .find({})
            .toArray();

        return res.json({ stations });
    } catch (error) {
        return next(error);
    }
};

export const stationByIdApi = async (req, res, next) => {
    try {
        const station = await getDb()
            .collection('stations')
            .findOne({ id: req.params.stationId });

        if (!station) {
            return res.status(404).json({
                error: 'Station not found.'
            });
        }

        return res.json({ station });
    } catch (error) {
        return next(error);
    }
};

export default stationsApi;