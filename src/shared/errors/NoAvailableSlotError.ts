import { AppError } from './AppError';

export class NoAvailableSlotError extends AppError {
    constructor(carSize: string) {
        super(
            'NO_AVAILABLE_SLOT',
            `No available parking slot for car size: ${carSize}`,
            422,
            { carSize }
        );
    }
}
