import { AppError } from './AppError';

export class TicketNotFoundError extends AppError {
    constructor(ticketNumber: string) {
        super(
            'TICKET_NOT_FOUND',
            `Ticket not found: ${ticketNumber}`,
            404,
            { ticketNumber }
        );
    }
}
