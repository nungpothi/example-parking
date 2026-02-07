import { AppError } from './AppError';

export class InvalidCarSizeError extends AppError {
    constructor(carSize: string) {
        super(
            'INVALID_CAR_SIZE',
            `Invalid car size: ${carSize}. Must be SMALL, MEDIUM, or LARGE`,
            400,
            { carSize }
        );
    }
}
