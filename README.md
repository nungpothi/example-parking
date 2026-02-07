# Parking Lot Management System

A RESTful API service for managing a parking lot with zone-based slot allocation, built using Clean Architecture principles.

## Technology Stack

- **Runtime**: Node.js 20+
- **Language**: TypeScript (strict mode)
- **Web Framework**: Express.js
- **Database**: PostgreSQL 16
- **Validation**: Joi
- **Testing**: Jest + Supertest + fast-check (Property-Based Testing)
- **Code Quality**: ESLint + Prettier
- **Containerization**: Docker + Docker Compose

## Project Structure

```
src/
├── domain/              # Domain layer (entities, value objects)
│   ├── entities/
│   └── value-objects/
├── application/         # Application layer (use cases, interfaces)
│   ├── use-cases/
│   └── interfaces/
├── infrastructure/      # Infrastructure layer (HTTP, database, logging)
│   ├── database/
│   ├── http/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── routes/
│   │   └── validators/
│   └── logging/
└── shared/             # Shared utilities (errors, types)
    ├── errors/
    └── types/
```

## Prerequisites

- Node.js 20 or higher
- Docker and Docker Compose
- npm or yarn

## Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd example-parking
```

2. Install dependencies:
```bash
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Start PostgreSQL with Docker:
```bash
docker-compose up -d
```

## Development

### Build the project:
```bash
npm run build
```

### Run in development mode:
```bash
npm run dev
```

### Run tests:
```bash
npm test
```

### Run tests with coverage:
```bash
npm run test:coverage
```

### Lint code:
```bash
npm run lint
```

### Format code:
```bash
npm run format
```

## Available Scripts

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

## Architecture

This project follows Clean Architecture principles with clear separation of concerns:

- **Domain Layer**: Pure business logic, no dependencies on other layers
- **Application Layer**: Use cases and repository interfaces
- **Infrastructure Layer**: External concerns (HTTP, database, logging)
- **Shared Layer**: Common utilities used across all layers

## License

ISC
