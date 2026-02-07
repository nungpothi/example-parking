#!/bin/sh
# Database initialization script
# Runs migrations automatically on container start

set -e

echo "Starting database initialization..."

# Wait for PostgreSQL to be ready
until pg_isready -h "${DB_HOST:-localhost}" -U "${DB_USER:-parking_user}"; do
  echo "Waiting for PostgreSQL to be ready..."
  sleep 2
done

echo "PostgreSQL is ready. Running migrations..."

# Run migrations
for migration in /app/migrations/*.sql; do
  if [ -f "$migration" ]; then
    echo "Running migration: $(basename $migration)"
    PGPASSWORD="${DB_PASSWORD:-parking_pass}" psql \
      -h "${DB_HOST:-localhost}" \
      -U "${DB_USER:-parking_user}" \
      -d "${DB_NAME:-parking_lot}" \
      -f "$migration"
  fi
done

echo "Database initialization completed successfully!"
