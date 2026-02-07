import { CarSize } from '../../shared/types';
import { ValidationError } from '../../shared/errors';

export interface ParkingLotConfig {
    totalSlots: number;
    smallSlots: number;
    mediumSlots: number;
    largeSlots: number;
}

export class ParkingLot {
    constructor(
        public readonly id: number,
        public readonly totalSlots: number,
        public readonly smallSlots: number,
        public readonly mediumSlots: number,
        public readonly largeSlots: number,
        public readonly createdAt: Date,
        public readonly updatedAt: Date
    ) { }

    static create(config: ParkingLotConfig): ParkingLot {
        const { totalSlots, smallSlots, mediumSlots, largeSlots } = config;

        // Validate that totalSlots equals the sum of zone slots
        if (totalSlots !== smallSlots + mediumSlots + largeSlots) {
            throw new ValidationError(
                'Total slots must equal the sum of small, medium, and large slots',
                {
                    totalSlots,
                    smallSlots,
                    mediumSlots,
                    largeSlots,
                    sum: smallSlots + mediumSlots + largeSlots
                }
            );
        }

        // Validate positive values
        if (totalSlots <= 0 || smallSlots < 0 || mediumSlots < 0 || largeSlots < 0) {
            throw new ValidationError(
                'Slot counts must be positive integers',
                { totalSlots, smallSlots, mediumSlots, largeSlots }
            );
        }

        const now = new Date();
        return new ParkingLot(
            1, // Single parking lot with id = 1
            totalSlots,
            smallSlots,
            mediumSlots,
            largeSlots,
            now,
            now
        );
    }

    getAllowedSlotRange(carSize: CarSize): { min: number; max: number } {
        switch (carSize) {
            case CarSize.SMALL:
                return { min: 1, max: this.smallSlots };
            case CarSize.MEDIUM:
                return { min: 1, max: this.smallSlots + this.mediumSlots };
            case CarSize.LARGE:
                return { min: 1, max: this.totalSlots };
            default:
                throw new ValidationError('Invalid car size', { carSize });
        }
    }
}
