// Feature: parking-lot-management-system
// Integration tests for end-to-end flows

import request from 'supertest';
import { setupTestApp, teardownTestApp, TestContext } from './testHelpers';

describe('End-to-End Flows - Integration Tests', () => {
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
    });

    afterEach(async () => {
        const pool = context.db.getPool();
        await pool.query('DELETE FROM tickets');
        await pool.query('DELETE FROM parking_slots');
        await pool.query('DELETE FROM parking_lot_config');
    });

    describe('Complete parking flow', () => {
        it('should handle full lifecycle: Create → Park → Status → Leave → Status', async () => {
            // Step 1: Create parking lot
            const createResponse = await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                })
                .expect(201);

            expect(createResponse.body).toMatchObject({
                totalSlots: 10,
                smallSlots: 4,
                mediumSlots: 3,
                largeSlots: 3,
            });
            expect(createResponse.body.createdAt).toBeDefined();

            // Verify database state after creation
            const pool = context.db.getPool();
            const configResult = await pool.query('SELECT * FROM parking_lot_config');
            expect(configResult.rows).toHaveLength(1);
            expect(configResult.rows[0].total_slots).toBe(10);

            const slotsResult = await pool.query(
                'SELECT COUNT(*) as count FROM parking_slots'
            );
            expect(parseInt(slotsResult.rows[0].count)).toBe(10);

            // Step 2: Park a car
            const parkResponse = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'ABC-1234',
                    carSize: 'SMALL',
                })
                .expect(201);

            expect(parkResponse.body).toMatchObject({
                plateNumber: 'ABC-1234',
                carSize: 'SMALL',
            });
            expect(parkResponse.body.ticketNumber).toBeDefined();
            expect(parkResponse.body.slotNumber).toBeDefined();
            expect(parkResponse.body.entryTime).toBeDefined();

            const ticketNumber = parkResponse.body.ticketNumber;
            const slotNumber = parkResponse.body.slotNumber;

            // Verify database state after parking
            const ticketResult = await pool.query(
                'SELECT * FROM tickets WHERE ticket_number = $1',
                [ticketNumber]
            );
            expect(ticketResult.rows).toHaveLength(1);
            expect(ticketResult.rows[0].status).toBe('ACTIVE');

            const slotResult = await pool.query(
                'SELECT * FROM parking_slots WHERE slot_number = $1',
                [slotNumber]
            );
            expect(slotResult.rows[0].is_occupied).toBe(true);

            // Step 3: Get status (with car parked)
            const statusResponse1 = await request(context.app)
                .get('/api/status')
                .expect(200);

            expect(statusResponse1.body).toMatchObject({
                totalSlots: 10,
                occupiedSlots: 1,
                availableSlots: 9,
            });
            expect(statusResponse1.body.slots).toHaveLength(10);

            const occupiedSlot = statusResponse1.body.slots.find(
                (s: any) => s.slotNumber === slotNumber
            );
            expect(occupiedSlot).toMatchObject({
                slotNumber,
                isOccupied: true,
                plateNumber: 'ABC-1234',
                carSize: 'SMALL',
            });

            // Step 4: Leave parking slot
            const leaveResponse = await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber })
                .expect(200);

            expect(leaveResponse.body).toMatchObject({
                ticketNumber,
                slotNumber,
                plateNumber: 'ABC-1234',
                carSize: 'SMALL',
            });
            expect(leaveResponse.body.entryTime).toBeDefined();
            expect(leaveResponse.body.exitTime).toBeDefined();
            expect(leaveResponse.body.duration).toBeGreaterThanOrEqual(0);

            // Verify database state after leaving
            const ticketResult2 = await pool.query(
                'SELECT * FROM tickets WHERE ticket_number = $1',
                [ticketNumber]
            );
            expect(ticketResult2.rows[0].status).toBe('COMPLETED');
            expect(ticketResult2.rows[0].exit_time).not.toBeNull();

            const slotResult2 = await pool.query(
                'SELECT * FROM parking_slots WHERE slot_number = $1',
                [slotNumber]
            );
            expect(slotResult2.rows[0].is_occupied).toBe(false);

            // Step 5: Get status (after car left)
            const statusResponse2 = await request(context.app)
                .get('/api/status')
                .expect(200);

            expect(statusResponse2.body).toMatchObject({
                totalSlots: 10,
                occupiedSlots: 0,
                availableSlots: 10,
            });

            const freedSlot = statusResponse2.body.slots.find(
                (s: any) => s.slotNumber === slotNumber
            );
            expect(freedSlot).toMatchObject({
                slotNumber,
                isOccupied: false,
            });
            expect(freedSlot.plateNumber).toBeUndefined();
            expect(freedSlot.carSize).toBeUndefined();
        });

        it('should verify all response formats match requirements', async () => {
            // Create parking lot
            await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 5,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 1,
                })
                .expect(201);

            // Park car
            const parkResponse = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'XYZ-5678',
                    carSize: 'MEDIUM',
                })
                .expect(201);

            // Verify all timestamps are ISO 8601 format
            expect(parkResponse.body.entryTime).toMatch(
                /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
            );

            // Verify response has all required fields
            expect(parkResponse.body.ticketNumber).toBeDefined();
            expect(parkResponse.body.slotNumber).toBeDefined();
            expect(parkResponse.body.plateNumber).toBe('XYZ-5678');
            expect(parkResponse.body.carSize).toBe('MEDIUM');
        });
    });

    describe('Multiple operations flow', () => {
        it('should handle multiple cars parking and leaving', async () => {
            // Create parking lot
            await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 6,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 2,
                })
                .expect(201);

            // Park 3 cars
            const park1 = await request(context.app)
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

            // Check status
            const status1 = await request(context.app).get('/api/status').expect(200);
            expect(status1.body.occupiedSlots).toBe(3);
            expect(status1.body.availableSlots).toBe(3);

            // Leave first car
            await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber: park1.body.ticketNumber })
                .expect(200);

            // Check status again
            const status2 = await request(context.app).get('/api/status').expect(200);
            expect(status2.body.occupiedSlots).toBe(2);
            expect(status2.body.availableSlots).toBe(4);

            // Park another car in freed slot
            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'CAR-4', carSize: 'SMALL' })
                .expect(201);

            // Final status check
            const status3 = await request(context.app).get('/api/status').expect(200);
            expect(status3.body.occupiedSlots).toBe(3);
            expect(status3.body.availableSlots).toBe(3);
        });
    });

    describe('Error recovery flow', () => {
        it('should handle errors gracefully and maintain consistency', async () => {
            // Create parking lot
            await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 3,
                    smallSlots: 1,
                    mediumSlots: 1,
                    largeSlots: 1,
                })
                .expect(201);

            // Park a car
            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'ERROR-1', carSize: 'SMALL' })
                .expect(201);

            // Try to park same plate (should fail)
            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'ERROR-1', carSize: 'SMALL' })
                .expect(409);

            // Status should still be consistent
            const status = await request(context.app).get('/api/status').expect(200);
            expect(status.body.occupiedSlots).toBe(1);

            // Try to leave with invalid ticket (should fail)
            await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber: 'INVALID' })
                .expect(404);

            // Status should still be consistent
            const status2 = await request(context.app).get('/api/status').expect(200);
            expect(status2.body.occupiedSlots).toBe(1);
        });
    });
});
