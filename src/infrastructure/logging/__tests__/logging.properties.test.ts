import fc from 'fast-check';
import { Logger, LogContext } from '../Logger';

describe('Logging Properties', () => {
    let consoleLogSpy: jest.SpyInstance;
    let logger: Logger;

    beforeEach(() => {
        consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
        logger = new Logger();
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
    });

    // Feature: parking-lot-management-system, Property 31: JSON log format
    it('should output all logs in valid JSON format', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 1, maxLength: 100 }),
                fc.record({
                    transactionId: fc.option(fc.uuid(), { nil: undefined }),
                    plateNumber: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: undefined }),
                    carSize: fc.option(fc.constantFrom('SMALL', 'MEDIUM', 'LARGE'), { nil: undefined }),
                    slotNumber: fc.option(fc.integer({ min: 1, max: 100 }), { nil: undefined }),
                }),
                fc.constantFrom('info', 'debug', 'warn', 'error') as fc.Arbitrary<'info' | 'debug' | 'warn' | 'error'>,
                (message, context, level) => {
                    // Action: Log a message
                    logger[level](message, context);

                    // Assert: Output should be valid JSON
                    expect(consoleLogSpy).toHaveBeenCalled();
                    const logOutput = consoleLogSpy.mock.calls[0][0];
                    expect(() => JSON.parse(logOutput)).not.toThrow();

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 32: Required log fields
    it('should include timestamp, level, message, and transactionId in every log entry', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 1, maxLength: 100 }),
                fc.uuid(),
                fc.constantFrom('info', 'debug', 'warn', 'error') as fc.Arbitrary<'info' | 'debug' | 'warn' | 'error'>,
                (message, transactionId, level) => {
                    // Action: Log with transaction ID
                    logger[level](message, { transactionId });

                    // Assert: Log should have required fields
                    const logOutput = JSON.parse(consoleLogSpy.mock.calls[0][0]);
                    expect(logOutput).toHaveProperty('timestamp');
                    expect(logOutput).toHaveProperty('level');
                    expect(logOutput).toHaveProperty('message');
                    expect(logOutput).toHaveProperty('transactionId');
                    expect(logOutput.message).toBe(message);
                    expect(logOutput.transactionId).toBe(transactionId);

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 33: INFO level logging for API events
    it('should use INFO level for API events', () => {
        fc.assert(
            fc.property(
                fc.constantFrom(
                    'API request received',
                    'API response sent',
                    'use case started',
                    'use case completed'
                ),
                fc.uuid(),
                (message, transactionId) => {
                    // Action: Log API event at INFO level
                    logger.info(message, { transactionId });

                    // Assert: Level should be INFO
                    const logOutput = JSON.parse(consoleLogSpy.mock.calls[0][0]);
                    expect(logOutput.level).toBe('INFO');

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 34: DEBUG level logging for internal operations
    it('should use DEBUG level for internal operations', () => {
        fc.assert(
            fc.property(
                fc.constantFrom(
                    'Transaction started',
                    'Transaction committed',
                    'Transaction rolled back',
                    'Slot allocated and locked',
                    'Database operation completed'
                ),
                fc.uuid(),
                (message, transactionId) => {
                    // Action: Log internal operation at DEBUG level
                    logger.debug(message, { transactionId });

                    // Assert: Level should be DEBUG
                    const logOutput = JSON.parse(consoleLogSpy.mock.calls[0][0]);
                    expect(logOutput.level).toBe('DEBUG');

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 35: ERROR level logging with stack traces
    it('should use ERROR level for exceptions and include stack traces', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 1, maxLength: 100 }),
                fc.uuid(),
                fc.string({ minLength: 1, maxLength: 50 }),
                fc.string({ minLength: 1, maxLength: 100 }),
                (message, transactionId, errorName, errorMessage) => {
                    // Create a mock error with stack trace
                    const error = new Error(errorMessage);
                    error.name = errorName;

                    // Action: Log error at ERROR level
                    logger.error(message, {
                        transactionId,
                        error: {
                            name: error.name,
                            message: error.message,
                            stack: error.stack,
                        },
                    });

                    // Assert: Level should be ERROR and include error details
                    const logOutput = JSON.parse(consoleLogSpy.mock.calls[0][0]);
                    expect(logOutput.level).toBe('ERROR');
                    expect(logOutput.context.error).toBeDefined();
                    expect(logOutput.context.error.name).toBe(errorName);
                    expect(logOutput.context.error.message).toBe(errorMessage);
                    expect(logOutput.context.error.stack).toBeDefined();

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 36: Use case completion duration logging
    it('should include duration in milliseconds for use case completion logs', () => {
        fc.assert(
            fc.property(
                fc.constantFrom(
                    'ParkCar use case completed',
                    'LeaveParkingSlot use case completed',
                    'CreateParkingLot use case completed'
                ),
                fc.uuid(),
                fc.integer({ min: 0, max: 10000 }),
                (message, transactionId, duration) => {
                    // Action: Log use case completion with duration
                    logger.info(message, { transactionId, duration });

                    // Assert: Duration should be present and non-negative
                    const logOutput = JSON.parse(consoleLogSpy.mock.calls[0][0]);
                    expect(logOutput.context.duration).toBeDefined();
                    expect(logOutput.context.duration).toBeGreaterThanOrEqual(0);
                    expect(typeof logOutput.context.duration).toBe('number');

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });

    // Feature: parking-lot-management-system, Property 37: Contextual logging
    it('should include relevant context (plateNumber, carSize, slotNumber, ticketNumber) in log entries', () => {
        fc.assert(
            fc.property(
                fc.string({ minLength: 1, maxLength: 100 }),
                fc.uuid(),
                fc.record({
                    plateNumber: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: undefined }),
                    carSize: fc.option(fc.constantFrom('SMALL', 'MEDIUM', 'LARGE'), { nil: undefined }),
                    slotNumber: fc.option(fc.integer({ min: 1, max: 100 }), { nil: undefined }),
                    ticketNumber: fc.option(fc.uuid(), { nil: undefined }),
                }),
                (message, transactionId, contextData) => {
                    // Action: Log with contextual information
                    const context: LogContext = { transactionId, ...contextData };
                    logger.info(message, context);

                    // Assert: Context should include provided fields
                    const logOutput = JSON.parse(consoleLogSpy.mock.calls[0][0]);

                    if (contextData.plateNumber) {
                        expect(logOutput.context.plateNumber).toBe(contextData.plateNumber);
                    }
                    if (contextData.carSize) {
                        expect(logOutput.context.carSize).toBe(contextData.carSize);
                    }
                    if (contextData.slotNumber) {
                        expect(logOutput.context.slotNumber).toBe(contextData.slotNumber);
                    }
                    if (contextData.ticketNumber) {
                        expect(logOutput.context.ticketNumber).toBe(contextData.ticketNumber);
                    }

                    consoleLogSpy.mockClear();
                }
            ),
            { numRuns: 100 }
        );
    });
});
