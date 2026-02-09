import Joi from 'joi';

export const createParkingLotSchema = Joi.object({
    totalSlots: Joi.number().integer().positive().required(),
    smallSlots: Joi.number().integer().min(0).required(),
    mediumSlots: Joi.number().integer().min(0).required(),
    largeSlots: Joi.number().integer().min(0).required(),
});

export const parkCarSchema = Joi.object({
    plateNumber: Joi.string().max(20).required(),
    carSize: Joi.string().valid('SMALL', 'MEDIUM', 'LARGE').required(),
});

export const leaveSchema = Joi.object({
    ticketNumber: Joi.string(),
    plateNumber: Joi.string().max(20),
}).xor('ticketNumber', 'plateNumber');

export const carSizeQuerySchema = Joi.object({
    carSize: Joi.string().valid('SMALL', 'MEDIUM', 'LARGE').required(),
});
