import fc from 'fast-check';
import { CreateParkingLot } from '../CreateParkingLot';
import { ParkCar } from '../ParkCar';
import { LeaveParkingSlot } from '../LeaveParkingSlot';
import { IParkingLotRepository } from '../../interfaces/IParkingLotRepository';
import { ITicketRepository } from '../../interfaces/ITicketRepository';
import { Logger } from '../../../infrastructure/logging/Logger';
import { ParkingLot } from '../../../domain/entities/ParkingLot';
import { ParkingSlot } from '../../../domain/entities/ParkingSlot';
import { Ticket } from '../../../domain/entities/Ticket';
import { PlateNumber } from '../../../domain/value-objects/PlateNumber';
import { CarSize, TicketStatus } from '../../../shared/types';
import { PoolClient } from 'pg';

describe('Response Format Properties', () => {
    let consoleLogSpy: jest.SpyInstance;
    let logger: Logger;
    let mockParkingLotRepo: jest.Mocked<IParkingLotRepository>;
    let mockTicketRepo: jest.Mocked<ITicketRepository>;
    let mockClient: Partial<PoolClient>;

    beforeEach(() => {
        consoleLogSpy = jest.spyOn(console, 'log').mockImplementation();
        logger = new Logger();

        mockClient = {} as PoolClient;

        mockParkingLotRepo = {
            findConfig: jest.fn(),
            create: jest.fn(),
            exists: jest.fn(),
            getAllSlots: jest.fn(),
            findAndLockNearestSlot: jest.fn(),
            occupySlot: jest.fn(),
            releaseSlot: jest.fn(),
        };

        mockTicketRepo = {
            create: jest.fn(),
            findActiveByPlateNumber: jest.fn(),
            findByTicketNumber: jest.fn(),
            complete: jest.fn(),
            findAllActive: jest.fn(),
            findActiveByCarSize: jest.fn(),
            beginTransaction: jest.fn(),
            commitTransaction: jest.fn(),
            rollbackTransaction: jest.fn(),
        };
    });

    afterEach(() => {
        consoleLogSpy.mockRestore();
    });

    // Feature: parking-lot-management-system, Property 44: ISO 8601 timestamp format
    describe('ISO 8601 timestamp format', () => {
        it('should format all timestamps in CreateParkingLot response as ISO 8601', async () => {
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
                    fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).filter(d => !isNaN(d.getTime())),
                    async (transactionId, config, createdAt) => {
                        // Setup
                        mockParkingLotRepo.exists.mockResolvedValue(false);
                        mockParkingLotRepo.create.mockResolvedValue(
                            new ParkingLot(
                                1,
                                config.totalSlots,
                                config.smallSlots,
                                config.mediumSlots,
                                config.largeSlots,
                                createdAt,
                                createdAt
                            )
                        );

                        const useCase = new CreateParkingLot(mockParkingLotRepo, logger);

                        // Action
                        const result = await useCase.execute({
                            totalSlots: config.totalSlots,
                            smallSlots: config.smallSlots,
                            mediumSlots: config.mediumSlots,
                            largeSlots: config.largeSlots,
                            transactionId,
                        });

                        // Assert: createdAt should be valid ISO 8601 format
                        expect(result.createdAt).toBeDefined();
                        expect(typeof result.createdAt).toBe('string');

                        // ISO 8601 format regex: YYYY-MM-DDTHH:mm:ss.sssZ or with timezone offset
                        const iso8601Regex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
                        expect(result.createdAt).toMatch(iso8601Regex);

                        // Should be parseable back to a Date
                        const parsedDate = new Date(result.createdAt);
                        expect(parsedDate).toBeInstanceOf(Date);
                        expect(isNaN(parsedDate.getTime())).toBe(false);

                        consoleLogSpy.mockClear();
                    }
                ),
                { numRuns: 50 }
            );
        });

        it('should format all timestamps in ParkCar response as ISO 8601', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.uuid(),
                    fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
                    fc.constantFrom(CarSize.SMALL, CarSize.MEDIUM, CarSize.LARGE),
                    fc.integer({ min: 1, max: 100 }),
                    fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).filter(d => !isNaN(d.getTime())),
                    async (transactionId, plateNumberStr, carSize, slotNumber, entryTime) => {
                        // Setup
                        const plateNumber = PlateNumber.create(plateNumberStr);
                        const parkingLot = new ParkingLot(1, 100, 40, 35, 25, new Date(), new Date());
                        const slot = new ParkingSlot(
                            'slot-id',
                            slotNumber,
                            CarSize.LARGE,
                            false,
                            new Date()
                        );
                        const ticket = new Ticket(
                            'ticket-id',
                            `TKT-${Date.now()}`,
                            slotNumber,
                            plateNumber,
                            carSize,
                            TicketStatus.ACTIVE,
                            entryTime,
                            null,
                            new Date(),
                            new Date()
                        );

                        mockParkingLotRepo.findConfig.mockResolvedValue(parkingLot);
                        mockTicketRepo.findActiveByPlateNumber.mockResolvedValue(null);
                        mockTicketRepo.beginTransaction.mockResolvedValue(mockClient as PoolClient);
                        mockParkingLotRepo.findAndLockNearestSlot.mockResolvedValue(slot);
                        mockTicketRepo.create.mockResolvedValue(ticket);
                        mockParkingLotRepo.occupySlot.mockResolvedValue(undefined);
                        mockTicketRepo.commitTransaction.mockResolvedValue(undefined);

                        const useCase = new ParkCar(mockParkingLotRepo, mockTicketRepo, logger);

                        // Action
                        const result = await useCase.execute({
                            plateNumber: plateNumberStr,
                            carSize,
                            transactionId,
                        });

                        // Assert: entryTime should be valid ISO 8601 format
                        expect(result.entryTime).toBeDefined();
                        expect(typeof result.entryTime).toBe('string');

                        const iso8601Regex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
                        expect(result.entryTime).toMatch(iso8601Regex);

                        const parsedDate = new Date(result.entryTime);
                        expect(parsedDate).toBeInstanceOf(Date);
                        expect(isNaN(parsedDate.getTime())).toBe(false);

                        consoleLogSpy.mockClear();
                    }
                ),
                { numRuns: 50 }
            );
        });

        it('should format all timestamps in LeaveParkingSlot response as ISO 8601', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.uuid(),
                    fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
                    fc.constantFrom(CarSize.SMALL, CarSize.MEDIUM, CarSize.LARGE),
                    fc.integer({ min: 1, max: 100 }),
                    fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).filter(d => !isNaN(d.getTime())),
                    async (transactionId, plateNumberStr, carSize, slotNumber, entryTime) => {
                        // Setup
                        const plateNumber = PlateNumber.create(plateNumberStr);
                        const ticketNumber = `TKT-${Date.now()}`;
                        const exitTime = new Date(entryTime.getTime() + 3600000); // 1 hour later

                        const activeTicket = new Ticket(
                            'ticket-id',
                            ticketNumber,
                            slotNumber,
                            plateNumber,
                            carSize,
                            TicketStatus.ACTIVE,
                            entryTime,
                            null,
                            new Date(),
                            new Date()
                        );

                        const completedTicket = new Ticket(
                            'ticket-id',
                            ticketNumber,
                            slotNumber,
                            plateNumber,
                            carSize,
                            TicketStatus.COMPLETED,
                            entryTime,
                            exitTime,
                            new Date(),
                            new Date()
                        );

                        mockTicketRepo.findByTicketNumber.mockResolvedValue(activeTicket);
                        mockTicketRepo.beginTransaction.mockResolvedValue(mockClient as PoolClient);
                        mockTicketRepo.complete.mockResolvedValue(completedTicket);
                        mockParkingLotRepo.releaseSlot.mockResolvedValue(undefined);
                        mockTicketRepo.commitTransaction.mockResolvedValue(undefined);

                        const useCase = new LeaveParkingSlot(mockTicketRepo, mockParkingLotRepo, logger);

                        // Action
                        const result = await useCase.execute({
                            ticketNumber,
                            transactionId,
                        });

                        // Assert: Both entryTime and exitTime should be valid ISO 8601 format
                        expect(result.entryTime).toBeDefined();
                        expect(typeof result.entryTime).toBe('string');
                        expect(result.exitTime).toBeDefined();
                        expect(typeof result.exitTime).toBe('string');

                        const iso8601Regex = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
                        expect(result.entryTime).toMatch(iso8601Regex);
                        expect(result.exitTime).toMatch(iso8601Regex);

                        const parsedEntryDate = new Date(result.entryTime);
                        const parsedExitDate = new Date(result.exitTime);
                        expect(parsedEntryDate).toBeInstanceOf(Date);
                        expect(parsedExitDate).toBeInstanceOf(Date);
                        expect(isNaN(parsedEntryDate.getTime())).toBe(false);
                        expect(isNaN(parsedExitDate.getTime())).toBe(false);

                        consoleLogSpy.mockClear();
                    }
                ),
                { numRuns: 50 }
            );
        });
    });

    // Feature: parking-lot-management-system, Property 45: camelCase JSON properties
    describe('camelCase JSON properties', () => {
        const isCamelCase = (str: string): boolean => {
            // Check if string follows camelCase convention
            // First letter lowercase, no underscores, no hyphens
            if (str.length === 0) return false;
            if (str[0] !== str[0].toLowerCase()) return false;
            if (str.includes('_') || str.includes('-')) return false;
            return true;
        };

        const checkAllPropertiesCamelCase = (obj: any): boolean => {
            for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                    if (!isCamelCase(key)) {
                        return false;
                    }
                    // Recursively check nested objects
                    if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
                        if (!checkAllPropertiesCamelCase(obj[key])) {
                            return false;
                        }
                    }
                }
            }
            return true;
        };

        it('should use camelCase for all properties in CreateParkingLot response', async () => {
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
                        // Setup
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

                        const useCase = new CreateParkingLot(mockParkingLotRepo, logger);

                        // Action
                        const result = await useCase.execute({
                            totalSlots: config.totalSlots,
                            smallSlots: config.smallSlots,
                            mediumSlots: config.mediumSlots,
                            largeSlots: config.largeSlots,
                            transactionId,
                        });

                        // Assert: All property names should be camelCase
                        expect(checkAllPropertiesCamelCase(result)).toBe(true);

                        // Verify expected properties exist and are camelCase
                        expect(result).toHaveProperty('totalSlots');
                        expect(result).toHaveProperty('smallSlots');
                        expect(result).toHaveProperty('mediumSlots');
                        expect(result).toHaveProperty('largeSlots');
                        expect(result).toHaveProperty('createdAt');

                        consoleLogSpy.mockClear();
                    }
                ),
                { numRuns: 50 }
            );
        });

        it('should use camelCase for all properties in ParkCar response', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.uuid(),
                    fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
                    fc.constantFrom(CarSize.SMALL, CarSize.MEDIUM, CarSize.LARGE),
                    fc.integer({ min: 1, max: 100 }),
                    async (transactionId, plateNumberStr, carSize, slotNumber) => {
                        // Setup
                        const plateNumber = PlateNumber.create(plateNumberStr);
                        const parkingLot = new ParkingLot(1, 100, 40, 35, 25, new Date(), new Date());
                        const slot = new ParkingSlot(
                            'slot-id',
                            slotNumber,
                            CarSize.LARGE,
                            false,
                            new Date()
                        );
                        const ticket = new Ticket(
                            'ticket-id',
                            `TKT-${Date.now()}`,
                            slotNumber,
                            plateNumber,
                            carSize,
                            TicketStatus.ACTIVE,
                            new Date(),
                            null,
                            new Date(),
                            new Date()
                        );

                        mockParkingLotRepo.findConfig.mockResolvedValue(parkingLot);
                        mockTicketRepo.findActiveByPlateNumber.mockResolvedValue(null);
                        mockTicketRepo.beginTransaction.mockResolvedValue(mockClient as PoolClient);
                        mockParkingLotRepo.findAndLockNearestSlot.mockResolvedValue(slot);
                        mockTicketRepo.create.mockResolvedValue(ticket);
                        mockParkingLotRepo.occupySlot.mockResolvedValue(undefined);
                        mockTicketRepo.commitTransaction.mockResolvedValue(undefined);

                        const useCase = new ParkCar(mockParkingLotRepo, mockTicketRepo, logger);

                        // Action
                        const result = await useCase.execute({
                            plateNumber: plateNumberStr,
                            carSize,
                            transactionId,
                        });

                        // Assert: All property names should be camelCase
                        expect(checkAllPropertiesCamelCase(result)).toBe(true);

                        // Verify expected properties exist and are camelCase
                        expect(result).toHaveProperty('ticketNumber');
                        expect(result).toHaveProperty('slotNumber');
                        expect(result).toHaveProperty('plateNumber');
                        expect(result).toHaveProperty('carSize');
                        expect(result).toHaveProperty('entryTime');

                        consoleLogSpy.mockClear();
                    }
                ),
                { numRuns: 50 }
            );
        });

        it('should use camelCase for all properties in LeaveParkingSlot response', async () => {
            await fc.assert(
                fc.asyncProperty(
                    fc.uuid(),
                    fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
                    fc.constantFrom(CarSize.SMALL, CarSize.MEDIUM, CarSize.LARGE),
                    fc.integer({ min: 1, max: 100 }),
                    async (transactionId, plateNumberStr, carSize, slotNumber) => {
                        // Setup
                        const plateNumber = PlateNumber.create(plateNumberStr);
                        const ticketNumber = `TKT-${Date.now()}`;
                        const entryTime = new Date();
                        const exitTime = new Date(entryTime.getTime() + 3600000);

                        const activeTicket = new Ticket(
                            'ticket-id',
                            ticketNumber,
                            slotNumber,
                            plateNumber,
                            carSize,
                            TicketStatus.ACTIVE,
                            entryTime,
                            null,
                            new Date(),
                            new Date()
                        );

                        const completedTicket = new Ticket(
                            'ticket-id',
                            ticketNumber,
                            slotNumber,
                            plateNumber,
                            carSize,
                            TicketStatus.COMPLETED,
                            entryTime,
                            exitTime,
                            new Date(),
                            new Date()
                        );

                        mockTicketRepo.findByTicketNumber.mockResolvedValue(activeTicket);
                        mockTicketRepo.beginTransaction.mockResolvedValue(mockClient as PoolClient);
                        mockTicketRepo.complete.mockResolvedValue(completedTicket);
                        mockParkingLotRepo.releaseSlot.mockResolvedValue(undefined);
                        mockTicketRepo.commitTransaction.mockResolvedValue(undefined);

                        const useCase = new LeaveParkingSlot(mockTicketRepo, mockParkingLotRepo, logger);

                        // Action
                        const result = await useCase.execute({
                            ticketNumber,
                            transactionId,
                        });

                        // Assert: All property names should be camelCase
                        expect(checkAllPropertiesCamelCase(result)).toBe(true);

                        // Verify expected properties exist and are camelCase
                        expect(result).toHaveProperty('ticketNumber');
                        expect(result).toHaveProperty('slotNumber');
                        expect(result).toHaveProperty('plateNumber');
                        expect(result).toHaveProperty('carSize');
                        expect(result).toHaveProperty('entryTime');
                        expect(result).toHaveProperty('exitTime');
                        expect(result).toHaveProperty('duration');

                        consoleLogSpy.mockClear();
                    }
                ),
                { numRuns: 50 }
            );
        });
    });
});
