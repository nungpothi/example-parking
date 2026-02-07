import { Pool, PoolConfig } from 'pg';

export interface DatabaseConfig {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
    max?: number;
    idleTimeoutMillis?: number;
    connectionTimeoutMillis?: number;
}

export class PostgresClient {
    private pool: Pool;

    constructor(config: DatabaseConfig) {
        const poolConfig: PoolConfig = {
            host: config.host,
            port: config.port,
            database: config.database,
            user: config.user,
            password: config.password,
            max: config.max || 20,
            idleTimeoutMillis: config.idleTimeoutMillis || 30000,
            connectionTimeoutMillis: config.connectionTimeoutMillis || 2000,
        };

        this.pool = new Pool(poolConfig);
    }

    async connect(): Promise<void> {
        try {
            const client = await this.pool.connect();
            client.release();
        } catch (error) {
            throw new Error(`Failed to connect to database: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }

    async disconnect(): Promise<void> {
        await this.pool.end();
    }

    getPool(): Pool {
        return this.pool;
    }
}
