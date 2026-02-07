import { PoolClient } from 'pg';
import { ParkingLot, ParkingLotConfig } from '../../domain/entities/ParkingLot';
import { ParkingSlot } from '../../domain/entities/ParkingSlot';

export interface IParkingLotRepository {
    /**
     * Returns the parking lot configuration or null if not configured
     */
    findConfig(): Promise<ParkingLot | null>;

    /**
     * Creates parking lot and initializes all slots
     */
    create(config: ParkingLotConfig): Promise<ParkingLot>;

    /**
     * Checks if parking lot exists
     */
    exists(): Promise<boolean>;

    /**
     * Gets all slots with their current status
     */
    getAllSlots(): Promise<ParkingSlot[]>;

    /**
     * Finds and locks the nearest available slot within a range
     * Uses SELECT FOR UPDATE SKIP LOCKED for concurrency control
     * Returns null if no slots available
     */
    findAndLockNearestSlot(maxSlot: number, client: PoolClient): Promise<ParkingSlot | null>;

    /**
     * Marks a slot as occupied
     */
    occupySlot(slotNumber: number, client: PoolClient): Promise<void>;

    /**
     * Marks a slot as available
     */
    releaseSlot(slotNumber: number, client: PoolClient): Promise<void>;
}
