# API Examples

This document provides practical curl examples for all API endpoints with sample requests and responses.

## Base URL

```
http://localhost:3000/api
```

## Table of Contents

1. [Create Parking Lot](#1-create-parking-lot)
2. [Park Car](#2-park-car)
3. [Leave Parking Slot](#3-leave-parking-slot)
4. [Get Parking Status](#4-get-parking-status)
5. [Get Plate Numbers by Car Size](#5-get-plate-numbers-by-car-size)
6. [Get Slot Numbers by Car Size](#6-get-slot-numbers-by-car-size)
7. [Error Scenarios](#error-scenarios)

---

## 1. Create Parking Lot

Initialize the parking lot with slot configuration. This endpoint can only be called once.

### Request

```bash
curl -X POST http://localhost:3000/api/parking-lot \
  -H "Content-Type: application/json" \
  -d '{
    "totalSlots": 100,
    "smallSlots": 40,
    "mediumSlots": 35,
    "largeSlots": 25
  }'
```

### Success Response (201 Created)

```json
{
  "totalSlots": 100,
  "smallSlots": 40,
  "mediumSlots": 35,
  "largeSlots": 25,
  "createdAt": "2026-02-07T10:30:45.123Z",
  "transactionId": "550e8400-e29b-41d4-a716-446655440000"
}
```

### Example with Different Configuration

```bash
curl -X POST http://localhost:3000/api/parking-lot \
  -H "Content-Type: application/json" \
  -d '{
    "totalSlots": 50,
    "smallSlots": 20,
    "mediumSlots": 15,
    "largeSlots": 15
  }'
```

---

## 2. Park Car

Park a car and receive a ticket. The system allocates the nearest available slot based on car size.

### Request - Park a SMALL Car

```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC-1234",
    "carSize": "SMALL"
  }'
```

### Success Response (201 Created)

```json
{
  "ticketNumber": "TKT-20260207-001",
  "slotNumber": 1,
  "plateNumber": "ABC-1234",
  "carSize": "SMALL",
  "entryTime": "2026-02-07T10:35:22.456Z",
  "transactionId": "550e8400-e29b-41d4-a716-446655440000"
}
```

### Request - Park a MEDIUM Car

```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "XYZ-5678",
    "carSize": "MEDIUM"
  }'
```

### Success Response (201 Created)

```json
{
  "ticketNumber": "TKT-20260207-002",
  "slotNumber": 2,
  "plateNumber": "XYZ-5678",
  "carSize": "MEDIUM",
  "entryTime": "2026-02-07T10:36:15.789Z",
  "transactionId": "550e8400-e29b-41d4-a716-446655440001"
}
```

### Request - Park a LARGE Car

```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "DEF-9012",
    "carSize": "LARGE"
  }'
```

### Success Response (201 Created)

```json
{
  "ticketNumber": "TKT-20260207-003",
  "slotNumber": 3,
  "plateNumber": "DEF-9012",
  "carSize": "LARGE",
  "entryTime": "2026-02-07T10:37:30.123Z",
  "transactionId": "550e8400-e29b-41d4-a716-446655440002"
}
```

### Request with Custom Transaction ID

```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -H "X-Transaction-ID: my-custom-txn-id-001" \
  -d '{
    "plateNumber": "GHI-3456",
    "carSize": "MEDIUM"
  }'
```

### Success Response (201 Created)

```json
{
  "ticketNumber": "TKT-20260207-004",
  "slotNumber": 4,
  "plateNumber": "GHI-3456",
  "carSize": "MEDIUM",
  "entryTime": "2026-02-07T10:38:45.456Z",
  "transactionId": "my-custom-txn-id-001"
}
```

---

## 3. Leave Parking Slot

Exit the parking lot using either a ticket number or plate number. The system releases the slot and calculates parking duration.

### Request - Using Ticket Number

```bash
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{
    "ticketNumber": "TKT-20260207-001"
  }'
```

### Request - Using Plate Number (if ticket is lost)

```bash
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC-1234"
  }'
```

### Success Response (200 OK)

```json
{
  "ticketNumber": "TKT-20260207-001",
  "slotNumber": 1,
  "plateNumber": "ABC-1234",
  "carSize": "SMALL",
  "entryTime": "2026-02-07T10:35:22.456Z",
  "exitTime": "2026-02-07T12:15:30.789Z",
  "duration": 100,
  "transactionId": "550e8400-e29b-41d4-a716-446655440003"
}
```

**Note**: `duration` is in minutes (100 minutes = 1 hour 40 minutes)

### Request - Leave Another Car

```bash
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{
    "ticketNumber": "TKT-20260207-002"
  }'
```

### Success Response (200 OK)

```json
{
  "ticketNumber": "TKT-20260207-002",
  "slotNumber": 2,
  "plateNumber": "XYZ-5678",
  "carSize": "MEDIUM",
  "entryTime": "2026-02-07T10:36:15.789Z",
  "exitTime": "2026-02-07T11:06:15.789Z",
  "duration": 30,
  "transactionId": "550e8400-e29b-41d4-a716-446655440004"
}
```

---

## 4. Get Parking Status

Get the current status of all parking slots including occupancy information.

### Request

```bash
curl -X GET http://localhost:3000/api/status
```

### Success Response (200 OK)

```json
{
  "totalSlots": 100,
  "occupiedSlots": 2,
  "availableSlots": 98,
  "slots": [
    {
      "slotNumber": 1,
      "isOccupied": false
    },
    {
      "slotNumber": 2,
      "isOccupied": false
    },
    {
      "slotNumber": 3,
      "isOccupied": true,
      "plateNumber": "DEF-9012",
      "carSize": "LARGE"
    },
    {
      "slotNumber": 4,
      "isOccupied": true,
      "plateNumber": "GHI-3456",
      "carSize": "MEDIUM"
    },
    {
      "slotNumber": 5,
      "isOccupied": false
    }
  ],
  "transactionId": "550e8400-e29b-41d4-a716-446655440005"
}
```

**Note**: The `slots` array contains all slots (1 to totalSlots). Only occupied slots include `plateNumber` and `carSize`.

### Request with Custom Transaction ID

```bash
curl -X GET http://localhost:3000/api/status \
  -H "X-Transaction-ID: status-check-001"
```

---

## 5. Get Plate Numbers by Car Size

Query all plate numbers of currently parked cars filtered by car size.

### Request - Get SMALL Cars

```bash
curl -X GET "http://localhost:3000/api/plates?carSize=SMALL"
```

### Success Response (200 OK)

```json
{
  "carSize": "SMALL",
  "plateNumbers": [
    "JKL-7890",
    "MNO-1234"
  ],
  "transactionId": "550e8400-e29b-41d4-a716-446655440006"
}
```

### Request - Get MEDIUM Cars

```bash
curl -X GET "http://localhost:3000/api/plates?carSize=MEDIUM"
```

### Success Response (200 OK)

```json
{
  "carSize": "MEDIUM",
  "plateNumbers": [
    "GHI-3456",
    "PQR-5678"
  ],
  "transactionId": "550e8400-e29b-41d4-a716-446655440007"
}
```

### Request - Get LARGE Cars

```bash
curl -X GET "http://localhost:3000/api/plates?carSize=LARGE"
```

### Success Response (200 OK)

```json
{
  "carSize": "LARGE",
  "plateNumbers": [
    "DEF-9012"
  ],
  "transactionId": "550e8400-e29b-41d4-a716-446655440008"
}
```

### Response When No Cars Found

```json
{
  "carSize": "LARGE",
  "plateNumbers": [],
  "transactionId": "550e8400-e29b-41d4-a716-446655440009"
}
```

---

## 6. Get Slot Numbers by Car Size

Query all slot numbers occupied by cars of a specific size.

### Request - Get Slots for SMALL Cars

```bash
curl -X GET "http://localhost:3000/api/slots?carSize=SMALL"
```

### Success Response (200 OK)

```json
{
  "carSize": "SMALL",
  "slotNumbers": [
    5,
    8,
    12
  ],
  "transactionId": "550e8400-e29b-41d4-a716-446655440010"
}
```

### Request - Get Slots for MEDIUM Cars

```bash
curl -X GET "http://localhost:3000/api/slots?carSize=MEDIUM"
```

### Success Response (200 OK)

```json
{
  "carSize": "MEDIUM",
  "slotNumbers": [
    4,
    15,
    23
  ],
  "transactionId": "550e8400-e29b-41d4-a716-446655440011"
}
```

### Request - Get Slots for LARGE Cars

```bash
curl -X GET "http://localhost:3000/api/slots?carSize=LARGE"
```

### Success Response (200 OK)

```json
{
  "carSize": "LARGE",
  "slotNumbers": [
    3
  ],
  "transactionId": "550e8400-e29b-41d4-a716-446655440012"
}
```

### Response When No Slots Found

```json
{
  "carSize": "SMALL",
  "slotNumbers": [],
  "transactionId": "550e8400-e29b-41d4-a716-446655440013"
}
```

---

## Error Scenarios

### Error 1: Parking Lot Already Exists (409 Conflict)

**Request:**
```bash
curl -X POST http://localhost:3000/api/parking-lot \
  -H "Content-Type: application/json" \
  -d '{
    "totalSlots": 100,
    "smallSlots": 40,
    "mediumSlots": 35,
    "largeSlots": 25
  }'
```

**Response (409):**
```json
{
  "error": {
    "code": "PARKING_LOT_ALREADY_EXISTS",
    "message": "Parking lot already exists"
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440014"
}
```

### Error 2: Validation Error - Invalid Slot Distribution (400 Bad Request)

**Request:**
```bash
curl -X POST http://localhost:3000/api/parking-lot \
  -H "Content-Type: application/json" \
  -d '{
    "totalSlots": 100,
    "smallSlots": 40,
    "mediumSlots": 35,
    "largeSlots": 20
  }'
```

**Response (400):**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      "totalSlots must equal the sum of smallSlots, mediumSlots, and largeSlots"
    ]
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440015"
}
```

### Error 3: Parking Lot Not Configured (404 Not Found)

**Request:**
```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC-1234",
    "carSize": "SMALL"
  }'
```

**Response (404):**
```json
{
  "error": {
    "code": "PARKING_LOT_NOT_CONFIGURED",
    "message": "Parking lot has not been configured"
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440016"
}
```

### Error 4: Car Already Parked (409 Conflict)

**Request:**
```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC-1234",
    "carSize": "SMALL"
  }'
```

**Response (409):**
```json
{
  "error": {
    "code": "CAR_ALREADY_PARKED",
    "message": "Car with plate number ABC-1234 is already parked"
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440017"
}
```

### Error 5: No Available Slots (422 Unprocessable Entity)

**Request:**
```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "NEW-CAR",
    "carSize": "SMALL"
  }'
```

**Response (422):**
```json
{
  "error": {
    "code": "NO_AVAILABLE_SLOT",
    "message": "No available parking slot for car size SMALL"
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440018"
}
```

### Error 6: Invalid Car Size (400 Bad Request)

**Request:**
```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC-1234",
    "carSize": "EXTRA_LARGE"
  }'
```

**Response (400):**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      "carSize must be one of [SMALL, MEDIUM, LARGE]"
    ]
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440019"
}
```

### Error 7: Plate Number Too Long (400 Bad Request)

**Request:**
```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "carSize": "SMALL"
  }'
```

**Response (400):**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      "plateNumber must be at most 20 characters"
    ]
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440020"
}
```

### Error 8: Missing Required Fields (400 Bad Request)

**Request:**
```bash
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "ABC-1234"
  }'
```

**Response (400):**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      "carSize is required"
    ]
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440021"
}
```

### Error 9: Ticket Not Found (404 Not Found)

**Request - Invalid Ticket Number:**
```bash
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{
    "ticketNumber": "TKT-INVALID-999"
  }'
```

**Response (404):**
```json
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket TKT-INVALID-999 not found or already completed"
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440022"
}
```

**Request - Invalid Plate Number:**
```bash
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{
    "plateNumber": "INVALID-PLATE"
  }'
```

**Response (404):**
```json
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Active ticket not found for this plate number"
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440023"
}
```

### Error 10: Missing Required Field - Must Provide Either ticketNumber or plateNumber (400 Bad Request)

**Request:**
```bash
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{}'
```

**Response (400):**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      "Must provide either ticketNumber or plateNumber"
    ]
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440024"
}
```

### Error 11: Invalid Query Parameter (400 Bad Request)

**Request:**
```bash
curl -X GET "http://localhost:3000/api/plates?carSize=HUGE"
```

**Response (400):**
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      "carSize must be one of [SMALL, MEDIUM, LARGE]"
    ]
  },
  "transactionId": "550e8400-e29b-41d4-a716-446655440023"
}
```

