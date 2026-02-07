import { PoolClient } from 'pg';
import { ITicketRepository } from '../../application/interfaces/ITicketRepository';
import { Ticket } from '../../domain/entities/Ticket';
import { PlateNumber } from '../../domain/value-objects/PlateNumber';
import { CarSize, TicketStatus } from '../../shared/types';
import { PostgresClient } from './PostgresClient';
import { TicketNotFoundError } from '../../shared/errors';

export class TicketRepository implements ITicketRepository {
    constructor(
        private readonly db: PostgresClient
    ) { }

    async create(ticket: Ticket, client?: PoolClient): Promise<Ticket> {
        const useClient = client || this.db.getPool();

        const query = `
            INSERT INTO tickets 
            (id, ticket_number, slot_number, plate_number, car_size, status, 
             entry_time, exit_time, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING id, ticket_number, slot_number, plate_number, car_size, 
                      status, entry_time, exit_time, created_at, updated_at
        `;

        const result = await useClient.query(query, [
            ticket.id,
            ticket.ticketNumber,
            ticket.slotNumber,
            ticket.plateNumber.getValue(),
            ticket.carSize,
            ticket.status,
            ticket.entryTime,
            ticket.exitTime,
            ticket.createdAt,
            ticket.updatedAt
        ]);

        const row = result.rows[0];
        return this.mapRowToTicket(row);
    }

    async findActiveByPlateNumber(plateNumber: PlateNumber): Promise<Ticket | null> {
        const pool = this.db.getPool();
        const query = `
            SELECT id, ticket_number, slot_number, plate_number, car_size, 
                   status, entry_time, exit_time, created_at, updated_at
            FROM tickets
            WHERE plate_number = $1 AND status = $2
        `;

        const result = await pool.query(query, [plateNumber.getValue(), TicketStatus.ACTIVE]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.mapRowToTicket(result.rows[0]);
    }

    async findByTicketNumber(ticketNumber: string): Promise<Ticket | null> {
        const pool = this.db.getPool();
        const query = `
            SELECT id, ticket_number, slot_number, plate_number, car_size, 
                   status, entry_time, exit_time, created_at, updated_at
            FROM tickets
            WHERE ticket_number = $1
        `;

        const result = await pool.query(query, [ticketNumber]);

        if (result.rows.length === 0) {
            return null;
        }

        return this.mapRowToTicket(result.rows[0]);
    }

    async complete(ticketNumber: string, exitTime: Date, client?: PoolClient): Promise<Ticket> {
        const useClient = client || this.db.getPool();

        const query = `
            UPDATE tickets
            SET status = $1, exit_time = $2, updated_at = $3
            WHERE ticket_number = $4 AND status = $5
            RETURNING id, ticket_number, slot_number, plate_number, car_size, 
                      status, entry_time, exit_time, created_at, updated_at
        `;

        const result = await useClient.query(query, [
            TicketStatus.COMPLETED,
            exitTime,
            new Date(),
            ticketNumber,
            TicketStatus.ACTIVE
        ]);

        if (result.rows.length === 0) {
            throw new TicketNotFoundError(ticketNumber);
        }

        return this.mapRowToTicket(result.rows[0]);
    }

    async findAllActive(): Promise<Ticket[]> {
        const pool = this.db.getPool();
        const query = `
            SELECT id, ticket_number, slot_number, plate_number, car_size, 
                   status, entry_time, exit_time, created_at, updated_at
            FROM tickets
            WHERE status = $1
            ORDER BY entry_time ASC
        `;

        const result = await pool.query(query, [TicketStatus.ACTIVE]);

        return result.rows.map(row => this.mapRowToTicket(row));
    }

    async findActiveByCarSize(carSize: CarSize): Promise<Ticket[]> {
        const pool = this.db.getPool();
        const query = `
            SELECT id, ticket_number, slot_number, plate_number, car_size, 
                   status, entry_time, exit_time, created_at, updated_at
            FROM tickets
            WHERE car_size = $1 AND status = $2
            ORDER BY entry_time ASC
        `;

        const result = await pool.query(query, [carSize, TicketStatus.ACTIVE]);

        return result.rows.map(row => this.mapRowToTicket(row));
    }

    async beginTransaction(): Promise<PoolClient> {
        const pool = this.db.getPool();
        const client = await pool.connect();
        await client.query('BEGIN');
        return client;
    }

    async commitTransaction(client: PoolClient): Promise<void> {
        try {
            await client.query('COMMIT');
        } finally {
            client.release();
        }
    }

    async rollbackTransaction(client: PoolClient): Promise<void> {
        try {
            await client.query('ROLLBACK');
        } finally {
            client.release();
        }
    }

    private mapRowToTicket(row: any): Ticket {
        return new Ticket(
            row.id,
            row.ticket_number,
            row.slot_number,
            PlateNumber.create(row.plate_number),
            row.car_size as CarSize,
            row.status as TicketStatus,
            row.entry_time,
            row.exit_time,
            row.created_at,
            row.updated_at
        );
    }
}
