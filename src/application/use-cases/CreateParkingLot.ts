import { IParkingLotRepository } from '../interfaces/IParkingLotRepository';
import { ILogger } from '../../infrastructure/logging/Logger';
import { ParkingLot, ParkingLotConfig } from '../../domain/entities/ParkingLot';
import { ParkingLotAlreadyExistsError } from '../../shared/errors';

export interface CreateParkingLotInput {
    totalSlots: number;
    smallSlots: number;
    mediumSlots: number;
    largeSlots: number;
    transactionId: string;
}

export interface CreateParkingLotOutput {
    totalSlots: number;
    smallSlots: number;
    mediumSlots: number;
    largeSlots: number;
    createdAt: string;
}

export class CreateParkingLot {
    constructor(
        private readonly parkingLotRepo: IParkingLotRepository,
        private readonly logger: ILogger
    ) { }

    async execute(input: CreateParkingLotInput): Promise<CreateParkingLotOutput> {
        const { totalSlots, smallSlots, mediumSlots, largeSlots, transactionId } = input;
        const startTime = Date.now();

        this.logger.info('CreateParkingLot use case started', {
            transactionId,
            totalSlots,
            smallSlots,
            mediumSlots,
            largeSlots
        });

        // Check if parking lot already exists
        const exists = await this.parkingLotRepo.exists();
        if (exists) {
            this.logger.error('Parking lot already exists', {
                transactionId,
                error: {
                    name: 'ParkingLotAlreadyExistsError',
                    message: 'A parking lot configuration already exists'
                }
            });
            throw new ParkingLotAlreadyExistsError();
        }

        // Validate slot distribution using domain entity
        const config: ParkingLotConfig = {
            totalSlots,
            smallSlots,
            mediumSlots,
            largeSlots
        };

        // This will throw ValidationError if invalid
        ParkingLot.create(config);

        this.logger.debug('Parking lot configuration validated', {
            transactionId,
            config
        });

        // Create parking lot and initialize slots
        const createdParkingLot = await this.parkingLotRepo.create(config);

        const duration = Date.now() - startTime;
        this.logger.info('CreateParkingLot use case completed', {
            transactionId,
            duration,
            totalSlots: createdParkingLot.totalSlots
        });

        return {
            totalSlots: createdParkingLot.totalSlots,
            smallSlots: createdParkingLot.smallSlots,
            mediumSlots: createdParkingLot.mediumSlots,
            largeSlots: createdParkingLot.largeSlots,
            createdAt: createdParkingLot.createdAt.toISOString()
        };
    }
}
