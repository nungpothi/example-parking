import express, { Express } from 'express';
import { PostgresClient } from './infrastructure/database/PostgresClient';
import { Logger } from './infrastructure/logging/Logger';
import { ParkingLotRepository } from './infrastructure/database/ParkingLotRepository';
import { TicketRepository } from './infrastructure/database/TicketRepository';
import { CreateParkingLot } from './application/use-cases/CreateParkingLot';
import { ParkCar } from './application/use-cases/ParkCar';
import { LeaveParkingSlot } from './application/use-cases/LeaveParkingSlot';
import { GetParkingStatus } from './application/use-cases/GetParkingStatus';
import { GetPlatesBySize } from './application/use-cases/GetPlatesBySize';
import { GetSlotsBySize } from './application/use-cases/GetSlotsBySize';
import { ParkingController } from './infrastructure/http/controllers/ParkingController';
import { createParkingRoutes } from './infrastructure/http/routes/parking.routes';
import { transactionIdMiddleware } from './infrastructure/http/middlewares/transactionId';
import { errorHandler } from './infrastructure/http/middlewares/errorHandler';

async function startServer(): Promise<void> {
    // Initialize logger
    const logger = new Logger();

    try {
        // Initialize database connection
        const dbConfig = {
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '5432', 10),
            user: process.env.DB_USER || 'parking_user',
            password: process.env.DB_PASSWORD || 'parking_pass',
            database: process.env.DB_NAME || 'parking_lot',
        };

        const db = new PostgresClient(dbConfig);
        await db.connect();

        logger.info('Database connected successfully', {
            host: dbConfig.host,
            database: dbConfig.database,
        });

        // Create repository instances
        const parkingLotRepo = new ParkingLotRepository(db);
        const ticketRepo = new TicketRepository(db);

        // Create use case instances with dependency injection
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

        // Create controller instance
        const parkingController = new ParkingController(
            createParkingLotUseCase,
            parkCarUseCase,
            leaveParkingSlotUseCase,
            getParkingStatusUseCase,
            getPlatesBySizeUseCase,
            getSlotsBySizeUseCase,
            logger
        );

        // Set up Express app
        const app: Express = express();

        // Middleware
        app.use(express.json());
        app.use(transactionIdMiddleware);

        // Routes
        const parkingRoutes = createParkingRoutes(parkingController);
        app.use('/api', parkingRoutes);

        // Error handler middleware (must be last)
        app.use(errorHandler);

        // Start server
        const port = parseInt(process.env.PORT || '3000', 10);
        app.listen(port, () => {
            logger.info('Server started successfully', {
                port,
                environment: process.env.NODE_ENV || 'development',
            });
            console.log(`Parking Lot Management System running on port ${port}`);
        });
    } catch (error) {
        logger.error('Failed to start server', {
            error: {
                name: error instanceof Error ? error.name : 'Unknown',
                message: error instanceof Error ? error.message : 'Unknown error',
                stack: error instanceof Error ? error.stack : undefined,
            },
        });
        process.exit(1);
    }
}

// Start the server
startServer();
