import { ITicketRepository } from '../interfaces/ITicketRepository';
import { IParkingLotRepository } from '../interfaces/IParkingLotRepository';
import { ILogger } from '../../infrastructure/logging/Logger';
import { CarSize } from '../../shared/types';
import { TicketNotFoundError } from '../../shared/errors';
import { PoolClient } from 'pg';

export interface LeaveParkingSlotInput {
    ticketNumber?: string;
    plateNumber?: string;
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
        const { ticketNumber, plateNumber, transactionId } = input;
        const startTime = Date.now();

        this.logger.info('LeaveParkingSlot use case started', {
            transactionId,
            ticketNumber,
            plateNumber
        });

        // Find ticket by ticket number or plate number
        let ticket;
        if (ticketNumber) {
            ticket = await this.ticketRepo.findByTicketNumber(ticketNumber);
            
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
        } else if (plateNumber) {
            const { PlateNumber } = await import('../../domain/value-objects/PlateNumber');
            const plateNumberVO = PlateNumber.create(plateNumber);
            ticket = await this.ticketRepo.findActiveByPlateNumber(plateNumberVO);
            
            if (!ticket) {
                this.logger.error('Active ticket not found for plate number', {
                    transactionId,
                    plateNumber,
                    error: {
                        name: 'TicketNotFoundError',
                        message: 'Active ticket not found for this plate number'
                    }
                });
                throw new TicketNotFoundError(plateNumber);
            }
        }

        // Check if ticket is already completed (only needed when searching by ticket number)
        if (ticketNumber && !ticket!.isActive()) {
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
            ticketNumber: ticket!.ticketNumber,
            slotNumber: ticket!.slotNumber,
            plateNumber: ticket!.plateNumber.getValue()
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
                ticket!.ticketNumber,
                exitTime,
                client
            );

            this.logger.debug('Ticket marked as completed', {
                transactionId,
                ticketNumber: completedTicket.ticketNumber,
                exitTime: exitTime.toISOString()
            });

            // Calculate duration
            const duration = completedTicket.getDuration();

            this.logger.debug('Duration calculated', {
                transactionId,
                ticketNumber: completedTicket.ticketNumber,
                duration
            });

            // Mark slot as unoccupied
            await this.parkingLotRepo.releaseSlot(ticket!.slotNumber, client);

            this.logger.debug('Slot released', {
                transactionId,
                slotNumber: ticket!.slotNumber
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
                ticketNumber: completedTicket.ticketNumber,
                slotNumber: ticket!.slotNumber,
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
