import { CarSize } from '../../shared/types';

export class ParkingSlot {
    constructor(
        public readonly id: string,
        public readonly slotNumber: number,
        public readonly maxCarSize: CarSize,
        public isOccupied: boolean,
        public readonly createdAt: Date
    ) { }

    occupy(): void {
        this.isOccupied = true;
    }

    release(): void {
        this.isOccupied = false;
    }
}
