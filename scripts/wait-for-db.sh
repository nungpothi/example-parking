#!/bin/sh
# Wait for database to be ready before starting the application

set -e

host="${DB_HOST:-localhost}"
user="${DB_USER:-parking_user}"
max_attempts=30
attempt=0

echo "Waiting for PostgreSQL at $host..."

until pg_isready -h "$host" -U "$user" > /dev/null 2>&1 || [ $attempt -eq $max_attempts ]; do
  attempt=$((attempt + 1))
  echo "Attempt $attempt/$max_attempts: PostgreSQL is unavailable - sleeping"
  sleep 2
done

if [ $attempt -eq $max_attempts ]; then
  echo "Failed to connect to PostgreSQL after $max_attempts attempts"
  exit 1
fi

echo "PostgreSQL is up and ready!"
exec "$@"
