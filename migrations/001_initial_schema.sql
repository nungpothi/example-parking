-- Migration: 001_initial_schema.sql
-- Description: Initial database schema for Parking Lot Management System
-- Creates tables, enums, indexes, and constraints

-- Create ENUM types
CREATE TYPE car_size_enum AS ENUM ('SMALL', 'MEDIUM', 'LARGE');
CREATE TYPE ticket_status_enum AS ENUM ('ACTIVE', 'COMPLETED');

-- Table: parking_lot_config
-- Stores the single parking lot configuration
CREATE TABLE parking_lot_config (
  id INTEGER PRIMARY KEY DEFAULT 1,
  total_slots INTEGER NOT NULL,
  small_slots INTEGER NOT NULL,
  medium_slots INTEGER NOT NULL,
  large_slots INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT single_row CHECK (id = 1),
  CONSTRAINT valid_slot_distribution CHECK (total_slots = small_slots + medium_slots + large_slots)
);

-- Table: parking_slots
-- Stores individual parking slot information
CREATE TABLE parking_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_number INTEGER UNIQUE NOT NULL,
  max_car_size car_size_enum NOT NULL,
  is_occupied BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Table: tickets
-- Stores parking ticket information
CREATE TABLE tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number VARCHAR(50) UNIQUE NOT NULL,
  slot_number INTEGER NOT NULL,
  plate_number VARCHAR(20) NOT NULL,
  car_size car_size_enum NOT NULL,
  status ticket_status_enum DEFAULT 'ACTIVE',
  entry_time TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  exit_time TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for parking_slots table
CREATE INDEX idx_slots_number ON parking_slots(slot_number);
CREATE INDEX idx_slots_occupied ON parking_slots(is_occupied);

-- Indexes for tickets table
CREATE INDEX idx_tickets_plate_status ON tickets(plate_number, status);
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_size_status ON tickets(car_size, status);
CREATE INDEX idx_tickets_number ON tickets(ticket_number);
