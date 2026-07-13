-- Script SQL untuk membuat tabel yang diperlukan untuk realisasi pembelian

-- Tabel untuk dokumen request (invoice, dll)
CREATE TABLE IF NOT EXISTS request_documents (
    id SERIAL PRIMARY KEY,
    request_id INT NOT NULL,
    uploaded_by_user_id INT NOT NULL,
    category VARCHAR(50) NOT NULL, -- INVOICE, RECEIPT, etc.
    file_path VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (request_id) REFERENCES consumption_requests(id) ON DELETE CASCADE
);

-- Tabel untuk detail pembelian
CREATE TABLE IF NOT EXISTS purchase_details (
    id SERIAL PRIMARY KEY,
    request_id INT NOT NULL UNIQUE,
    invoice_doc_id INT,
    vendor_name VARCHAR(255) NOT NULL,
    purchase_date DATE NOT NULL,
    grand_total DECIMAL(10,2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (request_id) REFERENCES consumption_requests(id) ON DELETE CASCADE,
    FOREIGN KEY (invoice_doc_id) REFERENCES request_documents(id) ON DELETE SET NULL
);

-- Tabel untuk item pembelian
CREATE TABLE IF NOT EXISTS purchase_items (
    id SERIAL PRIMARY KEY,
    purchase_id INT NOT NULL,
    menu_name VARCHAR(255) NOT NULL,
    qty INT NOT NULL,
    unit_price DECIMAL(10,2) NOT NULL,
    sub_total DECIMAL(10,2) GENERATED ALWAYS AS (qty * unit_price) STORED,
    FOREIGN KEY (purchase_id) REFERENCES purchase_details(id) ON DELETE CASCADE
);

-- Index untuk performa
CREATE INDEX IF NOT EXISTS idx_request_documents_request_id ON request_documents(request_id);
CREATE INDEX IF NOT EXISTS idx_purchase_details_request_id ON purchase_details(request_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase_id ON purchase_items(purchase_id);