// Feature: parking-lot-management-system
// Integration tests for leaving parking slot

import request from 'supertest';
import { setupTestApp, teardownTestApp, TestContext } from './testHelpers';

describe('Leave Parking Slot - Integration Tests', () => {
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

    describe('POST /api/leave - Valid requests', () => {
        it('should allow car to leave successfully', async () => {
            // Park a car first
            const parkResponse = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'LEAVE-001',
                    carSize: 'SMALL',
                })
                .expect(201);

            const ticketNumber = parkResponse.body.ticketNumber;
            const slotNumber = parkResponse.body.slotNumber;

            // Leave
            const leaveResponse = await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber })
                .expect(200);

            expect(leaveResponse.body).toMatchObject({
                ticketNumber,
                slotNumber,
                plateNumber: 'LEAVE-001',
                carSize: 'SMALL',
            });
            expect(leaveResponse.body.entryTime).toBeDefined();
            expect(leaveResponse.body.exitTime).toBeDefined();
            expect(leaveResponse.body.duration).toBeGreaterThanOrEqual(0);
        });

        it('should mark slot as unoccupied and ticket as completed', async () => {
            // Park a car
            const parkResponse = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'TEST-002',
                    carSize: 'MEDIUM',
                })
                .expect(201);

            const ticketNumber = parkResponse.body.ticketNumber;
            const slotNumber = parkResponse.body.slotNumber;

            // Leave
            await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber })
                .expect(200);

            // Verify database state
            const pool = context.db.getPool();
            const ticketResult = await pool.query(
                'SELECT * FROM tickets WHERE ticket_number = $1',
                [ticketNumber]
            );
            expect(ticketResult.rows[0].status).toBe('COMPLETED');
            expect(ticketResult.rows[0].exit_time).not.toBeNull();

            const slotResult = await pool.query(
                'SELECT * FROM parking_slots WHERE slot_number = $1',
                [slotNumber]
            );
            expect(slotResult.rows[0].is_occupied).toBe(false);
        });
    });

    describe('POST /api/leave - Invalid requests', () => {
        it('should return 404 for non-existent ticket', async () => {
            const response = await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber: 'INVALID-TICKET' })
                .expect(404);

            expect(response.body.error.code).toBe('TICKET_NOT_FOUND');
        });

        it('should return 404 for already completed ticket', async () => {
            // Park and leave
            const parkResponse = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'COMPLETE-001',
                    carSize: 'SMALL',
                })
                .expect(201);

            const ticketNumber = parkResponse.body.ticketNumber;

            await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber })
                .expect(200);

            // Try to leave again with same ticket
            const response = await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber })
                .expect(404);

            expect(response.body.error.code).toBe('TICKET_NOT_FOUND');
        });
    });

    describe('Multiple visits (Property 13)', () => {
        it('should allow same plate to park multiple times across visits', async () => {
            const plateNumber = 'REPEAT-123';

            // First visit: Park
            const park1Response = await request(context.app)
                .post('/api/park')
                .send({ plateNumber, carSize: 'SMALL' })
                .expect(201);

            const ticket1 = park1Response.body.ticketNumber;

            // First visit: Leave
            await request(context.app)
                .post('/api/leave')
                .send({ ticketNumber: ticket1 })
                .expect(200);

            // Second visit: Park same plate (should succeed)
            const park2Response = await request(context.app)
                .post('/api/park')
                .send({ plateNumber, carSize: 'SMALL' })
                .expect(201);

            expect(park2Response.body.plateNumber).toBe(plateNumber);
            expect(park2Response.body.ticketNumber).not.toBe(ticket1);

            // Verify database state
            const pool = context.db.getPool();
            const ticketsResult = await pool.query(
                'SELECT * FROM tickets WHERE plate_number = $1 ORDER BY created_at',
                [plateNumber]
            );

            expect(ticketsResult.rows).toHaveLength(2);
            expect(ticketsResult.rows[0].status).toBe('COMPLETED');
            expect(ticketsResult.rows[1].status).toBe('ACTIVE');
        });
    });
});
