# Parking Lot Management System

A RESTful API service for managing a parking lot with zone-based slot allocation, built using Clean Architecture principles. The system handles parking slot allocation based on car size, ticket issuance and validation, and provides real-time status information with robust concurrency control.

## Features

- **Zone-Based Slot Allocation**: Slots organized into size-specific zones (SMALL, MEDIUM, LARGE) with flexible access rules
- **Concurrency Safety**: Database row-level locking prevents race conditions during simultaneous parking requests
- **Transaction Tracing**: Every request carries a unique Transaction ID through all system layers for observability
- **Structured Logging**: JSON-formatted logs with contextual information for monitoring and debugging
- **Clean Architecture**: Strict separation between domain, application, infrastructure, and shared layers
- **Property-Based Testing**: Comprehensive test coverage using fast-check for correctness validation

## Technology Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript (strict mode)
- **Web Framework**: Express.js
- **Database**: PostgreSQL 16
- **Validation**: Joi
- **Testing**: Jest + Supertest + fast-check (Property-Based Testing)
- **Code Quality**: ESLint + Prettier
- **Containerization**: Docker + Docker Compose

## Prerequisites

- **Node.js 20 or higher** - [Download](https://nodejs.org/)
- **Docker and Docker Compose** - [Download](https://www.docker.com/products/docker-desktop)
- **npm or yarn** - Comes with Node.js

## Setup Instructions

### 1. Clone the Repository

```bash
git clone <repository-url>
cd example-parking
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment

Create a `.env` file from the example:

```bash
cp .env.example .env
```

Edit `.env` if needed (default values work for Docker setup):

```bash
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USER=parking_user
DB_PASSWORD=parking_pass
DB_NAME=parking_lot

# Application Configuration
PORT=3000
NODE_ENV=development

# Logging
LOG_LEVEL=debug
```

### 4. Start the Application

#### Option A: Using Docker Compose (Recommended)

Start both the application and database:

```bash
docker-compose up -d
```

The API will be available at `http://localhost:3000`

View logs:
```bash
docker-compose logs -f app
```

Stop services:
```bash
docker-compose down
```

#### Option B: Local Development

Start PostgreSQL with Docker:
```bash
docker-compose up -d postgres
```

Run database migrations:
```bash
psql -h localhost -U parking_user -d parking_lot -f migrations/001_initial_schema.sql
```

Start the application:
```bash
npm run dev
```

## Running Tests

Run all tests (unit, property-based, and integration):

```bash
npm test
```

Run tests in watch mode:
```bash
npm run test:watch
```

Run tests with coverage report:
```bash
npm run test:coverage
```

## API Documentation

The API provides 6 endpoints for managing the parking lot. All responses include a `transactionId` field for request tracing.

### OpenAPI Specification

Complete API documentation is available in OpenAPI 3.0 format: **[openapi.yml](openapi.yml)**

You can view and interact with the API documentation using:
- [Swagger Editor](https://editor.swagger.io/) - Paste the openapi.yml content
- [Swagger UI](https://swagger.io/tools/swagger-ui/) - Interactive API documentation
- [Redoc](https://redocly.github.io/redoc/) - Beautiful API documentation

### Quick Reference

**Base URL:** `http://localhost:3000/api`

**Endpoints:**
- `POST /parking-lot` - Create parking lot configuration
- `POST /park` - Park a car and receive a ticket
- `POST /leave` - Leave parking slot with ticket
- `GET /status` - Get current parking status
- `GET /plates?carSize={size}` - Get plate numbers by car size
- `GET /slots?carSize={size}` - Get slot numbers by car size

**Car Sizes:** `SMALL`, `MEDIUM`, `LARGE`

**Transaction ID Header:** `X-Transaction-ID` (optional, auto-generated if not provided)

### Example Requests

#### Create Parking Lot
```bash
curl -X POST http://localhost:3000/api/parking-lot \
  -H "Content-Type: application/json" \
  -d '{"totalSlots": 100, "smallSlots": 40, "mediumSlots": 35, "largeSlots": 25}'
```

#### Park a Car
```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{"plateNumber": "ABC-1234", "carSize": "MEDIUM"}'
```

#### Leave Parking
```bash
# Using ticket number
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{"ticketNumber": "TKT-20260207-001"}'

# Using plate number (if ticket is lost)
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{"plateNumber": "ABC-1234"}'
```

#### Get Status
```bash
curl http://localhost:3000/api/status
```

#### Query by Car Size
```bash
curl "http://localhost:3000/api/plates?carSize=MEDIUM"
curl "http://localhost:3000/api/slots?carSize=SMALL"
```

### Common Error Codes

| Code | Status | Description |
|------|--------|-------------|
| `PARKING_LOT_NOT_CONFIGURED` | 404 | Parking lot has not been initialized |
| `PARKING_LOT_ALREADY_EXISTS` | 409 | Parking lot already exists (can only create once) |
| `NO_AVAILABLE_SLOT` | 422 | No available slots for the requested car size |
| `CAR_ALREADY_PARKED` | 409 | Car with this plate number is already parked |
| `TICKET_NOT_FOUND` | 404 | Ticket not found or already completed |
| `VALIDATION_ERROR` | 400 | Request validation failed |

For detailed request/response schemas, validation rules, and all error scenarios, see **[openapi.yml](openapi.yml)**.

## Architecture Overview

This project follows Clean Architecture principles with four distinct layers:

```
┌─────────────────────────────────────────────────────────┐
│                    Infrastructure Layer                  │
│  (HTTP Routes, Controllers, Middlewares, Repositories)   │
├─────────────────────────────────────────────────────────┤
│                    Application Layer                     │
│         (Use Cases, Repository Interfaces)               │
├─────────────────────────────────────────────────────────┤
│                      Domain Layer                        │
│    (Entities, Value Objects, Domain Services)            │
├─────────────────────────────────────────────────────────┤
│                      Shared Layer                        │
│         (Errors, Types, Common Utilities)                │
└─────────────────────────────────────────────────────────┘
```

### Project Structure

```
src/
├── domain/              # Domain layer (entities, value objects)
│   ├── entities/        # ParkingLot, ParkingSlot, Ticket
│   └── value-objects/   # PlateNumber, CarSize
├── application/         # Application layer (use cases, interfaces)
│   ├── use-cases/       # CreateParkingLot, ParkCar, LeaveParkingSlot, etc.
│   └── interfaces/      # IParkingLotRepository, ITicketRepository
├── infrastructure/      # Infrastructure layer (HTTP, database, logging)
│   ├── database/        # PostgreSQL repositories and client
│   ├── http/            # Express routes, controllers, middlewares
│   │   ├── controllers/ # ParkingController
│   │   ├── middlewares/ # transactionId, validator, errorHandler
│   │   ├── routes/      # API route definitions
│   │   └── validators/  # Joi validation schemas
│   └── logging/         # Structured JSON logger
└── shared/              # Shared utilities (errors, types)
    ├── errors/          # Custom error classes
    └── types/           # Common type definitions
```

### Dependency Rules

- **Domain Layer**: No dependencies on other layers (pure business logic)
- **Application Layer**: Depends only on Domain layer
- **Infrastructure Layer**: Depends on Application and Domain layers
- **Shared Layer**: Can be used by all layers

### Zone-Based Slot Allocation

Slots are organized into three contiguous zones:

```
Example: totalSlots=100, smallSlots=40, mediumSlots=35, largeSlots=25

┌─────────────────────────────────────────────────────────────┐
│  SMALL ZONE          MEDIUM ZONE         LARGE ZONE          │
│  Slots 1-40          Slots 41-75         Slots 76-100        │
│  (40 slots)          (35 slots)          (25 slots)          │
└─────────────────────────────────────────────────────────────┘

Access Rules:
- SMALL cars  → Can only use slots 1-40
- MEDIUM cars → Can use slots 1-75 (SMALL + MEDIUM zones)
- LARGE cars  → Can use slots 1-100 (all zones)

Allocation Strategy: Nearest-first (lowest slot number within allowed range)
```

### Concurrency Control

The system uses PostgreSQL's row-level locking to prevent race conditions:

```sql
SELECT * FROM parking_slots
WHERE slot_number <= $1
  AND is_occupied = false
ORDER BY slot_number ASC
FOR UPDATE SKIP LOCKED
LIMIT 1;
```

This ensures that concurrent parking requests never receive the same slot.

## Development Scripts

- `npm run build` - Compile TypeScript to JavaScript
- `npm start` - Run the compiled application
- `npm run dev` - Run in development mode with ts-node
- `npm test` - Run all tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run tests with coverage report
- `npm run lint` - Lint code with ESLint
- `npm run lint:fix` - Fix linting issues automatically
- `npm run format` - Format code with Prettier
- `npm run format:check` - Check code formatting

## Docker Reference

For detailed Docker setup and troubleshooting, see [DOCKER.md](DOCKER.md).

## License

ISC
