package main

import (
	"context"
	"database/sql"
	"fmt"
	"log"

	//	"os"
	"time"

	"github.com/lib/pq"
	"google.golang.org/api/calendar/v3"
	"google.golang.org/api/option"
	//	"golang.org/x/oauth2/google"
)

// StartReminderWorker menjalankan pengecekan database setiap 15 menit
func StartReminderWorker(db *sql.DB) {
	ticker := time.NewTicker(15 * time.Minute)
	go func() {
		for range ticker.C {
			fmt.Println("⏰ Menjalankan Worker Reminder:", time.Now().Format("15:04:05"))
			checkAndSendRequests(db)
			//checkAndSendSettlements(db)
			checkAndAutoUpdateSettlementStatus(db)
		}
	}()
}

/*
// CreateCalendarInvite mengirimkan undangan kalender yang kompatibel dengan Google & Outlook/Teams
func CreateCalendarInvite(emails []string, summary string, description string, eventTime time.Time) error {
	ctx := context.Background()

	// Menggunakan Service Account untuk akses API
	// Pastikan file credentials.json ada di direktori yang sama
	srv, err := calendar.NewService(ctx, option.WithCredentialsFile("credentials.json"))
	if err != nil {
		return fmt.Errorf("gagal membuat calendar service: %v", err)
	}

	endTime := eventTime.Add(1 * time.Hour) // Durasi default 1 jam

	var attendees []*calendar.EventAttendee
	for _, email := range emails {
		attendees = append(attendees, &calendar.EventAttendee{Email: email})
	}

	event := &calendar.Event{
		Summary:     summary,
		Description: description,
		Start: &calendar.EventDateTime{
			DateTime: eventTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		End: &calendar.EventDateTime{
			DateTime: endTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		Attendees: attendees,
		// Menambahkan permintaan konferensi jika perlu
		ConferenceData: &calendar.ConferenceData{
			CreateRequest: &calendar.CreateConferenceRequest{
				RequestId: fmt.Sprintf("req-%d", time.Now().Unix()),
			},
		},
	}

	calendarId := "primary" // Atau gunakan email spesifik admin jika perlu
	// SendUpdates("all") memastikan notifikasi email terkirim sehingga muncul di Teams/Outlook
	_, err = srv.Events.Insert(calendarId, event).
		SendUpdates("all").
		ConferenceDataVersion(1).
		Do()

	return err
}
*/

/*
func CreateCalendarInvite(targetEmail string, summary string, description string, eventTime time.Time) error {
	ctx := context.Background()

	// 1. Inisialisasi Service (Pastikan file credentials.json adalah Service Account)
	srv, err := calendar.NewService(ctx, option.WithCredentialsFile("credentials.json"))
	if err != nil {
		return fmt.Errorf("gagal membuat calendar service: %v", err)
	}

	endTime := eventTime.Add(1 * time.Hour)

	event := &calendar.Event{
		Summary:     summary,
		Description: description,
		Start: &calendar.EventDateTime{
			DateTime: eventTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		End: &calendar.EventDateTime{
			DateTime: endTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		// BAGIAN ATTENDEES DIHAPUS agar tidak terkena error 403 (Domain-Wide Delegation)
	}

	// 2. KIRIM LANGSUNG ke Kalender User terkait
	// calendarId diisi dengan email target (Requestor atau Staff Asset)
	_, err = srv.Events.Insert(targetEmail, event).Do()
	if err != nil {
		return fmt.Errorf("gagal insert event ke kalender %s: %v", targetEmail, err)
	} else {
        fmt.Println("✅ Insert event berhasil dibuat ke kalender %s", targetEmail)
    }

	return nil
}
*/

// reminder_worker.go

