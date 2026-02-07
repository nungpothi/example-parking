import { AppError } from './AppError';

export class CarAlreadyParkedError extends AppError {
    constructor(plateNumber: string) {
        super(
            'CAR_ALREADY_PARKED',
            `Car with plate number ${plateNumber} is already parked`,
            409,
            { plateNumber }
        );
    }
}
