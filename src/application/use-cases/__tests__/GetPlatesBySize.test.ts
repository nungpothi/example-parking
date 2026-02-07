import { setupTestDatabase, cleanDatabase, teardownTestDatabase, createTestParkingLot, TestDependencies } from './testHelpers.helper';
import { CarSize } from '../../../shared/types';
import { InvalidCarSizeError } from '../../../shared/errors';

describe('GetPlatesBySize Use Case', () => {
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

    it('should return empty array when no cars parked', async () => {
        const result = await deps.getPlatesBySize.execute({
            carSize: CarSize.SMALL,
            transactionId: 'test-txn-1'
        });

        expect(result.carSize).toBe(CarSize.SMALL);
        expect(result.plateNumbers).toEqual([]);
    });

    it('should return plates for specific car size', async () => {
        await deps.parkCar.execute({
            plateNumber: 'SMALL1',
            carSize: CarSize.SMALL,
            transactionId: 'park-txn-1'
        });

        await deps.parkCar.execute({
            plateNumber: 'SMALL2',
            carSize: CarSize.SMALL,
            transactionId: 'park-txn-2'
        });

        await deps.parkCar.execute({
            plateNumber: 'MEDIUM1',
            carSize: CarSize.MEDIUM,
            transactionId: 'park-txn-3'
        });

        const result = await deps.getPlatesBySize.execute({
            carSize: CarSize.SMALL,
            transactionId: 'test-txn-1'
        });

        expect(result.carSize).toBe(CarSize.SMALL);
        expect(result.plateNumbers).toHaveLength(2);
        expect(result.plateNumbers).toContain('SMALL1');
        expect(result.plateNumbers).toContain('SMALL2');
        expect(result.plateNumbers).not.toContain('MEDIUM1');
    });

    it('should reject invalid car size', async () => {
        await expect(
            deps.getPlatesBySize.execute({
                carSize: 'INVALID' as CarSize,
                transactionId: 'test-txn-1'
            })
        ).rejects.toThrow(InvalidCarSizeError);
    });
});
