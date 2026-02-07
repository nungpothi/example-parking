// Feature: parking-lot-management-system
// Integration test helpers

import express, { Express } from 'express';
import { PostgresClient } from '../../infrastructure/database/PostgresClient';
import { Logger } from '../../infrastructure/logging/Logger';
import { ParkingLotRepository } from '../../infrastructure/database/ParkingLotRepository';
import { TicketRepository } from '../../infrastructure/database/TicketRepository';
import { CreateParkingLot } from '../../application/use-cases/CreateParkingLot';
import { ParkCar } from '../../application/use-cases/ParkCar';
import { LeaveParkingSlot } from '../../application/use-cases/LeaveParkingSlot';
import { GetParkingStatus } from '../../application/use-cases/GetParkingStatus';
import { GetPlatesBySize } from '../../application/use-cases/GetPlatesBySize';
import { GetSlotsBySize } from '../../application/use-cases/GetSlotsBySize';
import { ParkingController } from '../../infrastructure/http/controllers/ParkingController';
import { createParkingRoutes } from '../../infrastructure/http/routes/parking.routes';
import { transactionIdMiddleware } from '../../infrastructure/http/middlewares/transactionId';
import { errorHandler } from '../../infrastructure/http/middlewares/errorHandler';

export interface TestContext {
    app: Express;
    db: PostgresClient;
    parkingLotRepo: ParkingLotRepository;
    ticketRepo: TicketRepository;
}

export async function setupTestApp(): Promise<TestContext> {
    const logger = new Logger();

    const dbConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        user: process.env.DB_USER || 'parking_user',
        password: process.env.DB_PASSWORD || 'parking_pass',
        database: process.env.DB_NAME || 'parking_lot',
    };

    const db = new PostgresClient(dbConfig);
    await db.connect();

    const parkingLotRepo = new ParkingLotRepository(db);
    const ticketRepo = new TicketRepository(db);

    const createParkingLotUseCase = new CreateParkingLot(parkingLotRepo, logger);
    const parkCarUseCase = new ParkCar(parkingLotRepo, ticketRepo, logger);
    const leaveParkingSlotUseCase = new LeaveParkingSlot(
        ticketRepo,
        parkingLotRepo,
        logger
    );
    const getParkingStatusUseCase = new GetParkingStatus(
        parkingLotRepo,
        ticketRepo,
        logger
    );
    const getPlatesBySizeUseCase = new GetPlatesBySize(ticketRepo, logger);
    const getSlotsBySizeUseCase = new GetSlotsBySize(ticketRepo, logger);

    const parkingController = new ParkingController(
        createParkingLotUseCase,
        parkCarUseCase,
        leaveParkingSlotUseCase,
        getParkingStatusUseCase,
        getPlatesBySizeUseCase,
        getSlotsBySizeUseCase,
        logger
    );

    const app: Express = express();
    app.use(express.json());
    app.use(transactionIdMiddleware);

    const parkingRoutes = createParkingRoutes(parkingController);
    app.use('/api', parkingRoutes);
    app.use(errorHandler);

    return { app, db, parkingLotRepo, ticketRepo };
}

export async function cleanDatabase(db: PostgresClient): Promise<void> {
    const pool = db.getPool();
    await pool.query('DELETE FROM tickets');
    await pool.query('DELETE FROM parking_slots');
    await pool.query('DELETE FROM parking_lot_config');
}

export async function teardownTestApp(context: TestContext): Promise<void> {
    await cleanDatabase(context.db);
    await context.db.disconnect();
}
