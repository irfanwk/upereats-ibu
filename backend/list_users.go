package main

import (
	"database/sql"
	"fmt"
	"log"

	_ "github.com/lib/pq"
)

func listUsers() {
	connStr := "host=localhost port=5432 user=postgres password=admin dbname=sim_konsumsi_db sslmode=disable"
	db, err := sql.Open("postgres", connStr)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	rows, err := db.Query("SELECT email, password, role FROM users")
	if err != nil {
		log.Fatal(err)
	}
	defer rows.Close()

	for rows.Next() {
		var email, password, role string
		if err := rows.Scan(&email, &password, &role); err != nil {
			log.Fatal(err)
		}
		fmt.Printf("Email: %s | Pass: %s | Role: %s\n", email, password, role)
	}
}