---

## Complete Workflow Example

Here's a complete workflow demonstrating the typical usage of the API:

```bash
# 1. Create parking lot
curl -X POST http://localhost:3000/api/parking-lot \
  -H "Content-Type: application/json" \
  -d '{"totalSlots": 10, "smallSlots": 4, "mediumSlots": 3, "largeSlots": 3}'

# 2. Park a small car
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{"plateNumber": "SMALL-001", "carSize": "SMALL"}'

# 3. Park a medium car
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{"plateNumber": "MEDIUM-001", "carSize": "MEDIUM"}'

# 4. Park a large car
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{"plateNumber": "LARGE-001", "carSize": "LARGE"}'

# 5. Check parking status
curl -X GET http://localhost:3000/api/status

# 6. Get all small car plate numbers
curl -X GET "http://localhost:3000/api/plates?carSize=SMALL"

# 7. Get all medium car slot numbers
curl -X GET "http://localhost:3000/api/slots?carSize=MEDIUM"

# 8. Leave parking using ticket number (from step 2)
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{"ticketNumber": "TKT-20260207-001"}'

# Alternative: Leave parking using plate number
curl -X POST http://localhost:3000/api/leave \
  -H "Content-Type: application/json" \
  -d '{"plateNumber": "SMALL-001"}'

# 9. Check status again to see the slot is now available
curl -X GET http://localhost:3000/api/status

# 10. Park the same car again (allowed after leaving)
curl -X POST http://localhost:3000/api/park \
  -H "Content-Type: application/json" \
  -d '{"plateNumber": "SMALL-001", "carSize": "SMALL"}'
```

---

## HTTP Status Codes Summary

| Status Code | Meaning | When Used |
|-------------|---------|-----------|
| 200 | OK | Successful GET or POST (leave) request |
| 201 | Created | Successful resource creation (parking lot, ticket) |
| 400 | Bad Request | Validation error, invalid input |
| 404 | Not Found | Resource not found (parking lot, ticket) |
| 409 | Conflict | Resource already exists or state conflict |
| 422 | Unprocessable Entity | Business logic error (no available slots) |
| 500 | Internal Server Error | Unexpected server error |

---

## Notes

- All timestamps are in ISO 8601 format with timezone (e.g., `2026-02-07T10:30:45.123Z`)
- All JSON property names use camelCase convention
- Transaction IDs are UUIDs that can be provided via `X-Transaction-ID` header or auto-generated
- Duration is calculated in minutes (rounded)
- Slot allocation follows nearest-first strategy within allowed zones
- The same plate number can park multiple times across different visits (after completing previous tickets)
