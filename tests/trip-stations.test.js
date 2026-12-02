import { describe, expect, test } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('GET /api/trips/:tripId/stations', () => {
    test('returns a trip with its starting and ending stations', async () => {
        const response = await request(app)
            .get('/api/trips/alpine-panorama/stations');

        expect(response.status).toBe(200);

        expect(response.body.trip.id).toBe('alpine-panorama');

        expect(response.body.startStation).toEqual(
            expect.objectContaining({
                id: 'nagoya',
                name: 'Nagoya Station'
            })
        );

        expect(response.body.endStation).toEqual(
            expect.objectContaining({
                id: 'toyama',
                name: 'Toyama Station'
            })
        );
    });

    test('returns 404 for an unknown trip', async () => {
        const response = await request(app)
            .get('/api/trips/unknown-trip/stations');

        expect(response.status).toBe(404);

        expect(response.body).toEqual({
            error: 'Trip not found.'
        });
    });
});