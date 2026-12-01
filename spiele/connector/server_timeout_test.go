package main

import (
	"io"
	"net"
	"net/http"
	"sync"
	"testing"
	"time"
)

// Die Fristen müssen gesetzt sein. ReadHeaderTimeout ist die wichtigste
// Grenze gegen langsame Header; WriteTimeout liegt über der 10-Sekunden-Grenze
// der Oberfläche, damit legitime Aktionen nicht abgeschnitten werden.
func TestHTTPServerFristenGesetzt(t *testing.T) {
	srv := neuerHTTPServer(":0", routes())
	if srv.ReadHeaderTimeout <= 0 || srv.ReadTimeout <= 0 ||
		srv.WriteTimeout <= 0 || srv.IdleTimeout <= 0 {
		t.Fatalf("unvollständige Fristen: %+v", srv)
	}
	if srv.WriteTimeout <= 10*time.Second {
		t.Fatalf("WriteTimeout %v liegt nicht über der Client-Grenze von 10 s", srv.WriteTimeout)
	}
	if srv.IdleTimeout <= srv.ReadTimeout {
		t.Fatalf("IdleTimeout %v ist nicht größer als ReadTimeout %v", srv.IdleTimeout, srv.ReadTimeout)
	}
}

func starteTestServer(t *testing.T, handler http.Handler, fristen serverFristen) (string, *http.Server) {
	t.Helper()
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("Listener: %v", err)
	}
	srv := neuerHTTPServerMit(listener.Addr().String(), handler, fristen)
	fertig := make(chan struct{})
	go func() {
		defer close(fertig)
		_ = srv.Serve(listener)
	}()
	t.Cleanup(func() {
		_ = srv.Close()
		<-fertig
	})
	return listener.Addr().String(), srv
}

// Ein abgebrochener, unvollständiger Request darf den Server nicht blockieren;
// parallele normale Anfragen müssen weiterhin beantwortet werden.
func TestHTTPServerNormaleAbgebrocheneUndParalleleAnfragen(t *testing.T) {
	adresse, _ := starteTestServer(t, routes(), standardFristen)

	conn, err := net.DialTimeout("tcp", adresse, time.Second)
	if err != nil {
		t.Fatalf("Verbindung: %v", err)
	}
	if _, err := conn.Write([]byte("POST /api/status HTTP/1.1\r\nHost: test\r\n")); err != nil {
		t.Fatalf("unvollständiger Request: %v", err)
	}
	if err := conn.Close(); err != nil {
		t.Fatalf("Abbruch schließen: %v", err)
	}

	client := &http.Client{Timeout: 2 * time.Second}
	res, err := client.Get("http://" + adresse + "/api/status")
	if err != nil {
		t.Fatalf("normale Anfrage nach Abbruch: %v", err)
	}
	_ = res.Body.Close()
	if res.StatusCode != http.StatusOK {
		t.Fatalf("normale Anfrage nach Abbruch: %d", res.StatusCode)
	}

	const parallel = 8
	var wg sync.WaitGroup
	fehler := make(chan error, parallel)
	for i := 0; i < parallel; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			res, err := client.Get("http://" + adresse + "/api/status")
			if err != nil {
				fehler <- err
				return
			}
			_, leseErr := io.Copy(io.Discard, res.Body)
			schliessErr := res.Body.Close()
			if res.StatusCode != http.StatusOK {
				fehler <- &statusFehler{code: res.StatusCode}
				return
			}
			if leseErr != nil {
				fehler <- leseErr
				return
			}
			if schliessErr != nil {
				fehler <- schliessErr
			}
		}()
	}
	wg.Wait()
	close(fehler)
	for err := range fehler {
		t.Errorf("parallele Anfrage: %v", err)
	}
}

type statusFehler struct{ code int }

func (f *statusFehler) Error() string { return "unerwarteter Status " + http.StatusText(f.code) }

// Ohne vollständigen Header muss der Server die Verbindung nach der kurzen
// Testfrist selbst schließen, statt unbegrenzt auf Daten zu warten.
func TestHTTPServerSchliesstLangsamenHeader(t *testing.T) {
	fristen := serverFristen{
		ReadHeaderTimeout: 100 * time.Millisecond,
		ReadTimeout:       200 * time.Millisecond,
		WriteTimeout:      200 * time.Millisecond,
		IdleTimeout:       time.Second,
	}
	adresse, _ := starteTestServer(t, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	}), fristen)

	conn, err := net.DialTimeout("tcp", adresse, time.Second)
	if err != nil {
		t.Fatalf("Verbindung: %v", err)
	}
	defer func() { _ = conn.Close() }()
	if _, err := conn.Write([]byte("GET /api/status HTTP/1.1\r\nHost: test\r\n")); err != nil {
		t.Fatalf("langsamer Header: %v", err)
	}
	if err := conn.SetReadDeadline(time.Now().Add(2 * time.Second)); err != nil {
		t.Fatalf("Lesefrist: %v", err)
	}
	start := time.Now()
	_, _ = conn.Read(make([]byte, 1))
	if dauer := time.Since(start); dauer > time.Second {
		t.Fatalf("langsamer Header wurde erst nach %v geschlossen", dauer)
	}
}
