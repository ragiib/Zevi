-- Migration 1: Enable required PostgreSQL extensions (pgcrypto for gen_random_uuid, postgis for geospatial queries)
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS postgis;
