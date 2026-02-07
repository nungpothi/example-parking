import { ITicketRepository } from '../interfaces/ITicketRepository';
import { ILogger } from '../../infrastructure/logging/Logger';
import { CarSize } from '../../shared/types';
import { InvalidCarSizeError } from '../../shared/errors';

export interface GetPlatesBySizeInput {
    carSize: CarSize;
    transactionId: string;
}

export interface GetPlatesBySizeOutput {
    carSize: CarSize;
    plateNumbers: string[];
}

export class GetPlatesBySize {
    constructor(
        private readonly ticketRepo: ITicketRepository,
        private readonly logger: ILogger
    ) { }

    async execute(input: GetPlatesBySizeInput): Promise<GetPlatesBySizeOutput> {
        const { carSize, transactionId } = input;
        const startTime = Date.now();

        this.logger.info('GetPlatesBySize use case started', {
            transactionId,
            carSize
        });

        // Validate car size
        if (!Object.values(CarSize).includes(carSize)) {
            this.logger.error('Invalid car size', {
                transactionId,
                carSize,
                error: {
                    name: 'InvalidCarSizeError',
                    message: `Invalid car size: ${carSize}`
                }
            });
            throw new InvalidCarSizeError(carSize);
        }

        // Query active tickets by car size
        const tickets = await this.ticketRepo.findActiveByCarSize(carSize);

        this.logger.debug('Active tickets retrieved by car size', {
            transactionId,
            carSize,
            ticketCount: tickets.length
        });

        // Extract plate numbers
        const plateNumbers = tickets.map(ticket => ticket.plateNumber.getValue());

        const duration = Date.now() - startTime;
        this.logger.info('GetPlatesBySize use case completed', {
            transactionId,
            duration,
            carSize,
            resultCount: plateNumbers.length
        });

        return {
            carSize,
            plateNumbers
        };
    }
}
