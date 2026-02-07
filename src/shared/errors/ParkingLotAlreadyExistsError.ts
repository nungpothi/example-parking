import { AppError } from './AppError';

export class ParkingLotAlreadyExistsError extends AppError {
    constructor() {
        super(
            'PARKING_LOT_ALREADY_EXISTS',
            'Parking lot already exists',
            409
        );
    }
}
