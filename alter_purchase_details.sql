-- Script untuk mengubah vendor_name menjadi vendor_id di tabel purchase_details

-- 1. Tambah kolom vendor_id baru
ALTER TABLE purchase_details ADD COLUMN vendor_id INT;

-- 2. Update vendor_id berdasarkan vendor_name (jika ada data)
-- Asumsikan vendor_name match dengan vendors.name
UPDATE purchase_details
SET vendor_id = v.id
FROM vendors v
WHERE purchase_details.vendor_name = v.name;

-- 3. Drop kolom vendor_name lama
ALTER TABLE purchase_details DROP COLUMN vendor_name;

-- 4. Tambah foreign key constraint
ALTER TABLE purchase_details ADD CONSTRAINT fk_purchase_details_vendor
FOREIGN KEY (vendor_id) REFERENCES vendors(id) ON DELETE SET NULL;

-- 5. Optional: Rename kolom jika perlu, tapi vendor_id sudah tepat