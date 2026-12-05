import trainOpenApi from '../../docs/w05-trains.openapi.json' with { type: 'json' };
export { trainsApi } from '../controllers/trains.js';

const trainsPage = (req, res) => {
    res.render('trains', { title: 'Trains' });
};

const trainsOpenApi = (req, res) => res.json(trainOpenApi);

export { trainsOpenApi, trainsPage };
