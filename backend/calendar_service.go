package main

import (
	"context"
	"fmt"
	//"log"
	"time"

	"google.golang.org/api/calendar/v3"
	"google.golang.org/api/option"
)

// Fungsi untuk membuat event di Google Calendar yang juga akan muncul di Teams via invite
func CreateCalendarEvent(emails []string, summary string, description string, startTime time.Time) error {
	ctx := context.Background()
	
	// Ganti dengan path ke file json kredensial Anda
	srv, err := calendar.NewService(ctx, option.WithCredentialsFile("credentials.json"))
	if err != nil {
		return fmt.Errorf("Gagal membuat service calendar: %v", err)
	}

	endTime := startTime.Add(1 * time.Hour)

	var attendees []*calendar.EventAttendee
	for _, email := range emails {
		attendees = append(attendees, &calendar.EventAttendee{Email: email})
	}

	event := &calendar.Event{
		Summary:     summary,
		Description: description,
		Start: &calendar.EventDateTime{
			DateTime: startTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		End: &calendar.EventDateTime{
			DateTime: endTime.Format(time.RFC3339),
			TimeZone: "Asia/Jakarta",
		},
		Attendees: attendees,
		// Meminta Google untuk mengirimkan undangan email (ini akan dideteksi oleh MS Teams/Outlook)
		ConferenceData: &calendar.ConferenceData{
			CreateRequest: &calendar.CreateConferenceRequest{
				RequestId: "sample123",
				ConferenceSolutionKey: &calendar.ConferenceSolutionKey{Type: "hangoutsMeet"},
			},
		},
	}

	calendarId := "primary"
	_, err = srv.Events.Insert(calendarId, event).SendUpdates("all").ConferenceDataVersion(1).Do()
	if err != nil {
		return fmt.Errorf("Gagal insert event: %v", err)
	}

	fmt.Printf("✅ Undangan Kalender terkirim untuk: %s\n", summary)
	return nil
}