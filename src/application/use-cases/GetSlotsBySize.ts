import { ITicketRepository } from '../interfaces/ITicketRepository';
import { ILogger } from '../../infrastructure/logging/Logger';
import { CarSize } from '../../shared/types';
import { InvalidCarSizeError } from '../../shared/errors';

export interface GetSlotsBySizeInput {
    carSize: CarSize;
    transactionId: string;
}

export interface GetSlotsBySizeOutput {
    carSize: CarSize;
    slotNumbers: number[];
}

export class GetSlotsBySize {
    constructor(
        private readonly ticketRepo: ITicketRepository,
        private readonly logger: ILogger
    ) { }

    async execute(input: GetSlotsBySizeInput): Promise<GetSlotsBySizeOutput> {
        const { carSize, transactionId } = input;
        const startTime = Date.now();

        this.logger.info('GetSlotsBySize use case started', {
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

        // Extract slot numbers
        const slotNumbers = tickets.map(ticket => ticket.slotNumber);

        const duration = Date.now() - startTime;
        this.logger.info('GetSlotsBySize use case completed', {
            transactionId,
            duration,
            carSize,
            resultCount: slotNumbers.length
        });

        return {
            carSize,
            slotNumbers
        };
    }
}
