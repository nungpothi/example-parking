import { ITicketRepository } from '../interfaces/ITicketRepository';
import { IParkingLotRepository } from '../interfaces/IParkingLotRepository';
import { ILogger } from '../../infrastructure/logging/Logger';
import { CarSize } from '../../shared/types';
import { TicketNotFoundError } from '../../shared/errors';
import { PoolClient } from 'pg';

export interface LeaveParkingSlotInput {
    ticketNumber: string;
    transactionId: string;
}

export interface LeaveParkingSlotOutput {
    ticketNumber: string;
    slotNumber: number;
    plateNumber: string;
    carSize: CarSize;
    entryTime: string;
    exitTime: string;
    duration: number;
}

export class LeaveParkingSlot {
    constructor(
        private readonly ticketRepo: ITicketRepository,
        private readonly parkingLotRepo: IParkingLotRepository,
        private readonly logger: ILogger
    ) { }

    async execute(input: LeaveParkingSlotInput): Promise<LeaveParkingSlotOutput> {
        const { ticketNumber, transactionId } = input;
        const startTime = Date.now();

        this.logger.info('LeaveParkingSlot use case started', {
            transactionId,
            ticketNumber
        });

        // Find ticket by ticket number
        const ticket = await this.ticketRepo.findByTicketNumber(ticketNumber);

        if (!ticket) {
            this.logger.error('Ticket not found', {
                transactionId,
                ticketNumber,
                error: {
                    name: 'TicketNotFoundError',
                    message: 'Ticket not found'
                }
            });
            throw new TicketNotFoundError(ticketNumber);
        }

        // Check if ticket is already completed
        if (!ticket.isActive()) {
            this.logger.error('Ticket already completed', {
                transactionId,
                ticketNumber,
                error: {
                    name: 'TicketNotFoundError',
                    message: 'Ticket has already been completed'
                }
            });
            throw new TicketNotFoundError(ticketNumber);
        }

        this.logger.debug('Active ticket found', {
            transactionId,
            ticketNumber,
            slotNumber: ticket.slotNumber,
            plateNumber: ticket.plateNumber.getValue()
        });

        let client: PoolClient | null = null;

        try {
            // Begin transaction
            client = await this.ticketRepo.beginTransaction();

            this.logger.debug('Transaction started', {
                transactionId
            });

            const exitTime = new Date();

            // Update ticket to COMPLETED with exit time
            const completedTicket = await this.ticketRepo.complete(
                ticketNumber,
                exitTime,
                client
            );

            this.logger.debug('Ticket marked as completed', {
                transactionId,
                ticketNumber,
                exitTime: exitTime.toISOString()
            });

            // Calculate duration
            const duration = completedTicket.getDuration();

            this.logger.debug('Duration calculated', {
                transactionId,
                ticketNumber,
                duration
            });

            // Mark slot as unoccupied
            await this.parkingLotRepo.releaseSlot(ticket.slotNumber, client);

            this.logger.debug('Slot released', {
                transactionId,
                slotNumber: ticket.slotNumber
            });

            // Commit transaction
            await this.ticketRepo.commitTransaction(client);

            this.logger.debug('Transaction committed', {
                transactionId
            });

            const useCaseDuration = Date.now() - startTime;
            this.logger.info('LeaveParkingSlot use case completed', {
                transactionId,
                duration: useCaseDuration,
                ticketNumber,
                slotNumber: ticket.slotNumber,
                parkingDuration: duration
            });

            return {
                ticketNumber: completedTicket.ticketNumber,
                slotNumber: completedTicket.slotNumber,
                plateNumber: completedTicket.plateNumber.getValue(),
                carSize: completedTicket.carSize,
                entryTime: completedTicket.entryTime.toISOString(),
                exitTime: completedTicket.exitTime!.toISOString(),
                duration
            };
        } catch (error) {
            // Rollback transaction on any error
            if (client) {
                await this.ticketRepo.rollbackTransaction(client);
                this.logger.debug('Transaction rolled back', {
                    transactionId
                });
            }
            throw error;
        }
    }
}
