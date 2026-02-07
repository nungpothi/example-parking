import { IParkingLotRepository } from '../interfaces/IParkingLotRepository';
import { ITicketRepository } from '../interfaces/ITicketRepository';
import { ILogger } from '../../infrastructure/logging/Logger';
import { PlateNumber } from '../../domain/value-objects/PlateNumber';
import { Ticket } from '../../domain/entities/Ticket';
import { CarSize } from '../../shared/types';
import {
    ParkingLotNotConfiguredError,
    CarAlreadyParkedError,
    NoAvailableSlotError
} from '../../shared/errors';
import { PoolClient } from 'pg';

export interface ParkCarInput {
    plateNumber: string;
    carSize: CarSize;
    transactionId: string;
}

export interface ParkCarOutput {
    ticketNumber: string;
    slotNumber: number;
    plateNumber: string;
    carSize: CarSize;
    entryTime: string;
}

export class ParkCar {
    constructor(
        private readonly parkingLotRepo: IParkingLotRepository,
        private readonly ticketRepo: ITicketRepository,
        private readonly logger: ILogger
    ) { }

    async execute(input: ParkCarInput): Promise<ParkCarOutput> {
        const { plateNumber: plateNumberStr, carSize, transactionId } = input;
        const startTime = Date.now();

        this.logger.info('ParkCar use case started', {
            transactionId,
            plateNumber: plateNumberStr,
            carSize
        });

        // Create plate number value object (validates format)
        const plateNumber = PlateNumber.create(plateNumberStr);

        // Check if parking lot configured
        const parkingLot = await this.parkingLotRepo.findConfig();
        if (!parkingLot) {
            this.logger.error('Parking lot not configured', {
                transactionId,
                error: {
                    name: 'ParkingLotNotConfiguredError',
                    message: 'Parking lot has not been configured'
                }
            });
            throw new ParkingLotNotConfiguredError();
        }

        this.logger.debug('Parking lot configuration retrieved', {
            transactionId,
            totalSlots: parkingLot.totalSlots
        });

        // Check if plate already has active ticket
        const existingTicket = await this.ticketRepo.findActiveByPlateNumber(plateNumber);
        if (existingTicket) {
            this.logger.error('Car already parked', {
                transactionId,
                plateNumber: plateNumberStr,
                existingTicketNumber: existingTicket.ticketNumber,
                error: {
                    name: 'CarAlreadyParkedError',
                    message: 'This car is already parked'
                }
            });
            throw new CarAlreadyParkedError(plateNumberStr);
        }

        // Calculate maxSlot based on car size
        const allowedRange = parkingLot.getAllowedSlotRange(carSize);
        const maxSlot = allowedRange.max;

        this.logger.debug('Slot allocation range calculated', {
            transactionId,
            carSize,
            maxSlot
        });

        let client: PoolClient | null = null;

        try {
            // Begin transaction
            client = await this.ticketRepo.beginTransaction();

            this.logger.debug('Transaction started', {
                transactionId
            });

            // Find and lock nearest available slot
            const slot = await this.parkingLotRepo.findAndLockNearestSlot(maxSlot, client);

            if (!slot) {
                // No slot available, rollback and throw error
                await this.ticketRepo.rollbackTransaction(client);
                client = null; // Prevent double rollback in catch block
                this.logger.error('No available slots', {
                    transactionId,
                    carSize,
                    maxSlot,
                    error: {
                        name: 'NoAvailableSlotError',
                        message: `No available slots for car size ${carSize}`
                    }
                });
                throw new NoAvailableSlotError(carSize);
            }

            this.logger.debug('Slot allocated and locked', {
                transactionId,
                slotNumber: slot.slotNumber
            });

            // Create ticket entity
            const ticket = Ticket.create(slot.slotNumber, plateNumber, carSize);

            this.logger.debug('Ticket created', {
                transactionId,
                ticketNumber: ticket.ticketNumber,
                slotNumber: slot.slotNumber
            });

            // Insert ticket into database
            await this.ticketRepo.create(ticket, client);

            // Mark slot as occupied
            await this.parkingLotRepo.occupySlot(slot.slotNumber, client);

            this.logger.debug('Slot marked as occupied', {
                transactionId,
                slotNumber: slot.slotNumber
            });

            // Commit transaction
            await this.ticketRepo.commitTransaction(client);

            this.logger.debug('Transaction committed', {
                transactionId
            });

            const duration = Date.now() - startTime;
            this.logger.info('ParkCar use case completed', {
                transactionId,
                duration,
                ticketNumber: ticket.ticketNumber,
                slotNumber: slot.slotNumber,
                plateNumber: plateNumberStr,
                carSize
            });

            return {
                ticketNumber: ticket.ticketNumber,
                slotNumber: slot.slotNumber,
                plateNumber: plateNumberStr,
                carSize,
                entryTime: ticket.entryTime.toISOString()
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