func CreateCalendarInvite(emails []string, summary string, description string, eventTime time.Time) error {
	ctx := context.Background()

	// Inisialisasi Service dengan credentials.json
	srv, err := calendar.NewService(ctx, option.WithCredentialsFile("credentials.json"))
	//data, err := os.ReadFile("credentials.json")
	if err != nil {
		return fmt.Errorf("gagal membuat calendar service: %v", err)
	}

	// Menyiapkan daftar undangan (Staff Asset & Requestor)
	var attendees []*calendar.EventAttendee
	for _, email := range emails {
		if email != "" {
			attendees = append(attendees, &calendar.EventAttendee{Email: email})
		}
	}

	endTime := eventTime.Add(1 * time.Hour)

	event := &calendar.Event{
		Summary:     summary,
		Description: description,
		Start: &calendar.EventDateTime{
			DateTime: eventTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		End: &calendar.EventDateTime{
			DateTime: endTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		Attendees: attendees,
	}

	calendarId := "primary"
	// Gunakan SendUpdates("all") agar Google mengirim email undangan otomatis
	_, err = srv.Events.Insert(calendarId, event).SendUpdates("all").Do()
	if err != nil {
		return fmt.Errorf("gagal membuat event di kalender: %v", err)
	}

	return nil
}

func checkAndSendRequests(db *sql.DB) {
	// Logika H-n: Pengingat Beli (Sebelum Tanggal Pengiriman)
	query := `
		SELECT cr.id, cr.event_name, s.target_emails, cr.event_date
		FROM consumption_requests cr
		JOIN reminder_settings s ON s.reminder_type = 'request'
		WHERE cr.status = 'pending'
		AND (cr.event_date - (s.threshold_days || ' days')::interval - (s.threshold_hours || ' hours')::interval - (s.threshold_minutes || ' minutes')::interval) <= NOW()
		AND cr.reminder_sent = false`

	rows, err := db.Query(query)
	if err != nil {
		log.Println("❌ Error query request reminder:", err)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var id int
		var desc string
		//var eventName, requestCode, assetEmail string
		var emails []string
		var eventDate time.Time
		/*
					if err := rows.Scan(&id, &eventName, &requestCode, &assetEmail, &eventDate); err == nil {
			        	// Hanya masukkan assetEmail ke dalam slice pengiriman
			        	targetEmails := []string{"std33220311@gmail.com"}

			        	summary := fmt.Sprintf("[REMINDER ASSET] %s - %s", requestCode, eventName)
			        	desc := "Tugas penyediaan konsumsi H-1. Mohon segera diproses."

			        	err := CreateCalendarInvite(targetEmails, summary, desc, eventDate)
			        	if err == nil {
			            	// Tandai agar tidak dikirim berulang
			            	db.Exec("UPDATE consumption_requests SET reminder_sent = true WHERE id = $1", id)
			        	}
			    	}	*/

		if err := rows.Scan(&id, &desc, pq.Array(&emails), &eventDate); err == nil {
			summary := "[UPEReats] Reminder: " + desc
			detail := "Tugas penyediaan konsumsi H-1. Mohon segera diproses"
			year, month, day := eventDate.Date()
			hMinus1Date := time.Date(year, month, day-1, 9, 0, 0, 0, time.Local)
			fmt.Println("DEBUG: Event Asli: %s | Reminder H-1 dikirim ke: %s", eventDate.Format("2006-01-02"), hMinus1Date.Format("2006-01-02"))
			//for _, email := range emails {
			err := CreateCalendarInvite(emails, summary, detail, hMinus1Date)
			if err != nil {
				log.Println("❌ Gagal kirim kalender request ke %s: %v", emails, err)
			} else {
				db.Exec("UPDATE consumption_requests SET reminder_sent = true WHERE id = $1", id)
				fmt.Println("📅 Kalender berhasil ditambahkan untuk: %s", emails)
			}
			//}
		}

	}
}

/*
func checkAndSendSettlements(db *sql.DB) {
	// Logika H+n: Pengingat LPJ (Setelah Tanggal Request/Kegiatan)
	query := `
		SELECT ca.id, ca.description, s.target_emails, ca.request_date
		FROM cash_advances ca
		JOIN reminder_settings s ON s.reminder_type = 'settlement'
		WHERE ca.status = 'open'
		AND (ca.request_date + (s.threshold_days || ' days')::interval + (s.threshold_hours || ' hours')::interval + (s.threshold_minutes || ' minutes')::interval) <= NOW()
		AND ca.reminder_sent = false`

	rows, err := db.Query(query)
	if err != nil {
		log.Println("❌ Error query settlement reminder:", err)
		return
	}
	defer rows.Close()

	for rows.Next() {
		var id int
		var desc string
		var emails []string
		var reqDate time.Time

		if err := rows.Scan(&id, &desc, pq.Array(&emails), &reqDate); err == nil {
			// Karena ini Settlement (LPJ), kita buat event untuk besok pagi jam 9 sebagai 'tugas'
			taskTime := time.Now().Add(1 * time.Hour)

			summary := "[UPEReats] SETTLEMENT/LPJ: " + desc
			detail := "Instruksi: Segera laporkan realisasi penggunaan dana (LPJ) untuk kegiatan ini."

			//for _, email := range emails {
				err := CreateCalendarInvite(emails, summary, detail, taskTime)
				if err != nil {
					log.Println("❌ Gagal kirim kalender settlement:", err)
				} else {
					db.Exec("UPDATE cash_advances SET reminder_sent = true WHERE id = $1", id)
					fmt.Printf("📅 Kalender Settlement terkirim: %s ke %v\n", desc, emails)
				}
			//}
		}
	}
}
*/

func checkAndAutoUpdateSettlementStatus(db *sql.DB) {
	// Logika: Jika hari ini > tanggal event, ubah status jadi WAITING_FOR_SETTLEMENT
	// Dilakukan hanya untuk request yang statusnya sudah 'READY'
	query := `
        UPDATE consumption_requests 
        SET status = 'WAITING_FOR_SETTLEMENT' 
        WHERE status = 'READY' 
        AND event_date < CURRENT_DATE` // H+1 berarti event_date sudah lewat

	result, err := db.Exec(query)
	if err != nil {
		log.Println("❌ Error auto-update settlement status:", err)
		return
	}

	rowsAffected, _ := result.RowsAffected()
	if rowsAffected > 0 {
		log.Printf("✅ Otomatis mengubah %d request ke status WAITING_FOR_SETTLEMENT", rowsAffected)
	}
}
