package main

import (
	"net"
	"os"
	"path/filepath"
	"strconv"
	"testing"
)

func TestPortFreiErkenntBelegung(t *testing.T) {
	listener, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("Listener: %v", err)
	}
	defer func() { _ = listener.Close() }()
	port := strconv.Itoa(listener.Addr().(*net.TCPAddr).Port)
	if portFrei("127.0.0.1:" + port) {
		t.Fatalf("belegter Port %s gilt als frei", port)
	}
}

func TestFreePortLiefertPortImBereich(t *testing.T) {
	port := freePort()
	n, err := strconv.Atoi(port)
	if err != nil || n < 8765 || n > 8785 {
		t.Fatalf("freePort liefert %q, erwartet 8765–8785", port)
	}
}

func TestFindHomepageFindetWurzel(t *testing.T) {
	wurzel := t.TempDir()
	connector := filepath.Join(wurzel, "spiele", "connector")
	if err := os.MkdirAll(connector, 0o755); err != nil {
		t.Fatalf("Testbaum: %v", err)
	}
	if got := findHomepage(connector); got != wurzel {
		t.Fatalf("findHomepage: %q statt %q", got, wurzel)
	}
}
