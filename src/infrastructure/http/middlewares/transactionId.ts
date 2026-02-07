import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

declare global {
    namespace Express {
        interface Request {
            transactionId: string;
        }
    }
}

export function transactionIdMiddleware(
    req: Request,
    _res: Response,
    next: NextFunction
): void {
    // Extract X-Transaction-ID header if present, otherwise generate UUID
    const transactionId =
        (req.headers['x-transaction-id'] as string) || randomUUID();

    // Attach to request object
    req.transactionId = transactionId;

    next();
}
