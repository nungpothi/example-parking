// Feature: parking-lot-management-system
// Integration tests for parking lot creation

import request from 'supertest';
import { setupTestApp, teardownTestApp, TestContext } from './testHelpers';

describe('Parking Lot Creation - Integration Tests', () => {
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

    describe('POST /api/parking-lot - Valid requests', () => {
        it('should create parking lot with valid configuration', async () => {
            const response = await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                })
                .expect(201);

            expect(response.body).toMatchObject({
                totalSlots: 10,
                smallSlots: 4,
                mediumSlots: 3,
                largeSlots: 3,
            });
            expect(response.body.createdAt).toBeDefined();
            expect(response.body.createdAt).toMatch(
                /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
            );
        });

        it('should initialize all parking slots in database', async () => {
            await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                })
                .expect(201);

            const pool = context.db.getPool();
            const configResult = await pool.query('SELECT * FROM parking_lot_config');
            expect(configResult.rows).toHaveLength(1);
            expect(configResult.rows[0].total_slots).toBe(10);

            const slotsResult = await pool.query(
                'SELECT COUNT(*) as count FROM parking_slots'
            );
            expect(parseInt(slotsResult.rows[0].count)).toBe(10);
        });
    });

    describe('POST /api/parking-lot - Invalid requests', () => {
        it('should reject request with missing required fields', async () => {
            const response = await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    // largeSlots missing
                })
                .expect(400);

            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('VALIDATION_ERROR');
            expect(response.body.transactionId).toBeDefined();
        });

        it('should return 409 when parking lot already exists (Example 6)', async () => {
            // Create first parking lot
            await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 5,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 1,
                })
                .expect(201);

            // Attempt to create second parking lot
            const response = await request(context.app)
                .post('/api/parking-lot')
                .send({
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                })
                .expect(409);

            expect(response.body.error).toBeDefined();
            expect(response.body.error.code).toBe('PARKING_LOT_ALREADY_EXISTS');
            expect(response.body.transactionId).toBeDefined();
        });
    });

    describe('Database constraints', () => {
        it('should verify single row constraint exists (Example 8)', async () => {
            const pool = context.db.getPool();
            const constraintResult = await pool.query(`
                SELECT conname, pg_get_constraintdef(oid) as definition
                FROM pg_constraint
                WHERE conrelid = 'parking_lot_config'::regclass
                AND contype = 'c'
            `);

            const singleRowConstraint = constraintResult.rows.find((row) =>
                row.definition.includes('id = 1')
            );

            expect(singleRowConstraint).toBeDefined();
            expect(singleRowConstraint.definition).toContain('CHECK');
            expect(singleRowConstraint.definition).toContain('id = 1');
        });
    });
});
