# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Install PostgreSQL client for health checks
RUN apk add --no-cache postgresql-client

# Copy package files
COPY package*.json ./

# Install production dependencies only
RUN npm ci --only=production

# Copy built application from builder
COPY --from=builder /app/dist ./dist

# Copy migrations and scripts
COPY migrations ./migrations
COPY scripts ./scripts

# Make scripts executable
RUN chmod +x ./scripts/*.sh

# Expose application port
EXPOSE 3000

# Set entry point with wait-for-db
CMD ["sh", "-c", "./scripts/wait-for-db.sh node dist/index.js"]
