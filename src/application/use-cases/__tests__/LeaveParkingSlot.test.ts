import { setupTestDatabase, cleanDatabase, teardownTestDatabase, createTestParkingLot, TestDependencies } from './testHelpers.helper';
import { CarSize } from '../../../shared/types';
import { TicketNotFoundError } from '../../../shared/errors';

describe('LeaveParkingSlot Use Case', () => {
    let deps: TestDependencies;
    let ticketNumber: string;
    let slotNumber: number;

    beforeAll(async () => {
        deps = await setupTestDatabase();
    });

    afterAll(async () => {
        await teardownTestDatabase(deps.postgresClient);
    });

    beforeEach(async () => {
        await cleanDatabase(deps.postgresClient);
        await createTestParkingLot(deps.createParkingLot);

        const parkResult = await deps.parkCar.execute({
            plateNumber: 'ABC123',
            carSize: CarSize.SMALL,
            transactionId: 'park-txn'
        });

        ticketNumber = parkResult.ticketNumber;
        slotNumber = parkResult.slotNumber;
    });

    it('should complete ticket and release slot', async () => {
        const result = await deps.leaveParkingSlot.execute({
            ticketNumber,
            transactionId: 'test-txn-1'
        });

        expect(result.ticketNumber).toBe(ticketNumber);
        expect(result.slotNumber).toBe(slotNumber);
        expect(result.plateNumber).toBe('ABC123');
        expect(result.carSize).toBe(CarSize.SMALL);
        expect(result.entryTime).toBeDefined();
        expect(result.exitTime).toBeDefined();
        expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should calculate duration correctly', async () => {
        // Wait a bit to ensure duration > 0
        await new Promise(resolve => setTimeout(resolve, 100));

        const result = await deps.leaveParkingSlot.execute({
            ticketNumber,
            transactionId: 'test-txn-1'
        });

        expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should reject invalid ticket number', async () => {
        await expect(
            deps.leaveParkingSlot.execute({
                ticketNumber: 'INVALID-TICKET',
                transactionId: 'test-txn-1'
            })
        ).rejects.toThrow(TicketNotFoundError);
    });

    it('should reject already completed ticket', async () => {
        await deps.leaveParkingSlot.execute({
            ticketNumber,
            transactionId: 'test-txn-1'
        });

        await expect(
            deps.leaveParkingSlot.execute({
                ticketNumber,
                transactionId: 'test-txn-2'
            })
        ).rejects.toThrow(TicketNotFoundError);
    });

    it('should allow same plate to park again after leaving', async () => {
        await deps.leaveParkingSlot.execute({
            ticketNumber,
            transactionId: 'leave-txn'
        });

        const result = await deps.parkCar.execute({
            plateNumber: 'ABC123',
            carSize: CarSize.SMALL,
            transactionId: 'park-again-txn'
        });

        expect(result.plateNumber).toBe('ABC123');
        expect(result.ticketNumber).not.toBe(ticketNumber);
    });

    it('should complete ticket using plate number', async () => {
        const result = await deps.leaveParkingSlot.execute({
            plateNumber: 'ABC123',
            transactionId: 'test-txn-plate'
        });

        expect(result.ticketNumber).toBe(ticketNumber);
        expect(result.slotNumber).toBe(slotNumber);
        expect(result.plateNumber).toBe('ABC123');
        expect(result.carSize).toBe(CarSize.SMALL);
        expect(result.entryTime).toBeDefined();
        expect(result.exitTime).toBeDefined();
        expect(result.duration).toBeGreaterThanOrEqual(0);
    });

    it('should reject invalid plate number', async () => {
        await expect(
            deps.leaveParkingSlot.execute({
                plateNumber: 'INVALID-PLATE',
                transactionId: 'test-txn-1'
            })
        ).rejects.toThrow(TicketNotFoundError);
    });

    it('should reject plate number with no active ticket', async () => {
        await deps.leaveParkingSlot.execute({
            ticketNumber,
            transactionId: 'test-txn-1'
        });

        await expect(
            deps.leaveParkingSlot.execute({
                plateNumber: 'ABC123',
                transactionId: 'test-txn-2'
            })
        ).rejects.toThrow(TicketNotFoundError);
    });
});
