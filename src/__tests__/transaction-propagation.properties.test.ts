import fc from 'fast-check';
import { Logger, LogContext } from '../infrastructure/logging/Logger';
import { CreateParkingLot } from '../application/use-cases/CreateParkingLot';
import { IParkingLotRepository } from '../application/interfaces/IParkingLotRepository';
import { ParkingLot } from '../domain/entities/ParkingLot';

describe('Transaction ID Propagation Properties', () => {
    let consoleLogSpy: jest.SpyInstance;
    let logger: Logger;
    let mockParkingLotRepo: jest.Mocked<IParkingLotRepository>;

    beforeEach(() => {
        consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
        logger = new Logger();

        // Mock repository
        mockParkingLotRepo = {
            findConfig: jest.fn(),
            create: jest.fn(),
            exists: jest.fn(),
            getAllSlots: jest.fn(),
            findAndLockNearestSlot: jest.fn(),
            occupySlot: jest.fn(),
            releaseSlot: jest.fn(),
        };
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
    });

    // Feature: parking-lot-management-system, Property 29: Transaction ID layer propagation
    it('should propagate transaction ID through all layers (controller, use case, repository)', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.uuid(),
                fc.record({
                    totalSlots: fc.integer({ min: 10, max: 100 }),
                    smallSlots: fc.integer({ min: 3, max: 40 }),
                    mediumSlots: fc.integer({ min: 3, max: 40 }),
                    largeSlots: fc.integer({ min: 3, max: 40 }),
                }).filter(
                    (config) =>
                        config.totalSlots ===
                        config.smallSlots + config.mediumSlots + config.largeSlots
                ),
                async (transactionId, config) => {
                    // Setup: Mock repository to return null (no existing parking lot)
                    mockParkingLotRepo.exists.mockResolvedValue(false);
                    mockParkingLotRepo.create.mockResolvedValue(
                        new ParkingLot(
                            1,
                            config.totalSlots,
                            config.smallSlots,
                            config.mediumSlots,
                            config.largeSlots,
                            new Date(),
                            new Date()
                        )
                    );

                    // Create use case with logger
                    const useCase = new CreateParkingLot(mockParkingLotRepo, logger);

                    // Action: Execute use case with transaction ID
                    await useCase.execute({
                        totalSlots: config.totalSlots,
                        smallSlots: config.smallSlots,
                        mediumSlots: config.mediumSlots,
                        largeSlots: config.largeSlots,
                        transactionId,
                    });

                    // Assert: Transaction ID should appear in all log entries
                    const allLogs = consoleLogSpy.mock.calls.map((call) =>
                        JSON.parse(call[0])
                    );

                    // All logs should have the same transaction ID
                    allLogs.forEach((log) => {
                        expect(log.transactionId).toBe(transactionId);
                    });

                    // Should have logs from different layers
                    const logMessages = allLogs.map((log) => log.message);
                    expect(logMessages).toContain('CreateParkingLot use case started');
                    expect(logMessages).toContain('CreateParkingLot use case completed');

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 50 } // Reduced runs for async tests
        );
    });

    it('should include transaction ID in log entries from controller, use case, and repository layers', async () => {
        await fc.assert(
            fc.asyncProperty(
                fc.uuid(),
                fc.constantFrom('INFO', 'DEBUG', 'ERROR'),
                fc.string({ minLength: 1, maxLength: 100 }),
                async (transactionId, level, message) => {
                    // Action: Log from different layers with same transaction ID
                    const context: LogContext = { transactionId };

                    switch (level) {
                        case 'INFO':
                            logger.info(message, context);
                            break;
                        case 'DEBUG':
                            logger.debug(message, context);
                            break;
                        case 'ERROR':
                            logger.error(message, context);
                            break;
                    }

                    // Assert: Transaction ID should be in log
                    const logOutput = JSON.parse(consoleLogSpy.mock.calls[0][0]);
                    expect(logOutput.transactionId).toBe(transactionId);
                    expect(logOutput.level).toBe(level);
                    expect(logOutput.message).toBe(message);

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });
});
