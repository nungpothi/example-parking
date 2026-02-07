// Feature: parking-lot-management-system
// Integration tests for parking status

import request from 'supertest';
import { setupTestApp, teardownTestApp, TestContext } from './testHelpers';

describe('Parking Status - Integration Tests', () => {
    let context: TestContext;

    beforeAll(async () => {
        context = await setupTestApp();
    });

    afterAll(async () => {
        await teardownTestApp(context);
    });

    beforeEach(async () => {
        // Clean database before each test
        const pool = context.db.getPool();
        await pool.query('DELETE FROM tickets');
        await pool.query('DELETE FROM parking_slots');
        await pool.query('DELETE FROM parking_lot_config');

        // Create parking lot for all tests
        await request(context.app)
            .post('/api/parking-lot')
            .send({
                totalSlots: 10,
                smallSlots: 4,
                mediumSlots: 3,
                largeSlots: 3,
            })
            .expect(201);
    });

    afterEach(async () => {
        const pool = context.db.getPool();
        await pool.query('DELETE FROM tickets');
        await pool.query('DELETE FROM parking_slots');
        await pool.query('DELETE FROM parking_lot_config');
    });

    describe('GET /api/status', () => {
        it('should return status with no cars parked', async () => {
            const response = await request(context.app).get('/api/status').expect(200);

            expect(response.body).toMatchObject({
                totalSlots: 10,
                occupiedSlots: 0,
                availableSlots: 10,
            });
            expect(response.body.slots).toHaveLength(10);

            // All slots should be unoccupied
            response.body.slots.forEach((slot: any) => {
                expect(slot.isOccupied).toBe(false);
                expect(slot.plateNumber).toBeUndefined();
                expect(slot.carSize).toBeUndefined();
            });
        });

        it('should return status with cars parked', async () => {
            // Park some cars
            const park1 = await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'STATUS-1', carSize: 'SMALL' })
                .expect(201);

            const park2 = await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'STATUS-2', carSize: 'MEDIUM' })
                .expect(201);

            const response = await request(context.app).get('/api/status').expect(200);

            expect(response.body).toMatchObject({
                totalSlots: 10,
                occupiedSlots: 2,
                availableSlots: 8,
            });
            expect(response.body.slots).toHaveLength(10);

            // Find occupied slots
            const occupiedSlot1 = response.body.slots.find(
                (s: any) => s.slotNumber === park1.body.slotNumber
            );
            expect(occupiedSlot1).toMatchObject({
                slotNumber: park1.body.slotNumber,
                isOccupied: true,
                plateNumber: 'STATUS-1',
                carSize: 'SMALL',
            });

            const occupiedSlot2 = response.body.slots.find(
                (s: any) => s.slotNumber === park2.body.slotNumber
            );
            expect(occupiedSlot2).toMatchObject({
                slotNumber: park2.body.slotNumber,
                isOccupied: true,
                plateNumber: 'STATUS-2',
                carSize: 'MEDIUM',
            });
        });

        it('should update status after car leaves', async () => {
            // Park a car
            const parkResponse = await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'TEMP-001', carSize: 'LARGE' })
                .expect(201);

            const slotNumber = parkResponse.body.slotNumber;
            const ticketNumber = parkResponse.body.ticketNumber;

            // Check status with car parked
            const statusBefore = await request(context.app).get('/api/status').expect(200);
            expect(statusBefore.body.occupiedSlots).toBe(1);

            // Leave
            await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber })
                .expect(200);

            // Check status after leaving
            const statusAfter = await request(context.app).get('/api/status').expect(200);
            expect(statusAfter.body.occupiedSlots).toBe(0);
            expect(statusAfter.body.availableSlots).toBe(10);

            const freedSlot = statusAfter.body.slots.find(
                (s: any) => s.slotNumber === slotNumber
            );
            expect(freedSlot.isOccupied).toBe(false);
            expect(freedSlot.plateNumber).toBeUndefined();
            expect(freedSlot.carSize).toBeUndefined();
        });

        it('should verify occupied + available = total slots', async () => {
            // Park 3 cars
            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'CAR-1', carSize: 'SMALL' })
                .expect(201);

            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'CAR-2', carSize: 'MEDIUM' })
                .expect(201);

            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'CAR-3', carSize: 'LARGE' })
                .expect(201);

            const response = await request(context.app).get('/api/status').expect(200);

            const { totalSlots, occupiedSlots, availableSlots } = response.body;
            expect(occupiedSlots + availableSlots).toBe(totalSlots);
            expect(occupiedSlots).toBe(3);
            expect(availableSlots).toBe(7);
        });
    });
});
