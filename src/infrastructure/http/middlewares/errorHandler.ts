import { Request, Response, NextFunction } from 'express';
import { AppError } from '../../../shared/errors';
import { Logger } from '../../logging';

const logger = new Logger();

export function errorHandler(
    err: Error,
    req: Request,
    res: Response,
    _next: NextFunction
): void {
    const transactionId = req.transactionId || 'unknown';

    // Log all errors at ERROR level
    logger.error('Error occurred', {
        transactionId,
        error: {
            name: err.name,
            message: err.message,
            stack: err.stack,
        },
        method: req.method,
        path: req.path,
    });

    // Convert AppError instances to JSON responses with correct status codes
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            error: {
                code: err.code,
                message: err.message,
                details: err.details,
            },
            transactionId,
        });
        return;
    }

    // Convert unknown errors to 500 responses
    res.status(500).json({
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred',
        },
        transactionId,
    });
}
