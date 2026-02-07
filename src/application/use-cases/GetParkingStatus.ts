import { IParkingLotRepository } from '../interfaces/IParkingLotRepository';
import { ITicketRepository } from '../interfaces/ITicketRepository';
import { ILogger } from '../../infrastructure/logging/Logger';
import { CarSize } from '../../shared/types';
import { ParkingLotNotConfiguredError } from '../../shared/errors';

export interface GetParkingStatusInput {
    transactionId: string;
}

export interface SlotInfo {
    slotNumber: number;
    isOccupied: boolean;
    plateNumber?: string;
    carSize?: CarSize;
}

export interface GetParkingStatusOutput {
    totalSlots: number;
    occupiedSlots: number;
    availableSlots: number;
    slots: SlotInfo[];
}

export class GetParkingStatus {
    constructor(
        private readonly parkingLotRepo: IParkingLotRepository,
        private readonly ticketRepo: ITicketRepository,
        private readonly logger: ILogger
    ) { }

    async execute(input: GetParkingStatusInput): Promise<GetParkingStatusOutput> {
        const { transactionId } = input;
        const startTime = Date.now();

        this.logger.info('GetParkingStatus use case started', {
            transactionId
        });

        // Get parking lot configuration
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

        // Get all slots with their status
        const slots = await this.parkingLotRepo.getAllSlots();

        this.logger.debug('All slots retrieved', {
            transactionId,
            slotCount: slots.length
        });

        // Get all active tickets
        const activeTickets = await this.ticketRepo.findAllActive();

        this.logger.debug('Active tickets retrieved', {
            transactionId,
            activeTicketCount: activeTickets.length
        });

        // Create a map of slot number to ticket for quick lookup
        const ticketBySlot = new Map(
            activeTickets.map(ticket => [ticket.slotNumber, ticket])
        );

        // Build slot info array with plate numbers and car sizes for occupied slots
        const slotInfos: SlotInfo[] = slots.map(slot => {
            const ticket = ticketBySlot.get(slot.slotNumber);

            if (slot.isOccupied && ticket) {
                return {
                    slotNumber: slot.slotNumber,
                    isOccupied: true,
                    plateNumber: ticket.plateNumber.getValue(),
                    carSize: ticket.carSize
                };
            }

            return {
                slotNumber: slot.slotNumber,
                isOccupied: slot.isOccupied
            };
        });

        // Calculate counts
        const occupiedSlots = slots.filter(slot => slot.isOccupied).length;
        const availableSlots = parkingLot.totalSlots - occupiedSlots;

        const duration = Date.now() - startTime;
        this.logger.info('GetParkingStatus use case completed', {
            transactionId,
            duration,
            totalSlots: parkingLot.totalSlots,
            occupiedSlots,
            availableSlots
        });

        return {
            totalSlots: parkingLot.totalSlots,
            occupiedSlots,
            availableSlots,
            slots: slotInfos
        };
    }
}
