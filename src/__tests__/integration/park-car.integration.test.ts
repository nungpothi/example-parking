// Feature: parking-lot-management-system
// Integration tests for parking a car

import request from 'supertest';
import { setupTestApp, teardownTestApp, TestContext } from './testHelpers';

describe('Park Car - Integration Tests', () => {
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

    describe('POST /api/park - Valid requests', () => {
        it('should park a car successfully', async () => {
            const response = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'ABC-1234',
                    carSize: 'SMALL',
                })
                .expect(201);

            expect(response.body).toMatchObject({
                plateNumber: 'ABC-1234',
                carSize: 'SMALL',
            });
            expect(response.body.ticketNumber).toBeDefined();
            expect(response.body.slotNumber).toBeDefined();
            expect(response.body.entryTime).toBeDefined();
            expect(response.body.entryTime).toMatch(
                /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
            );
        });

        it('should mark slot as occupied in database', async () => {
            const parkResponse = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'TEST-001',
                    carSize: 'MEDIUM',
                })
                .expect(201);

            const slotNumber = parkResponse.body.slotNumber;
            const ticketNumber = parkResponse.body.ticketNumber;

            const pool = context.db.getPool();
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
        });
    });

    describe('POST /api/park - Invalid requests', () => {
        it('should reject invalid car size', async () => {
            const response = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'TEST-001',
                    carSize: 'EXTRA_LARGE',
                })
                .expect(400);

            expect(response.body.error.code).toBe('VALIDATION_ERROR');
        });

        it('should reject plate number exceeding 20 characters', async () => {
            const response = await request(context.app)
                .post('/api/park')
                .send({
                    plateNumber: 'A'.repeat(21),
                    carSize: 'SMALL',
                })
                .expect(400);

            expect(response.body.error.code).toBe('VALIDATION_ERROR');
        });
    });

    describe('POST /api/park - Error scenarios', () => {
        it('should return 422 when no slots available (Example 7)', async () => {
            // Create small parking lot
            const pool = context.db.getPool();
            await pool.query('DELETE FROM tickets');
            await pool.query('DELETE FROM parking_slots');
            await pool.query('DELETE FROM parking_lot_config');

            await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 3,
                    smallSlots: 1,
                    mediumSlots: 1,
                    largeSlots: 1,
                })
                .expect(201);

            // Fill all SMALL slots
            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'SMALL-1', carSize: 'SMALL' })
                .expect(201);

            // Try to park another SMALL car (should fail)
            const response = await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'SMALL-2', carSize: 'SMALL' })
                .expect(422);

            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('NO_AVAILABLE_SLOT');
            expect(response.body.transactionId).toBeDefined();
        });
    });

    describe('Concurrent parking (Property 8)', () => {
        it('should allocate unique slots to concurrent parking requests', async () => {
            // Clean and create larger parking lot
            const pool = context.db.getPool();
            await pool.query('DELETE FROM tickets');
            await pool.query('DELETE FROM parking_slots');
            await pool.query('DELETE FROM parking_lot_config');

            await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 20,
                    smallSlots: 8,
                    mediumSlots: 7,
                    largeSlots: 5,
                })
                .expect(201);

            // Make multiple concurrent parking requests
            const parkingRequests = [
                request(context.app)
                    .post('/api/park')
                    .send({ plateNumber: 'CAR-001', carSize: 'SMALL' }),
                request(context.app)
                    .post('/api/park')
                    .send({ plateNumber: 'CAR-002', carSize: 'SMALL' }),
                request(context.app)
                    .post('/api/park')
                    .send({ plateNumber: 'CAR-003', carSize: 'MEDIUM' }),
                request(context.app)
                    .post('/api/park')
                    .send({ plateNumber: 'CAR-004', carSize: 'MEDIUM' }),
                request(context.app)
                    .post('/api/park')
                    .send({ plateNumber: 'CAR-005', carSize: 'LARGE' }),
            ];

            const responses = await Promise.all(parkingRequests);

            // All requests should succeed
            responses.forEach((response) => {
                expect(response.status).toBe(201);
                expect(response.body.slotNumber).toBeDefined();
            });

            // Extract slot numbers
            const slotNumbers = responses.map((r) => r.body.slotNumber);

            // All slot numbers should be unique
            const uniqueSlots = new Set(slotNumbers);
            expect(uniqueSlots.size).toBe(slotNumbers.length);

            // Verify database state
            const occupiedSlotsResult = await pool.query(
                'SELECT slot_number FROM parking_slots WHERE is_occupied = true ORDER BY slot_number'
            );
            expect(occupiedSlotsResult.rows).toHaveLength(5);

            const occupiedSlotNumbers = occupiedSlotsResult.rows.map(
                (row) => row.slot_number
            );
            slotNumbers.forEach((slotNum) => {
                expect(occupiedSlotNumbers).toContain(slotNum);
            });
        });
    });

    describe('Transaction rollback (Property 9)', () => {
        it('should preserve state when parking operation fails', async () => {
            const pool = context.db.getPool();
            const initialTickets = await pool.query('SELECT COUNT(*) as count FROM tickets');
            const initialOccupied = await pool.query(
                'SELECT COUNT(*) as count FROM parking_slots WHERE is_occupied = true'
            );

            // Park first car successfully
            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'DUP-001', carSize: 'SMALL' })
                .expect(201);

            // Try to park same plate again (should fail with 409)
            await request(context.app)
                .post('/api/park')
                .send({ plateNumber: 'DUP-001', carSize: 'SMALL' })
                .expect(409);

            // Verify state after failed operation
            const afterTickets = await pool.query('SELECT COUNT(*) as count FROM tickets');
            const afterOccupied = await pool.query(
                'SELECT COUNT(*) as count FROM parking_slots WHERE is_occupied = true'
            );

            // Should have exactly 1 ticket (the successful one)
            expect(parseInt(afterTickets.rows[0].count)).toBe(
                parseInt(initialTickets.rows[0].count) + 1
            );
            // Should have exactly 1 occupied slot
            expect(parseInt(afterOccupied.rows[0].count)).toBe(
                parseInt(initialOccupied.rows[0].count) + 1
            );
        });
    });
});
