package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/lib/pq"
	"golang.org/x/crypto/bcrypt"
	//"github.com/rs/cors"
)

// Struktur data yang sama dengan tabel di Database
type Vendor struct {
	ID          int    `json:"id"`
	Name        string `json:"name"`
	ContactInfo string `json:"contact_info"`
	Address     string `json:"address"`
	IsActive    bool   `json:"is_active"`
}

type Department struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
	Code string `json:"code"`
}

type Budget struct {
	ID             int     `json:"id"`
	DepartmentID   int     `json:"department_id"`
	DepartmentName string  `json:"department_name"` // Untuk tampilan di tabel
	FiscalYear     int     `json:"fiscal_year"`
	InitialAmount  float64 `json:"initial_amount"`
	CurrentBalance float64 `json:"current_balance"`
}

type CashAdvance struct {
	ID              int     `json:"id"`
	Description     string  `json:"description"`
	RequestDate     string  `json:"request_date"`
	SettlementDate  *string `json:"settlement_date"`
	AmountRequested float64 `json:"amount_requested"`
	AmountSettled   float64 `json:"amount_settled"`
	Status          string  `json:"status"` // "open" atau "closed"
}

type ReminderSetting struct {
	ID               int      `json:"id"`
	ReminderType     string   `json:"reminder_type"`
	TargetEmails     []string `json:"target_emails"` // Array of strings
	ThresholdDays    int      `json:"threshold_days"`
	ThresholdHours   int      `json:"threshold_hours"`
	ThresholdMinutes int      `json:"threshold_minutes"`
	IsActive         bool     `json:"is_active"`
}

type ConsumptionRequest struct {
	ID                 int           `json:"id"`
	RequestorID        int           `json:"requestor_id"`
	DepartmentID       int           `json:"department_id"`
	EventName          string        `json:"event_name"`
	EventDate          string        `json:"event_date"` // YYYY-MM-DD
	StartTime          string        `json:"start_time"` // HH:MM
	EndTime            string        `json:"end_time"`   // HH:MM
	ParticipantType    string        `json:"participant_type"`
	TotalPax           int           `json:"total_pax"`
	TotalEstimatedCost float64       `json:"total_estimated_cost"`
	Items              []RequestItem `json:"items"`
}

type RequestItem struct {
	ID                 int     `json:"id"`
	RequestID          int     `json:"request_id"`
	ConsumptionType    string  `json:"consumption_type"`     // 'SNACK' atau 'MAKAN_BERAT'
	Quantity           int     `json:"quantity"`             // Akan diisi otomatis dari total_pax
	UnitPriceEstimated float64 `json:"unit_price_estimated"` // Plafon harga awal
	UnitPriceActual    float64 `json:"unit_price_actual"`    // Diisi setelah ada nota/invoice
	Notes              string  `json:"notes"`
}

type LoginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type UserResponse struct {
	ID             int    `json:"id"`
	Email          string `json:"email"`
	FullName       string `json:"full_name"`
	DepartmentID   int    `json:"department_id"`
	DepartmentName string `json:"department_name"`
	Role           string `json:"role"`
}

// RequestDocument merepresentasikan tabel request_documents
type RequestDocument struct {
	ID               int       `json:"id"`
	RequestID        int       `json:"request_id"`
	UploadedByUserID int       `json:"uploaded_by_user_id"`
	Category         string    `json:"category"` // Enum doc_category
	FilePath         string    `json:"file_path"`
	FileName         string    `json:"file_name"`
	MimeType         string    `json:"mime_type"`
	UploadedAt       time.Time `json:"uploaded_at"`
}

// PurchaseDetail merepresentasikan tabel purchase_details
type PurchaseDetail struct {
	ID           int       `json:"id"`
	RequestID    int       `json:"request_id"`
	InvoiceDocID *int      `json:"invoice_doc_id"` // Menggunakan pointer karena ON DELETE SET NULL (bisa nil)
	VendorID     int       `json:"vendor_id"`
	PurchaseDate string    `json:"purchase_date"` // String untuk kemudahan format YYYY-MM-DD dari frontend
	GrandTotal   float64   `json:"grand_total"`
	CreatedAt    time.Time `json:"created_at"`
}

// PurchaseItem merepresentasikan tabel purchase_items
type PurchaseItem struct {
	ID         int     `json:"id"`
	PurchaseID int     `json:"purchase_id"`
	MenuName   string  `json:"menu_name"`
	Qty        int     `json:"qty"`
	UnitPrice  float64 `json:"unit_price"`
	SubTotal   float64 `json:"sub_total"` // Dibaca dari kolom GENERATED ALWAYS
}

// RealisasiRequestWrapper digunakan untuk menangkap data utuh dari Frontend Dashboard
type RealisasiRequestWrapper struct {
	RequestID    int             `json:"request_id"`
	Status       string          `json:"status"` // Untuk update ke consumption_requests
	VendorID     int             `json:"vendor_id"`
	PurchaseDate string          `json:"purchase_date"`
	GrandTotal   float64         `json:"grand_total"`
	Items        []PurchaseItem  `json:"items"`
	InvoiceFile  RequestDocument `json:"invoice_file"`
}

var db *sql.DB

func main() {
	h, _ := bcrypt.GenerateFromPassword([]byte("admin"), bcrypt.DefaultCost)
	fmt.Println("HASH BARU ANDA:", string(h))

	var err error
	// 1. Sesuaikan dengan setting PostgreSQL Anda
	connStr := "host=localhost port=5432 user=postgres password=admin dbname=sim_konsumsi_db sslmode=disable"

	db, err = sql.Open("postgres", connStr)
	if err != nil {
		log.Fatal(err)
	}

	err = db.Ping()
	if err != nil {
		log.Fatalf("Database tidak terhubung: %v", err)
	}
	fmt.Println("✅ Terhubung ke PostgreSQL!")

	// Create tables if not exist
	createTablesIfNotExist(db)

	//StartReminderWorker(db)

	// 2. Routing API
	http.HandleFunc("/api/vendors", handleVendors)
	http.HandleFunc("/api/departments", handleDepartments)
	http.HandleFunc("/api/budgets", handleBudgets)
	http.HandleFunc("/api/cash-advances", handleCashAdvances)
	http.HandleFunc("/api/cash-advances/settle", handleSettleCashAdvance)
	http.HandleFunc("/api/reminder-settings", handleReminderSettings)
	http.HandleFunc("/api/requests", handleCreateRequest)
	http.HandleFunc("/api/login", handleLogin(db))
	http.HandleFunc("/api/asset/requests", handleGetAssetRequests)
	http.HandleFunc("/api/asset/update-status", handleUpdateStatus)
	http.HandleFunc("/api/asset/update-full", handleUpdateFull)
	http.HandleFunc("/api/purchase-details/", handleGetPurchaseDetails)
	http.HandleFunc("/api/settlement/upload", handleUploadSettlementDocuments)
	http.HandleFunc("/api/document-categories", handleGetDocumentCategories)
	http.HandleFunc("/api/settlement-report", handleSettlementReport)
	http.HandleFunc("/api/settlement-report/preview", handleSettlementReportPreview)
	http.HandleFunc("/api/settlement-report/link", handleLinkCashAdvance)

	StartReminderWorker(db)
	/*
		mux := http.NewServeMux()
		mux.HandleFunc("/api/requests", handleCreateRequest)

		handler := cors.New(cors.Options{
			AllowedOrigins: []string{"http://localhost:3000"},
			AllowedMethods: []string{"POST", "GET", "OPTIONS"},
			AllowedHeaders: []string{"Content-Type"},
		}).Handler(mux)
	*/

	// 3. Jalankan Server
	fmt.Println("🚀 Server Backend jalan di http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", enableCORS(http.DefaultServeMux)))
}

