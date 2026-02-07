import { Request, Response, NextFunction, RequestHandler } from 'express';
import Joi from 'joi';
import { ValidationError } from '../../../shared/errors';

export function validate(
    schema: Joi.Schema,
    source: 'body' | 'query' = 'body'
): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction): void => {
        const dataToValidate = source === 'body' ? req.body : req.query;

        const { error, value } = schema.validate(dataToValidate, {
            abortEarly: false,
            stripUnknown: true,
        });

        if (error) {
            const details = error.details.map((detail) => ({
                field: detail.path.join('.'),
                message: detail.message,
            }));

            throw new ValidationError('Request validation failed', details);
        }

        // Replace the request data with validated and sanitized value
        if (source === 'body') {
            req.body = value;
        }
        // Note: req.query is read-only in Express, so we don't replace it
        // The validated value is already in req.query from the original request

        next();
    };
}
