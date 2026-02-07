import { Router } from 'express';
import { ParkingController } from '../controllers/ParkingController';
import { validate } from '../middlewares/validator';
import {
    createParkingLotSchema,
    parkCarSchema,
    leaveSchema,
    carSizeQuerySchema,
} from '../validators/parking.schema';

export function createParkingRoutes(controller: ParkingController): Router {
    const router = Router();

    // POST /api/parking-lot - Create parking lot
    router.post(
        '/parking-lot',
        validate(createParkingLotSchema, 'body'),
        controller.createParkingLot
    );

    // POST /api/park - Park a car
    router.post('/park', validate(parkCarSchema, 'body'), controller.parkCar);

    // POST /api/leave - Leave parking slot
    router.post('/leave', validate(leaveSchema, 'body'), controller.leave);

    // GET /api/status - Get parking status
    router.get('/status', controller.getStatus);

    // GET /api/plates - Get plate numbers by car size
    router.get(
        '/plates',
        validate(carSizeQuerySchema, 'query'),
        controller.getPlates
    );

    // GET /api/slots - Get slot numbers by car size
    router.get(
        '/slots',
        validate(carSizeQuerySchema, 'query'),
        controller.getSlots
    );

    return router;
}
