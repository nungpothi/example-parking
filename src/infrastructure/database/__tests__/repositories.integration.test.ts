// Feature: parking-lot-management-system
// Integration tests for database repositories

import { PostgresClient } from '../PostgresClient';
import { ParkingLotRepository } from '../ParkingLotRepository';
import { TicketRepository } from '../TicketRepository';
import { ParkingLot } from '../../../domain/entities/ParkingLot';
import { Ticket } from '../../../domain/entities/Ticket';
import { PlateNumber } from '../../../domain/value-objects/PlateNumber';
import { CarSize, TicketStatus } from '../../../shared/types';
import { ParkingLotAlreadyExistsError, TicketNotFoundError } from '../../../shared/errors';

describe('Database Layer Integration Tests', () => {
    let postgresClient: PostgresClient;
    let parkingLotRepo: ParkingLotRepository;
    let ticketRepo: TicketRepository;

    beforeAll(async () => {
        // Use test database configuration
        postgresClient = new PostgresClient({
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '5432'),
            user: process.env.DB_USER || 'parking_user',
            password: process.env.DB_PASSWORD || 'parking_pass',
            database: process.env.DB_NAME || 'parking_lot',
        });

        await postgresClient.connect();

        parkingLotRepo = new ParkingLotRepository(postgresClient);
        ticketRepo = new TicketRepository(postgresClient);
    });

    afterAll(async () => {
        await postgresClient.disconnect();
    });

    beforeEach(async () => {
        // Clean up database before each test
        const pool = postgresClient.getPool();
        await pool.query('DELETE FROM tickets');
        await pool.query('DELETE FROM parking_slots');
        await pool.query('DELETE FROM parking_lot_config');
    });

    describe('ParkingLotRepository', () => {
        describe('create', () => {
            it('should create a parking lot with valid configuration', async () => {
                const config = {
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                };

                const parkingLot = await parkingLotRepo.create(config);

                expect(parkingLot).toBeInstanceOf(ParkingLot);
                expect(parkingLot.totalSlots).toBe(10);
                expect(parkingLot.smallSlots).toBe(4);
                expect(parkingLot.mediumSlots).toBe(3);
                expect(parkingLot.largeSlots).toBe(3);
                expect(parkingLot.id).toBe(1);
            });

            it('should initialize all slots when creating parking lot', async () => {
                const config = {
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                };

                await parkingLotRepo.create(config);

                const slots = await parkingLotRepo.getAllSlots();

                expect(slots).toHaveLength(10);
                expect(slots[0].slotNumber).toBe(1);
                expect(slots[9].slotNumber).toBe(10);

                // Verify all slots are unoccupied initially
                slots.forEach(slot => {
                    expect(slot.isOccupied).toBe(false);
                });
            });

            it('should throw error when parking lot already exists', async () => {
                const config = {
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                };

                await parkingLotRepo.create(config);

                await expect(parkingLotRepo.create(config)).rejects.toThrow(
                    ParkingLotAlreadyExistsError
                );
            });
        });

        describe('findConfig', () => {
            it('should return null when parking lot not configured', async () => {
                const result = await parkingLotRepo.findConfig();
                expect(result).toBeNull();
            });

            it('should return parking lot configuration when it exists', async () => {
                const config = {
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                };

                await parkingLotRepo.create(config);

                const result = await parkingLotRepo.findConfig();

                expect(result).not.toBeNull();
                expect(result!.totalSlots).toBe(10);
                expect(result!.smallSlots).toBe(4);
            });
        });

        describe('exists', () => {
            it('should return false when parking lot not configured', async () => {
                const result = await parkingLotRepo.exists();
                expect(result).toBe(false);
            });

            it('should return true when parking lot exists', async () => {
                const config = {
                    totalSlots: 10,
                    smallSlots: 4,
                    mediumSlots: 3,
                    largeSlots: 3,
                };

                await parkingLotRepo.create(config);

                const result = await parkingLotRepo.exists();
                expect(result).toBe(true);
            });
        });

        describe('getAllSlots', () => {
            it('should return all slots in order', async () => {
                const config = {
                    totalSlots: 5,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 1,
                };

                await parkingLotRepo.create(config);

                const slots = await parkingLotRepo.getAllSlots();

                expect(slots).toHaveLength(5);
                expect(slots[0].slotNumber).toBe(1);
                expect(slots[4].slotNumber).toBe(5);
            });
        });

        describe('findAndLockNearestSlot', () => {
            it('should find and lock the nearest available slot', async () => {
                const config = {
                    totalSlots: 5,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 1,
                };

                await parkingLotRepo.create(config);

                const client = await ticketRepo.beginTransaction();

                try {
                    const slot = await parkingLotRepo.findAndLockNearestSlot(5, client);

                    expect(slot).not.toBeNull();
                    expect(slot!.slotNumber).toBe(1);
                    expect(slot!.isOccupied).toBe(false);

                    await ticketRepo.commitTransaction(client);
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client);
                    throw error;
                }
            });

            it('should return null when no slots available', async () => {
                const config = {
                    totalSlots: 2,
                    smallSlots: 2,
                    mediumSlots: 0,
                    largeSlots: 0,
                };

                await parkingLotRepo.create(config);

                const client1 = await ticketRepo.beginTransaction();
                const client2 = await ticketRepo.beginTransaction();

                try {
                    // Occupy both slots
                    await parkingLotRepo.findAndLockNearestSlot(2, client1);
                    await parkingLotRepo.occupySlot(1, client1);
                    await ticketRepo.commitTransaction(client1);

                    const client3 = await ticketRepo.beginTransaction();
                    await parkingLotRepo.findAndLockNearestSlot(2, client3);
                    await parkingLotRepo.occupySlot(2, client3);
                    await ticketRepo.commitTransaction(client3);

                    // Try to find another slot
                    const slot = await parkingLotRepo.findAndLockNearestSlot(2, client2);
                    expect(slot).toBeNull();

                    await ticketRepo.commitTransaction(client2);
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client1);
                    await ticketRepo.rollbackTransaction(client2);
                    throw error;
                }
            });

            it('should respect maxSlot parameter', async () => {
                const config = {
                    totalSlots: 5,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 1,
                };

                await parkingLotRepo.create(config);

                const client = await ticketRepo.beginTransaction();

                try {
                    // Only look for slots up to slot 2
                    const slot = await parkingLotRepo.findAndLockNearestSlot(2, client);

                    expect(slot).not.toBeNull();
                    expect(slot!.slotNumber).toBeLessThanOrEqual(2);

                    await ticketRepo.commitTransaction(client);
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client);
                    throw error;
                }
            });
        });

        describe('occupySlot and releaseSlot', () => {
            it('should mark slot as occupied', async () => {
                const config = {
                    totalSlots: 5,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 1,
                };

                await parkingLotRepo.create(config);

                const client = await ticketRepo.beginTransaction();

                try {
                    await parkingLotRepo.occupySlot(1, client);
                    await ticketRepo.commitTransaction(client);

                    const slots = await parkingLotRepo.getAllSlots();
                    const slot1 = slots.find(s => s.slotNumber === 1);

                    expect(slot1!.isOccupied).toBe(true);
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client);
                    throw error;
                }
            });

            it('should mark slot as unoccupied', async () => {
                const config = {
                    totalSlots: 5,
                    smallSlots: 2,
                    mediumSlots: 2,
                    largeSlots: 1,
                };

                await parkingLotRepo.create(config);

                const client1 = await ticketRepo.beginTransaction();

                try {
                    await parkingLotRepo.occupySlot(1, client1);
                    await ticketRepo.commitTransaction(client1);

                    const client2 = await ticketRepo.beginTransaction();
                    await parkingLotRepo.releaseSlot(1, client2);
                    await ticketRepo.commitTransaction(client2);

                    const slots = await parkingLotRepo.getAllSlots();
                    const slot1 = slots.find(s => s.slotNumber === 1);

                    expect(slot1!.isOccupied).toBe(false);
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client1);
                    throw error;
                }
            });
        });
    });

    describe('TicketRepository', () => {
        beforeEach(async () => {
            // Create parking lot for ticket tests
            const config = {
                totalSlots: 10,
                smallSlots: 4,
                mediumSlots: 3,
                largeSlots: 3,
            };
            await parkingLotRepo.create(config);
        });

        describe('create', () => {
            it('should create a ticket', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                const createdTicket = await ticketRepo.create(ticket);

                expect(createdTicket).toBeInstanceOf(Ticket);
                expect(createdTicket.ticketNumber).toBe(ticket.ticketNumber);
                expect(createdTicket.slotNumber).toBe(1);
                expect(createdTicket.plateNumber.getValue()).toBe('ABC123');
                expect(createdTicket.carSize).toBe(CarSize.SMALL);
                expect(createdTicket.status).toBe(TicketStatus.ACTIVE);
            });

            it('should create a ticket within a transaction', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                const client = await ticketRepo.beginTransaction();

                try {
                    const createdTicket = await ticketRepo.create(ticket, client);
                    await ticketRepo.commitTransaction(client);

                    expect(createdTicket.ticketNumber).toBe(ticket.ticketNumber);
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client);
                    throw error;
                }
            });
        });

        describe('findActiveByPlateNumber', () => {
            it('should return null when no active ticket exists', async () => {
                const plateNumber = PlateNumber.create('ABC123');

                const result = await ticketRepo.findActiveByPlateNumber(plateNumber);

                expect(result).toBeNull();
            });

            it('should return active ticket when it exists', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                await ticketRepo.create(ticket);

                const result = await ticketRepo.findActiveByPlateNumber(plateNumber);

                expect(result).not.toBeNull();
                expect(result!.plateNumber.getValue()).toBe('ABC123');
                expect(result!.status).toBe(TicketStatus.ACTIVE);
            });

            it('should return null when ticket is completed', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                await ticketRepo.create(ticket);
                await ticketRepo.complete(ticket.ticketNumber, new Date());

                const result = await ticketRepo.findActiveByPlateNumber(plateNumber);

                expect(result).toBeNull();
            });
        });

        describe('findByTicketNumber', () => {
            it('should return null when ticket does not exist', async () => {
                const result = await ticketRepo.findByTicketNumber('NONEXISTENT');

                expect(result).toBeNull();
            });

            it('should return ticket when it exists', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                await ticketRepo.create(ticket);

                const result = await ticketRepo.findByTicketNumber(ticket.ticketNumber);

                expect(result).not.toBeNull();
                expect(result!.ticketNumber).toBe(ticket.ticketNumber);
            });
        });

        describe('complete', () => {
            it('should complete an active ticket', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                await ticketRepo.create(ticket);

                const exitTime = new Date();
                const completedTicket = await ticketRepo.complete(ticket.ticketNumber, exitTime);

                expect(completedTicket.status).toBe(TicketStatus.COMPLETED);
                expect(completedTicket.exitTime).not.toBeNull();
            });

            it('should throw error when ticket not found', async () => {
                const exitTime = new Date();

                await expect(
                    ticketRepo.complete('NONEXISTENT', exitTime)
                ).rejects.toThrow(TicketNotFoundError);
            });

            it('should complete ticket within a transaction', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                await ticketRepo.create(ticket);

                const client = await ticketRepo.beginTransaction();

                try {
                    const exitTime = new Date();
                    const completedTicket = await ticketRepo.complete(
                        ticket.ticketNumber,
                        exitTime,
                        client
                    );

                    await ticketRepo.commitTransaction(client);

                    expect(completedTicket.status).toBe(TicketStatus.COMPLETED);
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client);
                    throw error;
                }
            });
        });

        describe('findAllActive', () => {
            it('should return empty array when no active tickets', async () => {
                const result = await ticketRepo.findAllActive();

                expect(result).toEqual([]);
            });

            it('should return all active tickets', async () => {
                const plate1 = PlateNumber.create('ABC123');
                const plate2 = PlateNumber.create('XYZ789');

                const ticket1 = Ticket.create(1, plate1, CarSize.SMALL);
                const ticket2 = Ticket.create(2, plate2, CarSize.MEDIUM);

                await ticketRepo.create(ticket1);
                await ticketRepo.create(ticket2);

                const result = await ticketRepo.findAllActive();

                expect(result).toHaveLength(2);
            });

            it('should not return completed tickets', async () => {
                const plate1 = PlateNumber.create('ABC123');
                const plate2 = PlateNumber.create('XYZ789');

                const ticket1 = Ticket.create(1, plate1, CarSize.SMALL);
                const ticket2 = Ticket.create(2, plate2, CarSize.MEDIUM);

                await ticketRepo.create(ticket1);
                await ticketRepo.create(ticket2);
                await ticketRepo.complete(ticket1.ticketNumber, new Date());

                const result = await ticketRepo.findAllActive();

                expect(result).toHaveLength(1);
                expect(result[0].ticketNumber).toBe(ticket2.ticketNumber);
            });
        });

        describe('findActiveByCarSize', () => {
            it('should return empty array when no tickets match', async () => {
                const result = await ticketRepo.findActiveByCarSize(CarSize.LARGE);

                expect(result).toEqual([]);
            });

            it('should return only tickets matching car size', async () => {
                const plate1 = PlateNumber.create('ABC123');
                const plate2 = PlateNumber.create('XYZ789');
                const plate3 = PlateNumber.create('DEF456');

                const ticket1 = Ticket.create(1, plate1, CarSize.SMALL);
                const ticket2 = Ticket.create(2, plate2, CarSize.MEDIUM);
                const ticket3 = Ticket.create(3, plate3, CarSize.SMALL);

                await ticketRepo.create(ticket1);
                await ticketRepo.create(ticket2);
                await ticketRepo.create(ticket3);

                const result = await ticketRepo.findActiveByCarSize(CarSize.SMALL);

                expect(result).toHaveLength(2);
                expect(result.every(t => t.carSize === CarSize.SMALL)).toBe(true);
            });
        });

        describe('transaction management', () => {
            it('should rollback transaction on error', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                const client = await ticketRepo.beginTransaction();

                try {
                    await ticketRepo.create(ticket, client);
                    await ticketRepo.rollbackTransaction(client);

                    // Ticket should not exist after rollback
                    const result = await ticketRepo.findByTicketNumber(ticket.ticketNumber);
                    expect(result).toBeNull();
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client);
                    throw error;
                }
            });

            it('should commit transaction successfully', async () => {
                const plateNumber = PlateNumber.create('ABC123');
                const ticket = Ticket.create(1, plateNumber, CarSize.SMALL);

                const client = await ticketRepo.beginTransaction();

                try {
                    await ticketRepo.create(ticket, client);
                    await ticketRepo.commitTransaction(client);

                    // Ticket should exist after commit
                    const result = await ticketRepo.findByTicketNumber(ticket.ticketNumber);
                    expect(result).not.toBeNull();
                } catch (error) {
                    await ticketRepo.rollbackTransaction(client);
                    throw error;
                }
            });
        });
    });
});
