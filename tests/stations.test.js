
import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/stations', () => {
    test('returns a successful JSON response', async () => {
        const response = await request(app).get('/api/stations');

        expect(response.status).toBe(200);
        expect(response.headers['content-type']).toContain('application/json');
        expect(response.body).toHaveProperty('stations');
        expect(response.body.stations).toBeInstanceOf(Array);
    });

    test('returns all 12 seeded stations', async () => {
        const response = await request(app).get('/api/stations');

        expect(response.status).toBe(200);
        expect(response.body.stations).toHaveLength(12);
    });

    test('returns station details with the expected fields', async () => {
        const response = await request(app).get('/api/stations');

        expect(response.status).toBe(200);
        expect(response.body.stations).toEqual(
            expect.arrayContaining([
                expect.objectContaining({
                    id: 'nagoya',
                    name: 'Nagoya Station',
                    prefecture: 'Aichi',
                    region: 'central',
                    facilities: expect.arrayContaining(['restaurant', 'shop']),
                    description: 'Major transportation hub in central Japan.'
                })
            ])
        );
    });
});

describe('GET /api/stations/:stationId', () => {
    test('returns a station by ID', async () => {
        const response = await request(app).get('/api/stations/nagoya');

        expect(response.status).toBe(200);
        expect(response.body.station).toEqual(
            expect.objectContaining({
                id: 'nagoya',
                name: 'Nagoya Station',
                prefecture: 'Aichi'
            })
        );
    });

    test('returns 404 for an unknown station', async () => {
        const response = await request(app).get('/api/stations/unknown');

        expect(response.status).toBe(404);
        expect(response.body).toEqual({
            error: 'Station not found.'
        });
    });
});
