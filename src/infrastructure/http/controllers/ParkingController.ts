import { Request, Response, NextFunction } from 'express';
import { CreateParkingLot } from '../../../application/use-cases/CreateParkingLot';
import { ParkCar } from '../../../application/use-cases/ParkCar';
import { LeaveParkingSlot } from '../../../application/use-cases/LeaveParkingSlot';
import { GetParkingStatus } from '../../../application/use-cases/GetParkingStatus';
import { GetPlatesBySize } from '../../../application/use-cases/GetPlatesBySize';
import { GetSlotsBySize } from '../../../application/use-cases/GetSlotsBySize';
import { ILogger } from '../../logging/Logger';
import { CarSize } from '../../../shared/types';

export class ParkingController {
    constructor(
        private readonly createParkingLotUseCase: CreateParkingLot,
        private readonly parkCarUseCase: ParkCar,
        private readonly leaveParkingSlotUseCase: LeaveParkingSlot,
        private readonly getParkingStatusUseCase: GetParkingStatus,
        private readonly getPlatesBySizeUseCase: GetPlatesBySize,
        private readonly getSlotsBySizeUseCase: GetSlotsBySize,
        private readonly logger: ILogger
    ) { }

    createParkingLot = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const transactionId = req.transactionId;
            const { totalSlots, smallSlots, mediumSlots, largeSlots } = req.body;

            this.logger.info('API request received', {
                transactionId,
                method: req.method,
                path: req.path,
                body: req.body,
            });

            const result = await this.createParkingLotUseCase.execute({
                totalSlots,
                smallSlots,
                mediumSlots,
                largeSlots,
                transactionId,
            });

            this.logger.info('API response sent', {
                transactionId,
                method: req.method,
                path: req.path,
                statusCode: 201,
            });

            res.status(201).json({
                ...result,
                transactionId,
            });
        } catch (error) {
            next(error);
        }
    };

    parkCar = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const transactionId = req.transactionId;
            const { plateNumber, carSize } = req.body;

            this.logger.info('API request received', {
                transactionId,
                method: req.method,
                path: req.path,
                body: req.body,
            });

            const result = await this.parkCarUseCase.execute({
                plateNumber,
                carSize: carSize as CarSize,
                transactionId,
            });

            this.logger.info('API response sent', {
                transactionId,
                method: req.method,
                path: req.path,
                statusCode: 201,
            });

            res.status(201).json({
                ...result,
                transactionId,
            });
        } catch (error) {
            next(error);
        }
    };

    leave = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const transactionId = req.transactionId;
            const { ticketNumber, plateNumber } = req.body;

            this.logger.info('API request received', {
                transactionId,
                method: req.method,
                path: req.path,
                body: req.body,
            });

            const result = await this.leaveParkingSlotUseCase.execute({
                ticketNumber,
                plateNumber,
                transactionId,
            });

            this.logger.info('API response sent', {
                transactionId,
                method: req.method,
                path: req.path,
                statusCode: 200,
            });

            res.status(200).json({
                ...result,
                transactionId,
            });
        } catch (error) {
            next(error);
        }
    };

    getStatus = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const transactionId = req.transactionId;

            this.logger.info('API request received', {
                transactionId,
                method: req.method,
                path: req.path,
            });

            const result = await this.getParkingStatusUseCase.execute({
                transactionId,
            });

            this.logger.info('API response sent', {
                transactionId,
                method: req.method,
                path: req.path,
                statusCode: 200,
            });

            res.status(200).json({
                ...result,
                transactionId,
            });
        } catch (error) {
            next(error);
        }
    };

    getPlates = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const transactionId = req.transactionId;
            const { carSize } = req.query;

            this.logger.info('API request received', {
                transactionId,
                method: req.method,
                path: req.path,
                query: req.query,
            });

            const result = await this.getPlatesBySizeUseCase.execute({
                carSize: carSize as CarSize,
                transactionId,
            });

            this.logger.info('API response sent', {
                transactionId,
                method: req.method,
                path: req.path,
                statusCode: 200,
            });

            res.status(200).json({
                ...result,
                transactionId,
            });
        } catch (error) {
            next(error);
        }
    };

    getSlots = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const transactionId = req.transactionId;
            const { carSize } = req.query;

            this.logger.info('API request received', {
                transactionId,
                method: req.method,
                path: req.path,
                query: req.query,
            });

            const result = await this.getSlotsBySizeUseCase.execute({
                carSize: carSize as CarSize,
                transactionId,
            });

            this.logger.info('API response sent', {
                transactionId,
                method: req.method,
                path: req.path,
                statusCode: 200,
            });

            res.status(200).json({
                ...result,
                transactionId,
            });
        } catch (error) {
            next(error);
        }
    };
}
