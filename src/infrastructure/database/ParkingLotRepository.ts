import { PoolClient } from 'pg';
import { IParkingLotRepository } from '../../application/interfaces/IParkingLotRepository';
import { ParkingLot, ParkingLotConfig } from '../../domain/entities/ParkingLot';
import { ParkingSlot } from '../../domain/entities/ParkingSlot';
import { PostgresClient } from './PostgresClient';
import { CarSize } from '../../shared/types';
import { ParkingLotAlreadyExistsError } from '../../shared/errors';

export class ParkingLotRepository implements IParkingLotRepository {
    constructor(
        private readonly db: PostgresClient
    ) { }

    async findConfig(): Promise<ParkingLot | null> {
        const pool = this.db.getPool();
        const query = `
            SELECT id, total_slots, small_slots, medium_slots, large_slots, 
                   created_at, updated_at
            FROM parking_lot_config
            WHERE id = 1
        `;

        const result = await pool.query(query);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];
        return new ParkingLot(
            row.id,
            row.total_slots,
            row.small_slots,
            row.medium_slots,
            row.large_slots,
            row.created_at,
            row.updated_at
        );
    }

    async create(config: ParkingLotConfig): Promise<ParkingLot> {
        const pool = this.db.getPool();
        const client = await pool.connect();

        try {
            await client.query('BEGIN');

            // Check if parking lot already exists
            const existsResult = await client.query(
                'SELECT id FROM parking_lot_config WHERE id = 1'
            );

            if (existsResult.rows.length > 0) {
                throw new ParkingLotAlreadyExistsError();
            }

            // Create parking lot entity to validate configuration
            const parkingLot = ParkingLot.create(config);

            // Insert parking lot configuration
            const insertConfigQuery = `
                INSERT INTO parking_lot_config 
                (id, total_slots, small_slots, medium_slots, large_slots, created_at, updated_at)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING id, total_slots, small_slots, medium_slots, large_slots, 
                          created_at, updated_at
            `;

            const configResult = await client.query(insertConfigQuery, [
                parkingLot.id,
                parkingLot.totalSlots,
                parkingLot.smallSlots,
                parkingLot.mediumSlots,
                parkingLot.largeSlots,
                parkingLot.createdAt,
                parkingLot.updatedAt
            ]);

            // Initialize all parking slots
            await this.initializeSlots(client, config);

            await client.query('COMMIT');

            const row = configResult.rows[0];
            return new ParkingLot(
                row.id,
                row.total_slots,
                row.small_slots,
                row.medium_slots,
                row.large_slots,
                row.created_at,
                row.updated_at
            );
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    }

    private async initializeSlots(client: PoolClient, config: ParkingLotConfig): Promise<void> {
        const { totalSlots, smallSlots, mediumSlots } = config;

        // Prepare batch insert for all slots
        const values: any[] = [];
        const placeholders: string[] = [];

        for (let slotNumber = 1; slotNumber <= totalSlots; slotNumber++) {
            let maxCarSize: CarSize;

            if (slotNumber <= smallSlots) {
                maxCarSize = CarSize.SMALL;
            } else if (slotNumber <= smallSlots + mediumSlots) {
                maxCarSize = CarSize.MEDIUM;
            } else {
                maxCarSize = CarSize.LARGE;
            }

            const offset = values.length;
            placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3})`);
            values.push(slotNumber, maxCarSize, false);
        }

        const insertSlotsQuery = `
            INSERT INTO parking_slots (slot_number, max_car_size, is_occupied)
            VALUES ${placeholders.join(', ')}
        `;

        await client.query(insertSlotsQuery, values);
    }

    async exists(): Promise<boolean> {
        const pool = this.db.getPool();
        const query = 'SELECT id FROM parking_lot_config WHERE id = 1';
        const result = await pool.query(query);
        return result.rows.length > 0;
    }

    async getAllSlots(): Promise<ParkingSlot[]> {
        const pool = this.db.getPool();
        const query = `
            SELECT id, slot_number, max_car_size, is_occupied, created_at
            FROM parking_slots
            ORDER BY slot_number ASC
        `;

        const result = await pool.query(query);

        return result.rows.map(row => new ParkingSlot(
            row.id,
            row.slot_number,
            row.max_car_size as CarSize,
            row.is_occupied,
            row.created_at
        ));
    }

    async findAndLockNearestSlot(maxSlot: number, client: PoolClient): Promise<ParkingSlot | null> {
        const query = `
            SELECT id, slot_number, max_car_size, is_occupied, created_at
            FROM parking_slots
            WHERE is_occupied = false AND slot_number <= $1
            ORDER BY slot_number ASC
            LIMIT 1
            FOR UPDATE SKIP LOCKED
        `;

        const result = await client.query(query, [maxSlot]);

        if (result.rows.length === 0) {
            return null;
        }

        const row = result.rows[0];
        return new ParkingSlot(
            row.id,
            row.slot_number,
            row.max_car_size as CarSize,
            row.is_occupied,
            row.created_at
        );
    }

    async occupySlot(slotNumber: number, client: PoolClient): Promise<void> {
        const query = `
            UPDATE parking_slots
            SET is_occupied = true
            WHERE slot_number = $1
        `;

        await client.query(query, [slotNumber]);
    }

    async releaseSlot(slotNumber: number, client: PoolClient): Promise<void> {
        const query = `
            UPDATE parking_slots
            SET is_occupied = false
            WHERE slot_number = $1
        `;

        await client.query(query, [slotNumber]);
    }
}
