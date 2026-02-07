import { setupTestDatabase, cleanDatabase, teardownTestDatabase, TestDependencies } from './testHelpers.helper';
import { ParkingLotAlreadyExistsError, ValidationError } from '../../../shared/errors';

describe('CreateParkingLot Use Case', () => {
    let deps: TestDependencies;

    beforeAll(async () => {
        deps = await setupTestDatabase();
    });

    afterAll(async () => {
        await teardownTestDatabase(deps.postgresClient);
    });

    beforeEach(async () => {
        await cleanDatabase(deps.postgresClient);
    });

    it('should create a parking lot with valid configuration', async () => {
        const result = await deps.createParkingLot.execute({
            totalSlots: 10,
            smallSlots: 4,
            mediumSlots: 3,
            largeSlots: 3,
            transactionId: 'test-txn-1'
        });

        expect(result.totalSlots).toBe(10);
        expect(result.smallSlots).toBe(4);
        expect(result.mediumSlots).toBe(3);
        expect(result.largeSlots).toBe(3);
        expect(result.createdAt).toBeDefined();
    });

    it('should reject creation when parking lot already exists', async () => {
        await deps.createParkingLot.execute({
            totalSlots: 10,
            smallSlots: 4,
            mediumSlots: 3,
            largeSlots: 3,
            transactionId: 'test-txn-1'
        });

        await expect(
            deps.createParkingLot.execute({
                totalSlots: 20,
                smallSlots: 8,
                mediumSlots: 6,
                largeSlots: 6,
                transactionId: 'test-txn-2'
            })
        ).rejects.toThrow(ParkingLotAlreadyExistsError);
    });

    it('should reject invalid slot distribution', async () => {
        await expect(
            deps.createParkingLot.execute({
                totalSlots: 10,
                smallSlots: 4,
                mediumSlots: 3,
                largeSlots: 2, // Sum is 9, not 10
                transactionId: 'test-txn-1'
            })
        ).rejects.toThrow(ValidationError);
    });
});
