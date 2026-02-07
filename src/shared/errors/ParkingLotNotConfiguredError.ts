import { AppError } from './AppError';

export class ParkingLotNotConfiguredError extends AppError {
    constructor() {
        super(
            'PARKING_LOT_NOT_CONFIGURED',
            'Parking lot has not been configured',
            404
        );
    }
}
