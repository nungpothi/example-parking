import { CarSize, TicketStatus } from '../../shared/types';
import { PlateNumber } from '../value-objects/PlateNumber';
import { randomUUID } from 'crypto';

export class Ticket {
    constructor(
        public readonly id: string,
        public readonly ticketNumber: string,
        public readonly slotNumber: number,
        public readonly plateNumber: PlateNumber,
        public readonly carSize: CarSize,
        public status: TicketStatus,
        public readonly entryTime: Date,
        public exitTime: Date | null,
        public readonly createdAt: Date,
        public readonly updatedAt: Date
    ) { }

    static create(
        slotNumber: number,
        plateNumber: PlateNumber,
        carSize: CarSize
    ): Ticket {
        const now = new Date();
        const id = randomUUID();
        const ticketNumber = `TKT-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

        return new Ticket(
            id,
            ticketNumber,
            slotNumber,
            plateNumber,
            carSize,
            TicketStatus.ACTIVE,
            now,
            null,
            now,
            now
        );
    }

    complete(): void {
        this.status = TicketStatus.COMPLETED;
        this.exitTime = new Date();
    }

    getDuration(): number {
        if (!this.exitTime) {
            throw new Error('Cannot calculate duration for active ticket');
        }

        const durationMs = this.exitTime.getTime() - this.entryTime.getTime();
        return Math.floor(durationMs / 60000); // Convert milliseconds to minutes
    }

    isActive(): boolean {
        return this.status === TicketStatus.ACTIVE;
    }
}
