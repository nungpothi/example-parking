# Docker Setup Guide

## Quick Start

### Using Docker Compose (Recommended)

1. **Start all services:**
   ```bash
   docker-compose up -d
   ```

2. **View logs:**
   ```bash
   docker-compose logs -f app
   ```

3. **Stop services:**
   ```bash
   docker-compose down
   ```

4. **Rebuild after code changes:**
   ```bash
   docker-compose up -d --build
   ```

### Environment Variables

Create a `.env` file in the project root (use `.env.example` as template):

```bash
# Database Configuration
DB_HOST=postgres
DB_PORT=5432
DB_USER=parking_user
DB_PASSWORD=parking_pass
DB_NAME=parking_lot

# Application Configuration
PORT=3000
NODE_ENV=production
LOG_LEVEL=info
```

## Architecture

The Docker setup consists of two services:

1. **app**: Node.js application container
   - Built from `Dockerfile`
   - Exposes port 3000
   - Waits for database to be ready before starting
   - Automatically connects to postgres service

2. **postgres**: PostgreSQL 16 database
   - Uses official postgres:16-alpine image
   - Exposes port 5432
   - Automatically runs migrations on first start
   - Data persisted in `postgres_data` volume

## Database Initialization

The database is automatically initialized when the postgres container starts for the first time:

1. PostgreSQL runs all `.sql` files in `/docker-entrypoint-initdb.d`
2. The `migrations/` directory is mounted to this location
3. Schema, tables, indexes, and constraints are created automatically

## Networking

Both services are connected via the `parking-network` bridge network, allowing them to communicate using service names (e.g., `postgres` as hostname).

## Health Checks

The postgres service includes a health check that verifies the database is ready. The app service waits for this health check to pass before starting.

## Useful Commands

### View running containers:
```bash
docker-compose ps
```

### Execute commands in app container:
```bash
docker-compose exec app sh
```

### Execute commands in database:
```bash
docker-compose exec postgres psql -U parking_user -d parking_lot
```

### View database logs:
```bash
docker-compose logs postgres
```

### Remove all data (including volumes):
```bash
docker-compose down -v
```

### Rebuild without cache:
```bash
docker-compose build --no-cache
```

## Troubleshooting

### Application won't start
- Check if postgres is healthy: `docker-compose ps`
- View app logs: `docker-compose logs app`
- Verify environment variables in `.env` file

### Database connection errors
- Ensure `DB_HOST=postgres` in app environment
- Check postgres logs: `docker-compose logs postgres`
- Verify postgres is running: `docker-compose ps postgres`

### Port conflicts
- Change ports in `.env` file or docker-compose.yml
- Check if ports are already in use: `lsof -i :3000` or `lsof -i :5432`
