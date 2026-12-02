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

export default stationsApi;