import { setupTestDatabase, cleanDatabase, teardownTestDatabase, createTestParkingLot, TestDependencies } from './testHelpers.helper';
import { CarSize } from '../../../shared/types';
import {
    ParkingLotNotConfiguredError,
    CarAlreadyParkedError,
    NoAvailableSlotError
} from '../../../shared/errors';

describe('ParkCar Use Case', () => {
    let deps: TestDependencies;

    beforeAll(async () => {
        deps = await setupTestDatabase();
    });

    afterAll(async () => {
        await teardownTestDatabase(deps.postgresClient);
    });

    beforeEach(async () => {
        await cleanDatabase(deps.postgresClient);
        await createTestParkingLot(deps.createParkingLot);
    });

    it('should park a car and return ticket details', async () => {
        const result = await deps.parkCar.execute({
            plateNumber: 'ABC123',
            carSize: CarSize.SMALL,
            transactionId: 'test-txn-1'
        });

        expect(result.ticketNumber).toBeDefined();
        expect(result.slotNumber).toBeGreaterThanOrEqual(1);
        expect(result.slotNumber).toBeLessThanOrEqual(4); // SMALL zone
        expect(result.plateNumber).toBe('ABC123');
        expect(result.carSize).toBe(CarSize.SMALL);
        expect(result.entryTime).toBeDefined();
    });

    it('should allocate SMALL car to SMALL zone only', async () => {
        const result = await deps.parkCar.execute({
            plateNumber: 'SMALL1',
            carSize: CarSize.SMALL,
            transactionId: 'test-txn-1'
        });

        expect(result.slotNumber).toBeGreaterThanOrEqual(1);
        expect(result.slotNumber).toBeLessThanOrEqual(4);
    });

    it('should allocate MEDIUM car to SMALL or MEDIUM zone', async () => {
        const result = await deps.parkCar.execute({
            plateNumber: 'MEDIUM1',
            carSize: CarSize.MEDIUM,
            transactionId: 'test-txn-1'
        });

        expect(result.slotNumber).toBeGreaterThanOrEqual(1);
        expect(result.slotNumber).toBeLessThanOrEqual(7); // SMALL + MEDIUM
    });

    it('should allocate LARGE car to any zone', async () => {
        const result = await deps.parkCar.execute({
            plateNumber: 'LARGE1',
            carSize: CarSize.LARGE,
            transactionId: 'test-txn-1'
        });

        expect(result.slotNumber).toBeGreaterThanOrEqual(1);
        expect(result.slotNumber).toBeLessThanOrEqual(10);
    });

    it('should allocate nearest available slot', async () => {
        const result1 = await deps.parkCar.execute({
            plateNumber: 'CAR1',
            carSize: CarSize.SMALL,
            transactionId: 'test-txn-1'
        });

        const result2 = await deps.parkCar.execute({
            plateNumber: 'CAR2',
            carSize: CarSize.SMALL,
            transactionId: 'test-txn-2'
        });

        expect(result1.slotNumber).toBe(1);
        expect(result2.slotNumber).toBe(2);
    });

    it('should reject parking when lot not configured', async () => {
        // Clean database to remove parking lot
        await cleanDatabase(deps.postgresClient);

        await expect(
            deps.parkCar.execute({
                plateNumber: 'ABC123',
                carSize: CarSize.SMALL,
                transactionId: 'test-txn-1'
            })
        ).rejects.toThrow(ParkingLotNotConfiguredError);
    });

    it('should reject duplicate parking for same plate', async () => {
        await deps.parkCar.execute({
            plateNumber: 'ABC123',
            carSize: CarSize.SMALL,
            transactionId: 'test-txn-1'
        });

        await expect(
            deps.parkCar.execute({
                plateNumber: 'ABC123',
                carSize: CarSize.MEDIUM,
                transactionId: 'test-txn-2'
            })
        ).rejects.toThrow(CarAlreadyParkedError);
    });

    it('should reject parking when no slots available', async () => {
        // Park 4 SMALL cars to fill SMALL zone
        for (let i = 1; i <= 4; i++) {
            await deps.parkCar.execute({
                plateNumber: `SMALL${i}`,
                carSize: CarSize.SMALL,
                transactionId: `test-txn-${i}`
            });
        }

        // Try to park 5th SMALL car
        await expect(
            deps.parkCar.execute({
                plateNumber: 'SMALL5',
                carSize: CarSize.SMALL,
                transactionId: 'test-txn-5'
            })
        ).rejects.toThrow(NoAvailableSlotError);
    });
});
