import { setupTestDatabase, cleanDatabase, teardownTestDatabase, createTestParkingLot, TestDependencies } from './testHelpers.helper';
import { CarSize } from '../../../shared/types';
import { ParkingLotNotConfiguredError } from '../../../shared/errors';

describe('GetParkingStatus Use Case', () => {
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

    it('should return status with no cars parked', async () => {
        const result = await deps.getParkingStatus.execute({
            transactionId: 'test-txn-1'
        });

        expect(result.totalSlots).toBe(10);
        expect(result.occupiedSlots).toBe(0);
        expect(result.availableSlots).toBe(10);
        expect(result.slots).toHaveLength(10);
    });

    it('should return status with cars parked', async () => {
        await deps.parkCar.execute({
            plateNumber: 'ABC123',
            carSize: CarSize.SMALL,
            transactionId: 'park-txn-1'
        });

        await deps.parkCar.execute({
            plateNumber: 'XYZ789',
            carSize: CarSize.MEDIUM,
            transactionId: 'park-txn-2'
        });

        const result = await deps.getParkingStatus.execute({
            transactionId: 'test-txn-1'
        });

        expect(result.totalSlots).toBe(10);
        expect(result.occupiedSlots).toBe(2);
        expect(result.availableSlots).toBe(8);
        expect(result.slots).toHaveLength(10);

        const occupiedSlots = result.slots.filter(s => s.isOccupied);
        expect(occupiedSlots).toHaveLength(2);
        expect(occupiedSlots.every(s => s.plateNumber && s.carSize)).toBe(true);
    });

    it('should include plate number and car size for occupied slots', async () => {
        await deps.parkCar.execute({
            plateNumber: 'ABC123',
            carSize: CarSize.SMALL,
            transactionId: 'park-txn-1'
        });

        const result = await deps.getParkingStatus.execute({
            transactionId: 'test-txn-1'
        });

        const occupiedSlot = result.slots.find(s => s.isOccupied);
        expect(occupiedSlot).toBeDefined();
        expect(occupiedSlot!.plateNumber).toBe('ABC123');
        expect(occupiedSlot!.carSize).toBe(CarSize.SMALL);
    });

    it('should reject when parking lot not configured', async () => {
        await cleanDatabase(deps.postgresClient);

        await expect(
            deps.getParkingStatus.execute({
                transactionId: 'test-txn-1'
            })
        ).rejects.toThrow(ParkingLotNotConfiguredError);
    });
});
