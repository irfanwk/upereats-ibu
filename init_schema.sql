-- Drop tables if they exist to ensure clean slate (order matters for foreign keys)
DROP TABLE IF EXISTS budget_logs CASCADE;
DROP TABLE IF EXISTS purchase_items CASCADE;
DROP TABLE IF EXISTS purchase_details CASCADE;
DROP TABLE IF EXISTS request_documents CASCADE;
DROP TABLE IF EXISTS request_items CASCADE;
DROP TABLE IF EXISTS consumption_requests CASCADE;
DROP TABLE IF EXISTS reminder_settings CASCADE;
DROP TABLE IF EXISTS cash_advances CASCADE;
DROP TABLE IF EXISTS budgets CASCADE;
DROP TABLE IF EXISTS vendors CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS departments CASCADE;

CREATE SEQUENCE IF NOT EXISTS request_id_seq START 1;

-- 1. Departments
CREATE TABLE departments (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(50) UNIQUE NOT NULL
);

-- 2. Users
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL,
    department_id INT REFERENCES departments(id),
    last_login_at TIMESTAMP
);

-- 3. Vendors
CREATE TABLE vendors (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    contact_info VARCHAR(255),
    address TEXT,
    is_active BOOLEAN DEFAULT true
);

-- 4. Budgets
CREATE TABLE budgets (
    id SERIAL PRIMARY KEY,
    department_id INT REFERENCES departments(id),
    fiscal_year INT NOT NULL,
    initial_amount DECIMAL(15,2) NOT NULL,
    current_balance DECIMAL(15,2) NOT NULL
);

-- 5. Cash Advances (UMK)
CREATE TABLE cash_advances (
    id SERIAL PRIMARY KEY,
    description TEXT,
    request_date DATE NOT NULL,
    settlement_date DATE,
    amount_requested DECIMAL(15,2) NOT NULL,
    amount_settled DECIMAL(15,2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'open',
    penerima_id INT REFERENCES users(id)
);

-- 6. Reminder Settings
CREATE TABLE reminder_settings (
    id SERIAL PRIMARY KEY,
    reminder_type VARCHAR(100) UNIQUE NOT NULL,
    target_emails TEXT[],
    threshold_days INT DEFAULT 0,
    threshold_hours INT DEFAULT 0,
    threshold_minutes INT DEFAULT 0,
    is_active BOOLEAN DEFAULT true
);

-- 7. Consumption Requests
CREATE TABLE consumption_requests (
    id SERIAL PRIMARY KEY,
    request_code VARCHAR(100) UNIQUE NOT NULL,
    requestor_id INT REFERENCES users(id),
    department_id INT REFERENCES departments(id),
    event_name VARCHAR(255) NOT NULL,
    event_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    participant_type VARCHAR(100),
    total_pax INT NOT NULL,
    status VARCHAR(50) NOT NULL,
    total_estimated_cost DECIMAL(15,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    cash_advance_id INT REFERENCES cash_advances(id),
    other_fees DECIMAL(15,2) DEFAULT 0,
    reminder_sent BOOLEAN DEFAULT false
);

-- 8. Request Items
CREATE TABLE request_items (
    id SERIAL PRIMARY KEY,
    request_id INT REFERENCES consumption_requests(id) ON DELETE CASCADE,
    consumption_type VARCHAR(100) NOT NULL,
    quantity INT NOT NULL,
    unit_price_estimated DECIMAL(15,2) DEFAULT 0,
    unit_price_actual DECIMAL(15,2) DEFAULT 0,
    notes TEXT
);

-- 9. Request Documents
CREATE TABLE request_documents (
    id SERIAL PRIMARY KEY,
    request_id INT NOT NULL REFERENCES consumption_requests(id) ON DELETE CASCADE,
    uploaded_by_user_id INT,
    category VARCHAR(50) NOT NULL,
    file_path VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. Purchase Details
CREATE TABLE purchase_details (
    id SERIAL PRIMARY KEY,
    request_id INT NOT NULL UNIQUE REFERENCES consumption_requests(id) ON DELETE CASCADE,
    invoice_doc_id INT REFERENCES request_documents(id) ON DELETE SET NULL,
    vendor_id INT REFERENCES vendors(id) ON DELETE SET NULL,
    purchase_date DATE NOT NULL,
    grand_total DECIMAL(15,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 11. Purchase Items
CREATE TABLE purchase_items (
    id SERIAL PRIMARY KEY,
    purchase_id INT NOT NULL REFERENCES purchase_details(id) ON DELETE CASCADE,
    menu_name VARCHAR(255) NOT NULL,
    qty INT NOT NULL,
    unit_price DECIMAL(15,2) NOT NULL,
    sub_total DECIMAL(15,2) GENERATED ALWAYS AS (qty * unit_price) STORED
);

-- 12. Budget Logs
CREATE TABLE budget_logs (
    id SERIAL PRIMARY KEY,
    budget_id INT REFERENCES budgets(id),
    request_id INT REFERENCES consumption_requests(id),
    purchase_detail_id INT REFERENCES purchase_details(id),
    amount DECIMAL(15,2) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed Initial Data
INSERT INTO departments (name, code) VALUES 
('Asset Management', 'ASSET'), 
('Information Technology', 'IT');

-- The hash is generated from 'admin' via bcrypt
INSERT INTO users (email, full_name, password_hash, role, department_id) VALUES 
('asset@pertamina.com', 'Asset Admin', '$2b$12$qjJ1Nh1Hltgw7gJrAWSKb./vCgu9h2vB82CXYSQF/fPZZOkiejNTy', 'asset', 1),
('requestor@pertamina.com', 'Staff IT', '$2b$12$qjJ1Nh1Hltgw7gJrAWSKb./vCgu9h2vB82CXYSQF/fPZZOkiejNTy', 'requestor', 2);

INSERT INTO budgets (department_id, fiscal_year, initial_amount, current_balance) VALUES
(1, 2024, 100000000.00, 100000000.00),
(2, 2024, 50000000.00, 50000000.00),
(1, 2025, 120000000.00, 120000000.00),
(2, 2025, 60000000.00, 60000000.00),
(1, 2026, 150000000.00, 150000000.00),
(2, 2026, 80000000.00, 80000000.00);

INSERT INTO vendors (name, contact_info, address, is_active) VALUES
('Catering Bu Ani', '08123456789', 'Jl. Sudirman No.1', true),
('Snack Box Jakarta', '08987654321', 'Jl. Thamrin No.2', true);
