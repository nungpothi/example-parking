export interface LogContext {
    transactionId?: string;
    plateNumber?: string;
    carSize?: string;
    slotNumber?: number;
    ticketNumber?: string;
    method?: string;
    path?: string;
    statusCode?: number;
    duration?: number;
    error?: {
        name: string;
        message: string;
        stack?: string;
    };
    [key: string]: any;
}

export interface ILogger {
    info(message: string, context?: LogContext): void;
    debug(message: string, context?: LogContext): void;
    warn(message: string, context?: LogContext): void;
    error(message: string, context?: LogContext): void;
}

type LogLevel = 'INFO' | 'DEBUG' | 'WARN' | 'ERROR';

interface LogEntry {
    timestamp: string;
    level: LogLevel;
    message: string;
    transactionId?: string;
    context?: LogContext;
}

export class Logger implements ILogger {
    private formatLogEntry(level: LogLevel, message: string, context?: LogContext): LogEntry {
        const entry: LogEntry = {
            timestamp: new Date().toISOString(),
            level,
            message,
        };

        if (context?.transactionId) {
            entry.transactionId = context.transactionId;
        }

        if (context) {
            const { transactionId, ...restContext } = context;
            if (Object.keys(restContext).length > 0) {
                entry.context = restContext;
            }
        }

        return entry;
    }

    private log(level: LogLevel, message: string, context?: LogContext): void {
        const entry = this.formatLogEntry(level, message, context);
        console.log(JSON.stringify(entry));
    }

    info(message: string, context?: LogContext): void {
        this.log('INFO', message, context);
    }

    debug(message: string, context?: LogContext): void {
        this.log('DEBUG', message, context);
    }

    warn(message: string, context?: LogContext): void {
        this.log('WARN', message, context);
    }

    error(message: string, context?: LogContext): void {
        this.log('ERROR', message, context);
    }
}
