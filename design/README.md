# Design Documentation

This folder contains design diagrams for the Parking Lot Management System.

## Diagrams

### 1. Data Flow Diagram (DFD)

#### DFD Level 0 - System Context
**File:** `dfd-level-0.puml`

Shows the high-level view of the system with:
- External entities (Customer, System Administrator)
- Main system process
- Data flows between entities and system
- Data store (PostgreSQL database)

### 2. Sequence Diagrams

#### Park Car Flow
**File:** `sequence-park-car.puml`

Detailed sequence diagram showing the complete flow of parking a car with concurrency control:
- Request validation and transaction ID handling
- Use case execution with business logic
- **Slot allocation with database locking (SELECT FOR UPDATE SKIP LOCKED)**
- **Race condition prevention for concurrent parking requests**
- Database transaction management
- Logging at each step
- Error handling scenarios

**Key Components:**
- API Gateway (Express)
- Middlewares (Transaction ID, Validator)
- Controller layer
- Use Case layer
- Repository layer (handles transaction and locking)
- Database (PostgreSQL with row-level locking)

**Concurrency Control:**
- Uses `SELECT FOR UPDATE SKIP LOCKED` to prevent race conditions
- When multiple cars park simultaneously, each gets a different slot
- Locked rows are skipped by other transactions automatically

### 3. Activity Diagrams

#### Slot Allocation Logic
**File:** `activity-slot-allocation.puml`

Shows the decision flow for allocating parking slots with concurrency control:
- Input validation
- Configuration retrieval
- Active ticket checking
- **Zone-based slot allocation logic:**
  - SMALL cars: slots 1 to smallSlots
  - MEDIUM cars: slots 1 to (smallSlots + mediumSlots)
  - LARGE cars: slots 1 to totalSlots
- **Database transaction with SELECT FOR UPDATE SKIP LOCKED**
- Nearest-first selection algorithm
- Ticket creation
- Transaction commit/rollback

**Concurrency Handling:**
- Transaction starts before slot selection
- `FOR UPDATE` locks the selected slot
- `SKIP LOCKED` allows other transactions to skip locked slots
- Prevents two cars from getting the same slot

#### Leave Parking Slot
**File:** `activity-leave-slot.puml`

Shows the flow for leaving a parking slot:
- Ticket validation
- Duration calculation
- Slot release
- Database transaction

## How to View Diagrams

### Online
Visit [PlantUML Online Editor](http://www.plantuml.com/plantuml/) and paste the content of any `.puml` file.

### VS Code
Install the **PlantUML** extension:
```bash
ext install jebbs.plantuml
```

### IntelliJ IDEA
Install the **PlantUML integration** plugin from the marketplace.

### Command Line
```bash
# Install PlantUML
brew install plantuml  # macOS
apt-get install plantuml  # Ubuntu

# Generate PNG
plantuml design/*.puml

# Generate SVG
plantuml -tsvg design/*.puml
```

## Design Highlights

### Clean Architecture
The sequence diagram clearly shows the separation of concerns:
- **Infrastructure Layer:** API Gateway, Middlewares, Controllers
- **Application Layer:** Use Cases
- **Domain Layer:** Domain Services (SlotAllocator), Entities
- **Data Layer:** Repositories, Database

### Slot Allocation Algorithm
The activity diagram demonstrates the core business logic:
1. Determine allowed zones based on car size
2. Query available slots (ordered by slot number)
3. Filter by allowed zones
4. Select first available (nearest to entry)

### Transaction Management
Both diagrams show proper database transaction handling with concurrency control:
- BEGIN TRANSACTION before slot selection
- SELECT FOR UPDATE SKIP LOCKED for row-level locking
- Multiple operations (INSERT + UPDATE) within transaction
- COMMIT on success (releases locks)
- ROLLBACK on failure

### Concurrency Control
The system handles multiple simultaneous parking requests safely:
- **Problem:** Two cars parking at the same time might select the same slot
- **Solution:** Database row-level locking with SKIP LOCKED
- **Behavior:** 
  - Car A locks slot 5
  - Car B skips slot 5 (locked) and gets slot 6
  - No conflicts, no duplicate slot assignments

### Logging Strategy
The sequence diagram shows comprehensive logging:
- Request/Response logging
- Use case lifecycle logging
- Business decision logging
- Error logging
- All logs include transactionId for tracing

## Key Business Rules

1. **Single Parking Lot:** System manages one parking lot only
2. **Size-based Zones:** Slots are divided by car size with flexible allocation
3. **Nearest-first:** Always allocate the lowest available slot number
4. **One Active Ticket:** A plate number can only have one active ticket at a time
5. **Transaction Safety:** All state changes are wrapped in database transactions
