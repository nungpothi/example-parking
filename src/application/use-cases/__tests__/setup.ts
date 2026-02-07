// Shared test setup and utilities for use case tests

import { PostgresClient } from '../../../infrastructure/database/PostgresClient';
import { ParkingLotRepository } from '../../../infrastructure/database/ParkingLotRepository';
import { TicketRepository } from '../../../infrastructure/database/TicketRepository';
import { Logger } from '../../../infrastructure/logging/Logger';
import { CreateParkingLot } from '../CreateParkingLot';
import { ParkCar } from '../ParkCar';
import { LeaveParkingSlot } from '../LeaveParkingSlot';
import { GetParkingStatus } from '../GetParkingStatus';
import { GetPlatesBySize } from '../GetPlatesBySize';
import { GetSlotsBySize } from '../GetSlotsBySize';

export interface TestDependencies {
    postgresClient: PostgresClient;
    parkingLotRepo: ParkingLotRepository;
    ticketRepo: TicketRepository;
    logger: Logger;
    createParkingLot: CreateParkingLot;
    parkCar: ParkCar;
    leaveParkingSlot: LeaveParkingSlot;
    getParkingStatus: GetParkingStatus;
    getPlatesBySize: GetPlatesBySize;
    getSlotsBySize: GetSlotsBySize;
}

export async function setupTestDatabase(): Promise<TestDependencies> {
    const postgresClient = new PostgresClient({
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        user: process.env.DB_USER || 'parking_user',
        password: process.env.DB_PASSWORD || 'parking_pass',
        database: process.env.DB_NAME || 'parking_lot'
    });

    await postgresClient.connect();

    const logger = new Logger();
    const parkingLotRepo = new ParkingLotRepository(postgresClient);
    const ticketRepo = new TicketRepository(postgresClient);

    const createParkingLot = new CreateParkingLot(parkingLotRepo, logger);
    const parkCar = new ParkCar(parkingLotRepo, ticketRepo, logger);
    const leaveParkingSlot = new LeaveParkingSlot(ticketRepo, parkingLotRepo, logger);
    const getParkingStatus = new GetParkingStatus(parkingLotRepo, ticketRepo, logger);
    const getPlatesBySize = new GetPlatesBySize(ticketRepo, logger);
    const getSlotsBySize = new GetSlotsBySize(ticketRepo, logger);

    return {
        postgresClient,
        parkingLotRepo,
        ticketRepo,
        logger,
        createParkingLot,
        parkCar,
        leaveParkingSlot,
        getParkingStatus,
        getPlatesBySize,
        getSlotsBySize
    };
}

export async function cleanDatabase(postgresClient: PostgresClient): Promise<void> {
    const pool = postgresClient.getPool();
    await pool.query('DELETE FROM tickets');
    await pool.query('DELETE FROM parking_slots');
    await pool.query('DELETE FROM parking_lot_config');
}

export async function teardownTestDatabase(postgresClient: PostgresClient): Promise<void> {
    await postgresClient.disconnect();
}

export async function createTestParkingLot(
    createParkingLot: CreateParkingLot,
    config = {
        totalSlots: 10,
        smallSlots: 4,
        mediumSlots: 3,
        largeSlots: 3
    }
) {
    return await createParkingLot.execute({
        ...config,
        transactionId: 'setup-txn'
    });
}
