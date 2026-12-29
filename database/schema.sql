-- Chicken Shop Customer Receivables - Neon PostgreSQL schema
-- Safe to run multiple times (idempotent).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS receivables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    customer_name VARCHAR(150) NOT NULL,

    phone VARCHAR(20),

    amount NUMERIC(12,2) NOT NULL
        CHECK (amount > 0),

    paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0
        CHECK (paid_amount >= 0 AND paid_amount <= amount),

    status VARCHAR(20) NOT NULL DEFAULT 'unpaid'
        CHECK (status IN ('unpaid', 'paid')),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    paid_at TIMESTAMPTZ
);

-- Upgrade existing tables created before partial payments were added.
ALTER TABLE receivables
    ADD COLUMN IF NOT EXISTS paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0;

UPDATE receivables
   SET paid_amount = amount
 WHERE status = 'paid' AND paid_amount = 0;

CREATE INDEX IF NOT EXISTS idx_receivables_status
ON receivables(status);

CREATE INDEX IF NOT EXISTS idx_receivables_created_at
ON receivables(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_receivables_customer_name
ON receivables(customer_name);

-- Single-row subscription control managed by Super Admin.
CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    plan_name VARCHAR(100) NOT NULL DEFAULT 'Standard Plan',
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'suspended')),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by VARCHAR(100)
);

INSERT INTO subscriptions (id, plan_name, status, expires_at, updated_by)
VALUES (1, 'Standard Plan', 'active', NOW() + INTERVAL '30 days', 'system')
ON CONFLICT (id) DO NOTHING;

-- Invoice history (Cash and Credit bills)
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bill_no VARCHAR(40) NOT NULL,
    payment_mode VARCHAR(20) NOT NULL CHECK (payment_mode IN ('cash', 'credit')),
    customer_name VARCHAR(150) NOT NULL DEFAULT 'Walk-in Customer',
    phone VARCHAR(20),
    items JSONB NOT NULL,
    sub_total NUMERIC(12,2) NOT NULL CHECK (sub_total >= 0),
    discount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
    grand_total NUMERIC(12,2) NOT NULL CHECK (grand_total >= 0),
    cash_paid NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cash_paid >= 0),
    credit_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (credit_amount >= 0),
    previous_due NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (previous_due >= 0),
    cashier VARCHAR(150),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_created_at
ON invoices(created_at DESC);
