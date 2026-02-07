import { PoolClient } from 'pg';
import { Ticket } from '../../domain/entities/Ticket';
import { PlateNumber } from '../../domain/value-objects/PlateNumber';
import { CarSize } from '../../shared/types';

export interface ITicketRepository {
    /**
     * Creates a new ticket
     */
    create(ticket: Ticket, client?: PoolClient): Promise<Ticket>;

    /**
     * Finds active ticket by plate number
     */
    findActiveByPlateNumber(plateNumber: PlateNumber): Promise<Ticket | null>;

    /**
     * Finds ticket by ticket number
     */
    findByTicketNumber(ticketNumber: string): Promise<Ticket | null>;

    /**
     * Updates ticket to completed status
     */
    complete(ticketNumber: string, exitTime: Date, client?: PoolClient): Promise<Ticket>;

    /**
     * Gets all active tickets
     */
    findAllActive(): Promise<Ticket[]>;

    /**
     * Gets active tickets by car size
     */
    findActiveByCarSize(carSize: CarSize): Promise<Ticket[]>;

    /**
     * Begins a database transaction
     */
    beginTransaction(): Promise<PoolClient>;

    /**
     * Commits a transaction
     */
    commitTransaction(client: PoolClient): Promise<void>;

    /**
     * Rolls back a transaction
     */
    rollbackTransaction(client: PoolClient): Promise<void>;
}