func generateRequestCode(db *sql.DB) (string, error) {
	var nextVal int
	// Ambil nilai berikutnya dari sequence database
	err := db.QueryRow("SELECT nextval('request_id_seq')").Scan(&nextVal)
	if err != nil {
		return "", err
	}

	// Ambil tahun saat ini
	currentYear := time.Now().Format("2006")

	// Format menjadi REQ-2026-00001 (%05d artinya angka 1 menjadi 00001)
	requestCode := fmt.Sprintf("REQ-%s-%05d", currentYear, nextVal)

	return requestCode, nil
}

// Fungsi untuk mengatur Get (Ambil) dan Post (Simpan) data
func handleVendors(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Content-Type", "application/json")

	if r.Method == "OPTIONS" {
		return
	}

	if r.Method == "GET" {
		// ... (kode GET tetap sama)
		rows, _ := db.Query("SELECT id, name, contact_info, address, is_active FROM vendors WHERE is_active = true ORDER BY name ASC")
		defer rows.Close()
		var vendors []Vendor
		for rows.Next() {
			var v Vendor
			rows.Scan(&v.ID, &v.Name, &v.ContactInfo, &v.Address, &v.IsActive)
			vendors = append(vendors, v)
		}
		json.NewEncoder(w).Encode(vendors)

	} else if r.Method == "POST" {
		var v Vendor
		json.NewDecoder(r.Body).Decode(&v)

		// LOGIKA BARU: Jika ID ada, lakukan UPDATE. Jika tidak ada, lakukan INSERT.
		if v.ID != 0 {
			query := `UPDATE vendors SET name=$1, contact_info=$2, address=$3, is_active=$4 WHERE id=$5`
			_, err := db.Exec(query, v.Name, v.ContactInfo, v.Address, v.IsActive, v.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			fmt.Println("✅ Data Vendor ID", v.ID, "berhasil di-update")
		} else {
			query := `INSERT INTO vendors (name, contact_info, address, is_active) VALUES ($1, $2, $3, $4) RETURNING id`
			err := db.QueryRow(query, v.Name, v.ContactInfo, v.Address, v.IsActive).Scan(&v.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			fmt.Println("✅ Vendor baru berhasil ditambah")
		}

		w.WriteHeader(http.StatusOK)
		json.NewEncoder(w).Encode(v)
	}
}

func handleDepartments(w http.ResponseWriter, r *http.Request) {
	if r.Method == "GET" {
		rows, err := db.Query("SELECT id, name, code FROM departments ORDER BY name ASC")
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		var deps []Department
		for rows.Next() {
			var d Department
			rows.Scan(&d.ID, &d.Name, &d.Code)
			deps = append(deps, d)
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(deps)
	}
}

func handleBudgets(w http.ResponseWriter, r *http.Request) {
	if r.Method == "GET" {
		// Query menggunakan JOIN agar nama departemen muncul
		query := `SELECT b.id, b.department_id, d.name, b.fiscal_year, b.initial_amount, b.current_balance 
                  FROM budgets b 
                  JOIN departments d ON b.department_id = d.id 
                  ORDER BY b.fiscal_year DESC`

		rows, err := db.Query(query) // Variabel rows dideklarasikan di sini
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer rows.Close() // rows digunakan di sini, jadi tidak akan error lagi

		var budgets []Budget
		for rows.Next() { // rows digunakan untuk looping data
			var b Budget
			err := rows.Scan(&b.ID, &b.DepartmentID, &b.DepartmentName, &b.FiscalYear, &b.InitialAmount, &b.CurrentBalance)
			if err != nil {
				log.Println(err)
				continue
			}
			budgets = append(budgets, b)
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(budgets)

	} else if r.Method == "POST" {
		var b Budget
		json.NewDecoder(r.Body).Decode(&b)

		// SOLUSI DUPLICATE KEY: Cek apakah ini Update (ID != 0) atau Insert (ID == 0)
		if b.ID != 0 {
			// Gunakan UPDATE jika sedang mengedit
			query := `UPDATE budgets SET department_id=$1, fiscal_year=$2, initial_amount=$3, current_balance=$3 
                      WHERE id=$4`
			_, err := db.Exec(query, b.DepartmentID, b.FiscalYear, b.InitialAmount, b.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		} else {
			// Gunakan INSERT jika data baru
			query := `INSERT INTO budgets (department_id, fiscal_year, initial_amount, current_balance) 
                      VALUES ($1, $2, $3, $3) RETURNING id`
			err := db.QueryRow(query, b.DepartmentID, b.FiscalYear, b.InitialAmount).Scan(&b.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		}
		json.NewEncoder(w).Encode(b)
	}
}

func handleCashAdvances(w http.ResponseWriter, r *http.Request) {
	if r.Method == "GET" {
		// --- LOGIKA GET (AMBIL DATA) ---
		// Kita urutkan berdasarkan id terbaru agar data baru muncul di paling atas
		query := `SELECT id, description, request_date, settlement_date, amount_requested, amount_settled, status 
				  FROM cash_advances ORDER BY id DESC`

		rows, err := db.Query(query)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		var advances []CashAdvance
		for rows.Next() {
			var a CashAdvance
			// Scan data dari DB ke struct CashAdvance
			err := rows.Scan(&a.ID, &a.Description, &a.RequestDate, &a.SettlementDate, &a.AmountRequested, &a.AmountSettled, &a.Status)
			if err != nil {
				log.Println("Error scanning cash advance:", err)
				continue
			}
			advances = append(advances, a)
		}

		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(advances)

	} else if r.Method == "POST" {
		// --- LOGIKA POST & UPDATE ---
		var a CashAdvance
		json.NewDecoder(r.Body).Decode(&a)

		if a.ID != 0 {
			// Jika ada ID, lakukan UPDATE
			query := `UPDATE cash_advances SET description=$1, request_date=$2, amount_requested=$3, status=$4 WHERE id=$5`
			_, err := db.Exec(query, a.Description, a.RequestDate, a.AmountRequested, a.Status, a.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		} else {
			// Cek apakah masih ada UMK yang berstatus 'open'
			var count int
			err := db.QueryRow("SELECT COUNT(*) FROM cash_advances WHERE status = 'open'").Scan(&count)
			if err != nil {
				http.Error(w, "Gagal mengecek status UMK", http.StatusInternalServerError)
				return
			}
			if count > 0 {
				http.Error(w, "Tidak bisa menambah UMK baru karena masih ada UMK yang belum diselesaikan (open).", http.StatusBadRequest)
				return
			}

			// Jika ID nol, lakukan INSERT
			query := `INSERT INTO cash_advances (description, request_date, amount_requested, status) 
					  VALUES ($1, $2, $3, 'open') RETURNING id`
			err = db.QueryRow(query, a.Description, a.RequestDate, a.AmountRequested).Scan(&a.ID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		}
		json.NewEncoder(w).Encode(a)
	}
}

func handleSettleCashAdvance(w http.ResponseWriter, r *http.Request) {
	if r.Method != "POST" {
		return
	}
	id := r.URL.Query().Get("id")

	// 1. Hitung total dari consumption_requests yang punya cash_advance_id ini
	var totalSettled float64
	queryTotal := `
		SELECT COALESCE(SUM(pd.grand_total + COALESCE(cr.other_fees, 0)), 0) 
		FROM consumption_requests cr
		JOIN purchase_details pd ON cr.id = pd.request_id
		WHERE cr.cash_advance_id = $1`
	err := db.QueryRow(queryTotal, id).Scan(&totalSettled)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	// 2. Update tabel cash_advances: isi realisasi, tanggal settlement, dan ubah status jadi closed
	queryUpdate := `UPDATE cash_advances SET amount_settled = $1, settlement_date = CURRENT_DATE, status = 'closed' WHERE id = $2`
	_, err = db.Exec(queryUpdate, totalSettled, id)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
	fmt.Fprint(w, "Settlement Success")
}

func handleReminderSettings(w http.ResponseWriter, r *http.Request) {
	// CORS (Jika frontend dan backend beda port)
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "GET" {
		rows, _ := db.Query("SELECT id, reminder_type, target_emails, threshold_days, threshold_hours, threshold_minutes, is_active FROM reminder_settings")
		defer rows.Close()

		var settings []ReminderSetting
		for rows.Next() {
			var s ReminderSetting
			// Scan array menggunakan pq.Array
			rows.Scan(&s.ID, &s.ReminderType, pq.Array(&s.TargetEmails), &s.ThresholdDays, &s.ThresholdHours, &s.ThresholdMinutes, &s.IsActive)
			settings = append(settings, s)
		}
		json.NewEncoder(w).Encode(settings)

	} else if r.Method == "POST" {
		var s ReminderSetting
		json.NewDecoder(r.Body).Decode(&s)

		query := `INSERT INTO reminder_settings (reminder_type, target_emails, threshold_days, threshold_hours, threshold_minutes, is_active) 
				  VALUES ($1, $2, $3, $4, $5, $6)
				  ON CONFLICT (reminder_type) 
				  DO UPDATE SET target_emails = EXCLUDED.target_emails, 
								threshold_days = EXCLUDED.threshold_days, 
								threshold_hours = EXCLUDED.threshold_hours, 
								threshold_minutes = EXCLUDED.threshold_minutes,
								is_active = EXCLUDED.is_active`

		_, err := db.Exec(query, s.ReminderType, pq.Array(s.TargetEmails), s.ThresholdDays, s.ThresholdHours, s.ThresholdMinutes, s.IsActive)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusOK)
	}
}

func handleCreateRequest(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req ConsumptionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	// 1. VALIDASI H-3
	eventDate, _ := time.Parse("2006-01-02", req.EventDate)
	if time.Until(eventDate).Hours() < 72 {
		http.Error(w, "Pemesanan minimal H-3", http.StatusBadRequest)
		return
	}

	// 2. DATABASE TRANSACTION
	tx, err := db.Begin()
	if err != nil {
		http.Error(w, "Server Error", http.StatusInternalServerError)
		return
	}

	//requestCode := fmt.Sprintf("REQ-%d", time.Now().Unix())
	var lastID int

	requestCode, err := generateRequestCode(db)
	if err != nil {
		log.Println("Gagal generate ID:", err)
		http.Error(w, "Internal Server Error", http.StatusInternalServerError)
		return
	}

	var user UserResponse
	err = db.QueryRow(`
    SELECT u.id, u.email, u.full_name, u.department_id, d.name 
    FROM users u 
    LEFT JOIN departments d ON u.department_id = d.id 
    WHERE u.id = $1`, req.RequestorID).Scan(
		&user.ID,
		&user.Email,
		&user.FullName,
		&user.DepartmentID,   // Scan ID departemen (int)
		&user.DepartmentName, // Scan Nama departemen (string)
	)
	if err != nil {
		log.Println("User tidak ditemukan:", err)
		// Berikan fallback jika user tidak ditemukan agar email tidak error
		user.FullName = "John Doe"
		user.DepartmentName = "Universitas Pertamina"
	}

	queryReq := `
    INSERT INTO consumption_requests (
        request_code, requestor_id, department_id, event_name, 
        event_date, start_time, end_time, participant_type, 
        total_pax, status, total_estimated_cost, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'PENDING', 0, $10) 
    RETURNING id`

	// 2. Tambahkan time.Now() sebagai argumen ke-10 ($10)
	err = tx.QueryRow(queryReq,
		requestCode, user.ID, user.DepartmentID, req.EventName,
		eventDate, req.StartTime, req.EndTime, req.ParticipantType,
		req.TotalPax, time.Now()).Scan(&lastID) // Menggunakan time.Now()
	if err != nil {
		tx.Rollback()
		http.Error(w, "Gagal simpan request: "+err.Error(), http.StatusInternalServerError)
		return
	}

	// 3. INSERT ITEMS (Sesuai skema Anda: id, request_id, consumption_type, quantity, unit_price_estimated, unit_price_actual, notes)
	queryItem := `
		INSERT INTO request_items (
			request_id, consumption_type, quantity, unit_price_estimated, unit_price_actual, notes
		) VALUES ($1, $2, $3, $4, $5, $6)`

	for _, item := range req.Items {
		// Quantity otomatis mengikuti total_pax dari parent
		// Unit Price diatur ke 0 sesuai instruksi Anda
		_, err = tx.Exec(queryItem, lastID, item.ConsumptionType, req.TotalPax, 0, 0, item.Notes)
		if err != nil {
			tx.Rollback()
			http.Error(w, "Gagal simpan item: "+err.Error(), http.StatusInternalServerError)
			return
		}
	}

	/*
			go func() {
		    	// 1. Kirim Email (Sudah ada)
		    	SendNotificationEmail(req, requestCode, user)

		    	// 2. Kirim Kalender Langsung ke Requestor (Halaman Dashboard Anda)
		    	// Format tanggal dari string ke time.Time
		    	eventDate, _ := time.Parse("2006-01-02", req.EventDate)

		    	// Kirim ke Requestor
		    	//err := CreateCalendarInvite([]string{user.Email}, "[UPEReats] "+req.EventName, "Kode: "+requestCode, eventDate)
		    	if err != nil {
		        	log.Printf("❌ Gagal kalender requestor: %v", err)
		    	}

		    	// Kirim ke Staff Asset (std33220311@gmail.com atau email dari DB)
		    	assetEmail := "std33220311@gmail.com"
		    	err = CreateCalendarInvite([]string{assetEmail}, "[TUGAS ASSET] "+req.EventName, "Mohon siapkan konsumsi untuk "+requestCode, eventDate)
		    	if err != nil {
		        	log.Printf("❌ Gagal kalender asset: %v", err)
		    	}
			}()
	*/

	// main.go - Di dalam handleCreateRequest

	go func() {
		// 1. Kirim Email Notifikasi (Sudah Berhasil)
		err := SendNotificationEmail(req, requestCode, user)
		if err != nil {
			fmt.Printf("❌ Gagal kirim email: %v\n", err)
		} else {
			fmt.Println("✅ Email notifikasi terkirim.")
		}

		// 2. Kirim Kalender (Metode Invite)
		// Kumpulkan semua yang perlu diundang dalam satu slice
		listUndangan := []string{user.Email, "std33220311@gmail.com", "susantymeredita@gmail.com"}

		eventDateCal, _ := time.Parse("2006-01-02", req.EventDate)
		hMinus1 := eventDateCal.AddDate(0, 0, -1)
		// Atur waktu reminder pada pukul 09:00 pagi, 1 hari sebelum event
		hMinus1 = time.Date(hMinus1.Year(), hMinus1.Month(), hMinus1.Day(), 9, 0, 0, 0, time.Local)
		errCal := CreateCalendarInvite(listUndangan, "[UPEReats] "+req.EventName, "Request: "+requestCode, hMinus1)
		if errCal != nil {
			log.Printf("❌ Gagal kalender: %v", errCal)
		} else {
			db.Exec("UPDATE consumption_requests SET reminder_sent = true WHERE id = $1", lastID)
			fmt.Println("✅ Reminder kalender terkirim.")
		}
	}()

	var currentBalance float64
	err = tx.QueryRow(`
    	SELECT current_balance 
    	FROM budgets 
    	WHERE department_id = $1 AND fiscal_year = $2`,
		user.DepartmentID, time.Now().Year()).Scan(&currentBalance)

	if err != nil {
		tx.Rollback()
		log.Println("❌ Gagal mengambil data anggaran:", err)
		http.Error(w, "Data anggaran departemen tidak ditemukan", http.StatusInternalServerError)
		return
	}

	// 2. Periksa apakah estimasi biaya mencukupi
	if currentBalance < req.TotalEstimatedCost {
		tx.Rollback()
		http.Error(w, "Saldo anggaran departemen tidak mencukupi", http.StatusBadRequest)
		return
	}

	// 3. Kurangi saldo di tabel budgets
	_, err = tx.Exec(`
    	UPDATE budgets 
    	SET current_balance = current_balance - $1 
    	WHERE department_id = $2 AND fiscal_year = $3`,
		req.TotalEstimatedCost, user.DepartmentID, time.Now().Year())

	if err != nil {
		tx.Rollback()
		log.Println("❌ Gagal mengupdate saldo anggaran:", err)
		http.Error(w, "Gagal memperbarui saldo anggaran", http.StatusInternalServerError)
		return
	}

	if err := tx.Commit(); err != nil {
		http.Error(w, "Gagal commit", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"request_code": requestCode})
}

func handleLogin(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var creds LoginRequest
		if err := json.NewDecoder(r.Body).Decode(&creds); err != nil {
			http.Error(w, "Invalid request", http.StatusBadRequest)
			return
		}

		creds.Email = strings.TrimSpace(creds.Email)
		creds.Password = strings.TrimSpace(creds.Password)

		var user UserResponse
		var hashedPassword string

		// PERBAIKAN:
		// 1. SELECT harus menyertakan password_hash dan role agar Scan tidak error
		// 2. WHERE harus menggunakan u.email karena creds.Email yang dikirim
		query := `
			SELECT u.id, u.email, u.full_name, u.password_hash, u.role, u.department_id, d.name 
			FROM users u
			LEFT JOIN departments d ON u.department_id = d.id
			WHERE u.email = $1`

		// Urutan Scan HARUS SAMA dengan urutan SELECT di atas
		err := db.QueryRow(query, creds.Email).Scan(
			&user.ID,
			&user.Email,
			&user.FullName,
			&hashedPassword,
			&user.Role,
			&user.DepartmentID,
			&user.DepartmentName,
		)

		if err != nil {
			log.Println("❌ User tidak ditemukan:", creds.Email, "| Error:", err)
			http.Error(w, "Email tidak ditemukan", http.StatusUnauthorized)
			return
		}

		log.Println("✅ User ditemukan:", user.Email, "| Role:", user.Role)

		// Verifikasi password
		// main.go - Di dalam fungsi handleLogin
		err = bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(creds.Password))
		if err != nil {
			// TAMBAHKAN DUA BARIS LOG INI:
			log.Printf("DEBUG: Hash di DB: [%s]", hashedPassword)
			log.Printf("DEBUG: Password Input: [%s]", creds.Password)

			log.Println("❌ Password salah untuk:", creds.Email)
			http.Error(w, "Password salah", http.StatusUnauthorized)
			return
		}

		log.Println("✅ Login Berhasil:", user.Email)

		db.Exec("UPDATE users SET last_login_at = NOW() WHERE id = $1", user.ID)
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(user)
	}
}

func handleGetAssetRequests(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")

	// Parse query params
	pageStr := r.URL.Query().Get("page")
	limitStr := r.URL.Query().Get("limit")
	statusStr := r.URL.Query().Get("status")

	page := 1
	limit := 10
	statusFilter := "IN ('PENDING', 'ORDERED', 'READY')"
	if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
		page = p
	}
	if l, err := strconv.Atoi(limitStr); err == nil && l > 0 {
		limit = l
	}
	// If no page param, return all (for backward compatibility)
	noPagination := pageStr == ""
	if noPagination {
		limit = 10000 // large number
		page = 1
	}
	if statusStr != "" {
		// If status param provided, use it
		statuses := strings.Split(statusStr, ",")
		for i, s := range statuses {
			statuses[i] = "'" + strings.TrimSpace(s) + "'"
		}
		statusFilter = "IN (" + strings.Join(statuses, ",") + ")"
	}

	offset := (page - 1) * limit

	// Get total count
	countQuery := fmt.Sprintf("SELECT COUNT(*) FROM consumption_requests cr LEFT JOIN users u ON cr.requestor_id = u.id WHERE cr.status %s", statusFilter)
	var total int
	err := db.QueryRow(countQuery).Scan(&total)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	// Query with pagination
	query := fmt.Sprintf(`
        SELECT cr.id, cr.request_code, cr.event_name, cr.event_date, cr.status, COALESCE(d.name, 'N/A'), u.id,
               cr.total_pax, (SELECT string_agg(consumption_type, ', ') FROM request_items WHERE request_id = cr.id) AS consumption_types
        FROM consumption_requests cr 
        LEFT JOIN users u ON cr.requestor_id = u.id 
        LEFT JOIN departments d ON u.department_id = d.id 
        WHERE cr.status %s
        ORDER BY cr.event_date ASC
        LIMIT $1 OFFSET $2`, statusFilter)

	rows, err := db.Query(query, limit, offset)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var results []map[string]interface{}
	for rows.Next() {
		var id int
		var code, name, status, institution string
		var date time.Time
		var requestorID int
		var totalPax sql.NullInt64
		var consumptionTypes sql.NullString

		err := rows.Scan(&id, &code, &name, &date, &status, &institution, &requestorID, &totalPax, &consumptionTypes)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		results = append(results, map[string]interface{}{
			"id":                id,
			"request_code":      code,
			"event_name":        name,
			"event_date":        date.Format("2006-01-02"),
			"status":            status,
			"institution":       institution,
			"requestor_id":      requestorID,
			"total_pax":         totalPax.Int64,
			"consumption_types": consumptionTypes.String,
		})
	}

	if err = rows.Err(); err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	if noPagination {
		// Return array directly for backward compatibility
		json.NewEncoder(w).Encode(results)
	} else {
		totalPages := (total + limit - 1) / limit
		response := map[string]interface{}{
			"data":       results,
			"total":      total,
			"page":       page,
			"limit":      limit,
			"totalPages": totalPages,
		}
		json.NewEncoder(w).Encode(response)
	}
}

func handleUpdateStatus(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		return
	}

	var input struct {
		ID     int    `json:"id"`
		Status string `json:"status"`
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	var checkStatus string
	if err := db.QueryRow("SELECT status FROM consumption_requests WHERE id = $1", input.ID).Scan(&checkStatus); err == nil {
		if checkStatus == "CANCELLED" && input.Status != "CANCELLED" {
			http.Error(w, "Tidak dapat mengubah status dari request yang telah dibatalkan", http.StatusBadRequest)
			return
		}
	}

	// Query untuk memperbarui status berdasarkan ID
	query := "UPDATE consumption_requests SET status = $1 WHERE id = $2"
	_, err := db.Exec(query, input.Status, input.ID)
	if err != nil {
		http.Error(w, "Gagal update database", http.StatusInternalServerError)
		return
	}

	// Kirim email notifikasi ke requestor
	var userEmail, requestCode string
	err = db.QueryRow(`
		SELECT u.email, cr.request_code
		FROM consumption_requests cr
		JOIN users u ON cr.requestor_id = u.id
		WHERE cr.id = $1`, input.ID).Scan(&userEmail, &requestCode)
	if err == nil {
		sendStatusUpdateEmail(userEmail, requestCode, input.Status)
	}

	w.WriteHeader(http.StatusOK)
	json.NewEncoder(w).Encode(map[string]string{"status": "success", "message": "Status berhasil diubah"})
}

/*
func handleUpdateFull(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		return
	}

	var input struct {
		ID         int     `json:"id"`
		Status     string  `json:"status"`
		Vendor     string  `json:"vendor"`
		Date       string  `json:"date"`
		Items      []Item  `json:"items"`
		GrandTotal float64 `json:"grand_total"`
	}

	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Invalid JSON", http.StatusBadRequest)
		return
	}

	// 1. Update Status di tabel utama
	_, err := db.Exec("UPDATE consumption_requests SET status = $1 WHERE id = $2", input.Status, input.ID)
	if err != nil {
		http.Error(w, "Gagal update status", http.StatusInternalServerError)
		return
	}

	// 2. Simpan atau Update data vendor (upsert)
	// Asumsi Anda sudah punya tabel purchase_details
	_, err = db.Exec(`
        INSERT INTO purchase_details (request_id, vendor_name, purchase_date, grand_total)
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (request_id) DO UPDATE
        SET vendor_name = $2, purchase_date = $3, grand_total = $4`,
		input.ID, input.Vendor, input.Date, input.GrandTotal)

	if err != nil {
		http.Error(w, "Gagal simpan realisasi", http.StatusInternalServerError)
		return
	}

	w.WriteHeader(http.StatusOK)
}
*/

func handleUpdateFull(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		return
	}

	// 1. Tangkap input dari Frontend menggunakan Wrapper
	var input RealisasiRequestWrapper
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Invalid JSON format: "+err.Error(), http.StatusBadRequest)
		return
	}
	fmt.Printf("DEBUG: Received input - RequestID: %d, Status: %s, VendorID: %d\n", input.RequestID, input.Status, input.VendorID)

	var checkStatus string
	if err := db.QueryRow("SELECT status FROM consumption_requests WHERE id = $1", input.RequestID).Scan(&checkStatus); err == nil {
		if checkStatus == "CANCELLED" {
			http.Error(w, "Tidak dapat memproses request yang telah dibatalkan", http.StatusBadRequest)
			return
		}
	}

	// 2. Mulai Transaksi Database
	tx, err := db.Begin()
	if err != nil {
		http.Error(w, "Gagal memulai transaksi", http.StatusInternalServerError)
		return
	}

	// 3. Update Status di tabel consumption_requests
	_, err = tx.Exec("UPDATE consumption_requests SET status = $1 WHERE id = $2", input.Status, input.RequestID)
	if err != nil {
		tx.Rollback()
		http.Error(w, "Gagal update status request", http.StatusInternalServerError)
		return
	}

	// 4. Jika status diubah ke "READY", simpan detail pembelian (tanpa invoice dulu)
	if input.Status == "READY" {
		fmt.Printf("DEBUG: Inserting purchase details for request %d\n", input.RequestID)
		// Simpan ke purchase_details (Tabel 2) tanpa invoice_doc_id dulu
		var purchaseID int
		queryPurchase := `
	        INSERT INTO purchase_details (request_id, vendor_id, purchase_date, grand_total)
	        VALUES ($1, $2, $3, $4)
	        ON CONFLICT (request_id) DO UPDATE 
	        SET vendor_id = EXCLUDED.vendor_id, 
	            purchase_date = EXCLUDED.purchase_date, 
	            grand_total = EXCLUDED.grand_total
	        RETURNING id`

		err = tx.QueryRow(queryPurchase,
			input.RequestID,
			input.VendorID,
			input.PurchaseDate,
			input.GrandTotal,
		).Scan(&purchaseID)

		if err != nil {
			fmt.Printf("DEBUG: Error inserting purchase details: %v\n", err)
			tx.Rollback()
			http.Error(w, "Gagal menyimpan detail belanja", http.StatusInternalServerError)
			return
		}
		fmt.Printf("DEBUG: Purchase details inserted with ID %d\n", purchaseID)

		// 5. Simpan ke purchase_items (Tabel 3)
		// Hapus rincian lama jika ada (untuk sinkronisasi saat edit)
		tx.Exec("DELETE FROM purchase_items WHERE purchase_id = $1", purchaseID)

		for _, item := range input.Items {
			if item.MenuName == "" {
				continue
			}
			_, err = tx.Exec(`
	            INSERT INTO purchase_items (purchase_id, menu_name, qty, unit_price)
	            VALUES ($1, $2, $3, $4)`,
				purchaseID, item.MenuName, item.Qty, item.UnitPrice)

			if err != nil {
				fmt.Printf("DEBUG: Error inserting item %s: %v\n", item.MenuName, err)
				tx.Rollback()
				http.Error(w, "Gagal menyimpan rincian item: "+item.MenuName, http.StatusInternalServerError)
				return
			}
		}
	}

	// 7. Finalisasi Transaksi
	if err := tx.Commit(); err != nil {
		http.Error(w, "Gagal commit data ke database", http.StatusInternalServerError)
		return
	}

	// Kirim email notifikasi ke requestor
	var userEmail, requestCode string
	err = db.QueryRow(`
		SELECT u.email, cr.request_code
		FROM consumption_requests cr
		JOIN users u ON cr.requestor_id = u.id
		WHERE cr.id = $1`, input.RequestID).Scan(&userEmail, &requestCode)
	if err == nil {
		sendStatusUpdateEmail(userEmail, requestCode, input.Status)
	}

	w.WriteHeader(http.StatusOK)
	message := "Status berhasil diubah"
	if input.Status == "READY" {
		message = "Realisasi berhasil disimpan"
	}
	json.NewEncoder(w).Encode(map[string]string{"status": "success", "message": message})
}

func handleGetPurchaseDetails(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Content-Type", "application/json")

	if r.Method != "GET" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Extract request_id from URL
	path := strings.TrimPrefix(r.URL.Path, "/api/purchase-details/")
	requestID, err := strconv.Atoi(path)
	if err != nil {
		http.Error(w, "Invalid request ID", http.StatusBadRequest)
		return
	}

	// Query purchase_details
	var pd PurchaseDetail
	err = db.QueryRow(`
		SELECT id, request_id, vendor_id, purchase_date, grand_total
		FROM purchase_details WHERE request_id = $1`, requestID).Scan(
		&pd.ID, &pd.RequestID, &pd.VendorID, &pd.PurchaseDate, &pd.GrandTotal)
	if err != nil {
		if err == sql.ErrNoRows {
			http.Error(w, "Purchase details not found", http.StatusNotFound)
		} else {
			http.Error(w, err.Error(), http.StatusInternalServerError)
		}
		return
	}

	// Query purchase_items
	rows, err := db.Query(`
		SELECT id, purchase_id, menu_name, qty, unit_price
		FROM purchase_items WHERE purchase_id = $1`, pd.ID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var items []PurchaseItem
	for rows.Next() {
		var item PurchaseItem
		err := rows.Scan(&item.ID, &item.PurchaseID, &item.MenuName, &item.Qty, &item.UnitPrice)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		items = append(items, item)
	}

	// Query request_documents
	docsRows, err := db.Query(`
		SELECT id, category, file_path
		FROM request_documents WHERE request_id = $1`, requestID)
	var docs []map[string]interface{}
	if err == nil {
		defer docsRows.Close()
		for docsRows.Next() {
			var docID int
			var category, filePath string
			if err := docsRows.Scan(&docID, &category, &filePath); err == nil {
				// Ambil nama file dari path menggunakan filepath.Base
				fileName := filepath.Base(filePath)
				docs = append(docs, map[string]interface{}{
					"id":        docID,
					"category":  category,
					"file_path": filePath,
					"file_name": fileName,
				})
			}
		}
	}

	var otherFees sql.NullFloat64
	db.QueryRow("SELECT other_fees FROM consumption_requests WHERE id = $1", requestID).Scan(&otherFees)

	// Combine data
	response := map[string]interface{}{
		"purchase_detail": pd,
		"items":           items,
		"documents":       docs,
		"other_fees":      otherFees.Float64,
	}

	json.NewEncoder(w).Encode(response)
}

func handleUploadSettlementDocuments(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Content-Type", "application/json")

	if r.Method != "POST" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Parse multipart form
	err := r.ParseMultipartForm(32 << 20) // 32MB max
	if err != nil {
		fmt.Printf("DEBUG: Failed to parse form: %v\n", err)
		http.Error(w, "Failed to parse form", http.StatusBadRequest)
		return
	}

	requestIDStr := r.FormValue("request_id")
	//isReportStr := r.FormValue("is_report")
	//isReport := isReportStr == "true"
	fmt.Printf("DEBUG: request_id: %s\n", requestIDStr)
	requestID, err := strconv.Atoi(requestIDStr)
	if err != nil {
		fmt.Printf("DEBUG: Invalid request ID: %v\n", err)
		http.Error(w, "Invalid request ID", http.StatusBadRequest)
		return
	}

	// Check if request exists
	var exists int
	err = db.QueryRow("SELECT 1 FROM consumption_requests WHERE id = $1", requestID).Scan(&exists)
	if err != nil {
		if err == sql.ErrNoRows {
			fmt.Printf("DEBUG: Request ID %d not found\n", requestID)
			http.Error(w, "Request not found", http.StatusNotFound)
			return
		}
		fmt.Printf("DEBUG: Error checking request: %v\n", err)
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	// Tangkap and simpan Other Fees
	otherFeesStr := r.FormValue("other_fees")
	var otherFees float64
	if otherFeesStr != "" {
		otherFees, _ = strconv.ParseFloat(otherFeesStr, 64)
	}
	_, err = db.Exec("UPDATE consumption_requests SET other_fees = $1 WHERE id = $2", otherFees, requestID)
	if err != nil {
		fmt.Printf("DEBUG: Failed to update other_fees: %v\n", err)
	}

	// Get files
	files := r.MultipartForm.File
	fmt.Printf("DEBUG: Files received: %v\n", files)
	var uploadedFiles []string

	for fieldName, fileHeaders := range files {
		for _, fileHeader := range fileHeaders {
			file, err := fileHeader.Open()
			if err != nil {
				fmt.Printf("DEBUG: Failed to open file %s: %v\n", fileHeader.Filename, err)
				http.Error(w, "Failed to open file", http.StatusInternalServerError)
				return
			}
			defer file.Close()

			// Create unique filename
			ext := filepath.Ext(fileHeader.Filename)
			filename := fmt.Sprintf("%d_%s_%d%s", requestID, fieldName, time.Now().Unix(), ext)

			// Use absolute path for uploads
			absPath, err := filepath.Abs("uploads")
			if err != nil {
				fmt.Printf("DEBUG: Failed to get abs path: %v\n", err)
				http.Error(w, "Failed to get absolute path", http.StatusInternalServerError)
				return
			}

			filePath := filepath.Join(absPath, filename)

			// Ensure uploads directory exists
			err = os.MkdirAll(absPath, os.ModePerm)
			if err != nil {
				fmt.Printf("DEBUG: Failed to create uploads dir %s: %v\n", absPath, err)
				http.Error(w, "Failed to create directory", http.StatusInternalServerError)
				return
			}

			// Save file
			dst, err := os.Create(filePath)
			if err != nil {
				fmt.Printf("DEBUG: Failed to create file %s: %v\n", filePath, err)
				http.Error(w, "Failed to save file", http.StatusInternalServerError)
				return
			}
			defer dst.Close()

			_, err = io.Copy(dst, file)
			if err != nil {
				fmt.Printf("DEBUG: Failed to copy file: %v\n", err)
				http.Error(w, "Failed to copy file", http.StatusInternalServerError)
				return
			}

			uploadedFiles = append(uploadedFiles, filePath)

			// Insert into request_documents
			_, err = db.Exec(`
				INSERT INTO request_documents (request_id, category, file_path)
				VALUES ($1, $2, $3)`, requestID, strings.ToUpper(fieldName), filePath)
			if err != nil {
				fmt.Printf("DEBUG: Failed to insert document: %v\n", err)
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
		}
	}

	// Check if required documents are uploaded
	rowsDocs, err := db.Query(`
		SELECT DISTINCT category 
		FROM request_documents 
		WHERE request_id = $1`, requestID)

	if err != nil {
		fmt.Printf("DEBUG: Failed to check documents: %v\n", err)
		// Don't error, just don't update status
	} else {
		defer rowsDocs.Close()
		uploadedCats := make(map[string]bool)
		for rowsDocs.Next() {
			var cat string
			if err := rowsDocs.Scan(&cat); err == nil {
				uploadedCats[cat] = true
			}
		}

		// Cek secara spesifik bahwa ke-5 tipe dokumen wajib ini sudah ter-upload minimal 1
		if uploadedCats["INVOICE"] && uploadedCats["KWITANSI"] && uploadedCats["BUKTI_BAYAR"] && uploadedCats["ABSENSI"] && uploadedCats["FOTO_KEGIATAN"] {
			var currentStatus string
			err = db.QueryRow("SELECT status FROM consumption_requests WHERE id = $1", requestID).Scan(&currentStatus)

			if err == nil && currentStatus != "SETTLED" {
				// Update status ke SETTLED
				_, err = db.Exec(`UPDATE consumption_requests SET status = 'SETTLED' WHERE id = $1`, requestID)
				if err != nil {
					fmt.Printf("DEBUG: Failed to update status: %v\n", err)
					http.Error(w, err.Error(), http.StatusInternalServerError)
					return
				}

				// --- UPDATE BUDGET (Penyelesaian Realisasi) ---
				var deptID int
				var estimatedCost float64
				var eventDate time.Time
				var otherFeesDB sql.NullFloat64
				err = db.QueryRow(`SELECT department_id, total_estimated_cost, event_date, other_fees FROM consumption_requests WHERE id = $1`, requestID).Scan(&deptID, &estimatedCost, &eventDate, &otherFeesDB)
				if err == nil {
					var grandTotal float64
					var purchaseDetailID int
					err = db.QueryRow(`SELECT id, grand_total FROM purchase_details WHERE request_id = $1`, requestID).Scan(&purchaseDetailID, &grandTotal)
					if err == nil {
						difference := estimatedCost - grandTotal - otherFeesDB.Float64
						year := eventDate.Year()

						var budgetID int
						err = db.QueryRow(`UPDATE budgets SET current_balance = current_balance + $1 WHERE department_id = $2 AND fiscal_year = $3 RETURNING id`, difference, deptID, year).Scan(&budgetID)

						if err == nil {
							// Mencatat riwayat (log) perubahan anggaran ke tabel budget_logs
							db.Exec(`INSERT INTO budget_logs (budget_id, request_id, purchase_detail_id, amount, description) VALUES ($1, $2, $3, $4, 'Pengembalian selisih estimasi dengan realisasi')`, budgetID, requestID, purchaseDetailID, difference)
						}
					}
				}
			}
		}
	}

	fmt.Printf("DEBUG: Upload successful for request %d\n", requestID)
	json.NewEncoder(w).Encode(map[string]string{
		"status":  "success",
		"message": "Documents uploaded successfully",
	})
}

func handleGetDocumentCategories(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Content-Type", "application/json")

	if r.Method != "GET" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// For now, return hardcoded categories
	categories := []string{"INVOICE", "KWITANSI", "BUKTI_BAYAR", "FOTO_KEGIATAN", "ABSENSI"}

	json.NewEncoder(w).Encode(categories)
}

func handleSettlementReport(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Content-Type", "application/json")

	if r.Method != "GET" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var umk struct {
		ID              int     `json:"id"`
		Description     string  `json:"description"`
		RequestDate     string  `json:"request_date"`
		AmountRequested float64 `json:"amount_requested"`
		PenerimaName    string  `json:"penerima_name"`
	}

	var reqDate time.Time

	err := db.QueryRow(`
		SELECT ca.id, ca.description, ca.request_date, ca.amount_requested, COALESCE(u.full_name, '') 
		FROM cash_advances ca 
		LEFT JOIN users u ON ca.penerima_id = u.id 
		WHERE ca.status = 'open' ORDER BY ca.id DESC LIMIT 1`).Scan(
		&umk.ID, &umk.Description, &reqDate, &umk.AmountRequested, &umk.PenerimaName,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			json.NewEncoder(w).Encode(map[string]interface{}{
				"has_open_umk": false,
			})
			return
		}
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	umk.RequestDate = reqDate.Format("2006-01-02")

	query := `
		SELECT pd.id, cr.id, cr.request_code, cr.event_name, cr.event_date, v.name, pd.purchase_date, pd.grand_total, COALESCE(cr.other_fees, 0)
		FROM purchase_details pd
		JOIN consumption_requests cr ON pd.request_id = cr.id
		LEFT JOIN vendors v ON pd.vendor_id = v.id
		WHERE pd.purchase_date >= $1
		ORDER BY pd.purchase_date ASC
	`
	rows, err := db.Query(query, umk.RequestDate)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var purchases []map[string]interface{}
	totalSpending := 0.0

	for rows.Next() {
		var pdID, reqID int
		var reqCode, eventName string
		var eventDate time.Time
		var vendorName sql.NullString
		var purchaseDate time.Time
		var grandTotal float64
		var otherFees float64

		if err := rows.Scan(&pdID, &reqID, &reqCode, &eventName, &eventDate, &vendorName, &purchaseDate, &grandTotal, &otherFees); err == nil {
			actualTotal := grandTotal + otherFees
			purchases = append(purchases, map[string]interface{}{
				"id":            pdID,
				"request_id":    reqID,
				"request_code":  reqCode,
				"event_name":    eventName,
				"event_date":    eventDate.Format("2006-01-02"),
				"vendor_name":   vendorName.String,
				"purchase_date": purchaseDate.Format("2006-01-02"),
				"grand_total":   actualTotal,
			})
			totalSpending += actualTotal
		} else {
			log.Println("Error scanning purchase detail:", err)
		}
	}

	remainingBalance := umk.AmountRequested - totalSpending

	response := map[string]interface{}{
		"has_open_umk":      true,
		"umk":               umk,
		"total_spending":    totalSpending,
		"remaining_balance": remainingBalance,
		"purchases":         purchases,
	}

	json.NewEncoder(w).Encode(response)
}

func handleSettlementReportPreview(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Content-Type", "application/json")

	if r.Method != "GET" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var umk struct {
		ID              int     `json:"id"`
		Description     string  `json:"description"`
		RequestDate     string  `json:"request_date"`
		AmountRequested float64 `json:"amount_requested"`
		PenerimaName    string  `json:"penerima_name"`
	}
	var reqDate time.Time
	err := db.QueryRow(`
		SELECT ca.id, ca.description, ca.request_date, ca.amount_requested, COALESCE(u.full_name, '') 
		FROM cash_advances ca 
		LEFT JOIN users u ON ca.penerima_id = u.id 
		WHERE ca.status = 'open' ORDER BY ca.id DESC LIMIT 1`).Scan(
		&umk.ID, &umk.Description, &reqDate, &umk.AmountRequested, &umk.PenerimaName,
	)

	if err != nil {
		if err == sql.ErrNoRows {
			json.NewEncoder(w).Encode(map[string]interface{}{"error": "Tidak ada UMK yang open"})
			return
		}
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	umk.RequestDate = reqDate.Format("2006-01-02")

	// Get min and max date for period
	var minDate, maxDate sql.NullTime
	err = db.QueryRow(`
		SELECT MIN(pd.purchase_date), MAX(pd.purchase_date)
		FROM consumption_requests cr
		JOIN purchase_details pd ON cr.id = pd.request_id
		WHERE cr.status = 'SETTLED' AND cr.cash_advance_id IS NULL
	`).Scan(&minDate, &maxDate)

	var periodStart, periodEnd string
	if minDate.Valid && maxDate.Valid {
		periodStart = minDate.Time.Format("2006-01-02")
		periodEnd = maxDate.Time.Format("2006-01-02")
	}

	// Summary
	summaryQuery := `
		SELECT COALESCE(d.name, 'N/A'), SUM(pd.grand_total + COALESCE(cr.other_fees, 0))
		FROM consumption_requests cr
		JOIN purchase_details pd ON cr.id = pd.request_id
		LEFT JOIN departments d ON cr.department_id = d.id
		WHERE cr.status = 'SETTLED' AND cr.cash_advance_id IS NULL
		GROUP BY d.name
		ORDER BY d.name ASC
	`
	rows, err := db.Query(summaryQuery)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rows.Close()

	var summaryTable []map[string]interface{}
	for rows.Next() {
		var institution string
		var totalAmount float64
		if err := rows.Scan(&institution, &totalAmount); err == nil {
			summaryTable = append(summaryTable, map[string]interface{}{
				"institution":  institution,
				"total_amount": totalAmount,
			})
		}
	}

	// Detail (Table 2)
	detailQuery := `
		SELECT 
			COALESCE(d.name, 'N/A'),
			cr.event_date,
			(SELECT string_agg(consumption_type, ', ') FROM request_items WHERE request_id = cr.id),
			cr.event_name,
			cr.total_pax,
			pd.grand_total,
			COALESCE(cr.other_fees, 0),
			COALESCE(v.name, 'N/A')
		FROM consumption_requests cr
		JOIN purchase_details pd ON cr.id = pd.request_id
		LEFT JOIN departments d ON cr.department_id = d.id
		LEFT JOIN vendors v ON pd.vendor_id = v.id
		WHERE cr.status = 'SETTLED' AND cr.cash_advance_id IS NULL
		ORDER BY d.name ASC, cr.event_date ASC
	`
	rowsDetail, err := db.Query(detailQuery)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	defer rowsDetail.Close()

	var detailTable []map[string]interface{}
	for rowsDetail.Next() {
		var institution, eventName, vendorName string
		var eventDate time.Time
		var consTypes sql.NullString
		var pax int
		var grandTotal, otherFees float64

		if err := rowsDetail.Scan(&institution, &eventDate, &consTypes, &eventName, &pax, &grandTotal, &otherFees, &vendorName); err == nil {
			var hargaSatuan float64
			if pax > 0 {
				hargaSatuan = grandTotal / float64(pax)
			} else {
				hargaSatuan = grandTotal
			}

			detailTable = append(detailTable, map[string]interface{}{
				"institution":      institution,
				"event_date":       eventDate.Format("2006-01-02"),
				"day_name":         eventDate.Weekday().String(),
				"consumption_type": consTypes.String,
				"event_name":       eventName,
				"qty":              pax,
				"harga_satuan":     hargaSatuan,
				"other_fees":       otherFees,
				"total":            grandTotal + otherFees,
				"vendor_name":      vendorName,
			})
		}
	}

	response := map[string]interface{}{
		"open_umk":      umk,
		"period_start":  periodStart,
		"period_end":    periodEnd,
		"summary_table": summaryTable,
		"detail_table":  detailTable,
	}

	json.NewEncoder(w).Encode(response)
}

func handleLinkCashAdvance(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == "OPTIONS" {
		return
	}

	if r.Method != "POST" {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var input struct {
		CashAdvanceID int `json:"cash_advance_id"`
	}
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}

	_, err := db.Exec("UPDATE consumption_requests SET cash_advance_id = $1 WHERE status = 'SETTLED' AND cash_advance_id IS NULL", input.CashAdvanceID)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}

	json.NewEncoder(w).Encode(map[string]string{"status": "success"})
}

func createTablesIfNotExist(db *sql.DB) {
	_, errAddCol := db.Exec(`ALTER TABLE consumption_requests ADD COLUMN IF NOT EXISTS cash_advance_id INT`)
	if errAddCol != nil {
		log.Printf("Error adding cash_advance_id column: %v", errAddCol)
	}

	_, errAddColFees := db.Exec(`ALTER TABLE consumption_requests ADD COLUMN IF NOT EXISTS other_fees DECIMAL(10,2) DEFAULT 0`)
	if errAddColFees != nil {
		log.Printf("Error adding other_fees column: %v", errAddColFees)
	}

	// Create request_documents table if not exists
	_, err := db.Exec(`
		CREATE TABLE IF NOT EXISTS request_documents (
			id SERIAL PRIMARY KEY,
			request_id INT REFERENCES consumption_requests(id),
			category doc_category,
			file_path VARCHAR(255),
			uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
		)
	`)
	if err != nil {
		log.Printf("Error creating request_documents table: %v", err)
	} else {
		fmt.Println("✅ request_documents table ready")
	}
}

// Middleware agar Frontend (Port 3000) bisa akses Backend (Port 8080)
func enableCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == "OPTIONS" {
			return
		}
		next.ServeHTTP(w, r)
	})
}
