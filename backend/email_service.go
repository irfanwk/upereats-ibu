package main

import (
	"fmt"
	"net/smtp"
)

func SendNotificationEmail(req ConsumptionRequest, requestCode string, user UserResponse) error {
	// Konfigurasi Gmail
	from := "susantymeredita@gmail.com" 
	password := "bqym hgbw bqne cgmx" // GANTI DENGAN 16 DIGIT APP PASSWORD ANDA
	smtpHost := "smtp.gmail.com"
	smtpPort := "587"
	auth := smtp.PlainAuth("", from, password, smtpHost)

	toRequestor := []string{user.Email}
	subjectReq := fmt.Sprintf("Subject: [UPEReats] Konfirmasi Pengajuan - %s\n", requestCode)
	mime := "MIME-version: 1.0;\nContent-Type: text/html; charset=\"UTF-8\";\n\n"
	
	bodyRequestor := fmt.Sprintf(`
		<html>
		<body>
			<h3>Halo %s,</h3>
			<p>Terima kasih. Pengajuan konsumsi Anda untuk acara <strong>%s</strong> telah kami terima.</p>
			<p><strong>Kode Request:</strong> %s</p>
			<p>Status saat ini: <span style="color: orange;">PENDING</span>. Kami akan segera memprosesnya.</p>
		</body>
		</html>
	`, user.FullName, req.EventName, requestCode)

	err := smtp.SendMail(smtpHost+":"+smtpPort, auth, from, toRequestor, []byte(subjectReq+mime+bodyRequestor))
	if err != nil {
		return err
	}

	// --- 2. EMAIL UNTUK STAFF ASSET (Instruksi Kerja) ---
	toAsset := []string{"std33220311@gmail.com"}
	subjectAsset := fmt.Sprintf("Subject: [ACTION REQUIRED] Pesanan Konsumsi Baru - %s\n", requestCode)
	
	bodyAsset := fmt.Sprintf(`
		<html>
		<body>
			<h2 style="color: #d32f2f;">Pemberitahuan Pesanan Baru</h2>
			<p>Ada tugas baru untuk Staff Asset:</p>
			<ul>
				<li><strong>Acara:</strong> %s</li>
				<li><strong>Jumlah:</strong> %d Pax</li>
				<li><strong>Tanggal:</strong> %s</li>
				<li><strong>Pemohon:</strong> %s</li>
				<li><strong>Departemen:</strong> %s</li>
			</ul>
			<p>Segera lakukan pemesanan ke vendor dan update status di sistem UPEReats.</p>
		</body>
		</html>
	`, req.EventName, req.TotalPax, req.EventDate, user.FullName, user.DepartmentName)

	msg := []byte(subjectAsset + mime + bodyAsset)
	return smtp.SendMail(smtpHost+":"+smtpPort, auth, from, toAsset, msg)
}

func sendStatusUpdateEmail(toEmail, requestCode, newStatus string) error {
	// Konfigurasi Gmail
	from := "susantymeredita@gmail.com"
	password := "bqym hgbw bqne cgmx" // GANTI DENGAN 16 DIGIT APP PASSWORD ANDA
	smtpHost := "smtp.gmail.com"
	smtpPort := "587"
	auth := smtp.PlainAuth("", from, password, smtpHost)

	to := []string{toEmail}
	subject := fmt.Sprintf("Subject: [UPEReats] Update Status Request - %s\n", requestCode)
	mime := "MIME-version: 1.0;\nContent-Type: text/html; charset=\"UTF-8\";\n\n"

	body := fmt.Sprintf(`
		<html>
		<body>
			<h3>Update Status Request</h3>
			<p>Status request Anda telah diubah.</p>
			<p><strong>Kode Request:</strong> %s</p>
			<p><strong>Status Baru:</strong> <span style="color: blue;">%s</span></p>
			<p>Silakan cek sistem UPEReats untuk detail lebih lanjut.</p>
		</body>
		</html>
	`, requestCode, newStatus)

	msg := []byte(subject + mime + body)
	return smtp.SendMail(smtpHost+":"+smtpPort, auth, from, to, msg)
}