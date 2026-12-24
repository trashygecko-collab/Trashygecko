package main

import (
	"archive/zip"
	"bufio"
	"bytes"
	"context"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func testRomOrdner(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	// GB-ROM mit Nintendo-Logo und CGB-Flag 0.
	gb := make([]byte, 0x200)
	copy(gb[0x104:], []byte{0xce, 0xed, 0x66, 0x66})
	gb[0x143] = 0x00
	if err := os.WriteFile(filepath.Join(dir, "klein.gb"), gb, 0o644); err != nil {
		t.Fatal(err)
	}
	// ZIP mit einem GBA-ROM in einem Unterordner.
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w, err := zw.Create("unter/spiel.gba")
	if err != nil {
		t.Fatal(err)
	}
	gba := make([]byte, 0x200)
	gba[0xb2] = 0x96
	if _, err := w.Write(gba); err != nil {
		t.Fatal(err)
	}
	zw.Close()
	if err := os.WriteFile(filepath.Join(dir, "pack.zip"), buf.Bytes(), 0o644); err != nil {
		t.Fatal(err)
	}
	return dir
}

func TestDingbatBibliothekUndRom(t *testing.T) {
	dir := testRomOrdner(t)
	t.Setenv("TG_DINGBAT_ROMS", dir)

	spiele, uebersprungen := dingbatBibliothek()
	if len(spiele) != 2 {
		t.Fatalf("erwartet 2 Spiele, bekommen %d (%+v)", len(spiele), spiele)
	}
	if len(uebersprungen) != 0 {
		t.Fatalf("unerwartet übersprungen: %+v", uebersprungen)
	}
	var gba, gb *DingbatSpiel
	for i := range spiele {
		switch spiele[i].System {
		case "GBA":
			gba = &spiele[i]
		case "GB":
			gb = &spiele[i]
		}
	}
	if gba == nil || gb == nil {
		t.Fatalf("Systeme nicht erkannt: %+v", spiele)
	}
	if gba.Archiv != "pack.zip" || gba.Datei != "spiel.gba" {
		t.Fatalf("ZIP-Eintrag falsch: %+v", gba)
	}
	if gba.Groesse != 0x200 || gb.Groesse != 0x200 {
		t.Fatalf("Größen falsch: %d / %d", gba.Groesse, gb.Groesse)
	}

	// Beide ROMs über die Kennung holen und byte-gleich vergleichen.
	for _, s := range spiele {
		b, ok := dingbatRomBytes(s.ID)
		if !ok {
			t.Fatalf("ROM %s nicht lesbar", s.Datei)
		}
		original, err := os.ReadFile(filepath.Join(dir, map[bool]string{true: "pack.zip", false: "klein.gb"}[s.Archiv != ""]))
		if err != nil {
			t.Fatal(err)
		}
		if s.Archiv != "" {
			// Aus dem ZIP: der Eintrag ist 0x200 Bytes lang.
			if len(b) != 0x200 || b[0xb2] != 0x96 {
				t.Fatalf("ZIP-ROM falsch: %d Bytes", len(b))
			}
		} else if !bytes.Equal(b, original) {
			t.Fatal("loses ROM nicht byte-gleich")
		}
	}

	// Pfad-Ausbruch muss scheitern.
	if _, ok := dingbatRomBytes(base64.RawURLEncoding.EncodeToString([]byte(`["../klein.gb",""]`))); ok {
		t.Fatal("Pfad-Ausbruch wurde erlaubt")
	}
}

func TestDingbatMimeFuerWasm(t *testing.T) {
	dir := t.TempDir()
	if err := os.MkdirAll(filepath.Join(dir, "spiele", "retro", "dingbat", "app"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "spiele", "retro", "dingbat", "app", "em.wasm"), []byte("x"), 0o644); err != nil {
		t.Fatal(err)
	}
	alt := home
	home = dir
	defer func() { home = alt }()

	srv := httptest.NewServer(routes())
	defer srv.Close()
	res, err := http.Get(srv.URL + "/spiele/retro/dingbat/app/em.wasm")
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	if got := res.Header.Get("Content-Type"); got != "application/wasm" {
		t.Fatalf("Content-Type = %q", got)
	}
}

// ------------------------------------------------------------- WebSocket-Test

type testWS struct {
	conn net.Conn
	r    *bufio.Reader
}

func testWSVerbinden(t *testing.T, srvURL, pfad string) *testWS {
	t.Helper()
	u := strings.TrimPrefix(srvURL, "http://")
	conn, err := net.Dial("tcp", u)
	if err != nil {
		t.Fatal(err)
	}
	key := base64.StdEncoding.EncodeToString([]byte("0123456789abcdef"))
	fmt.Fprintf(conn, "GET %s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n", pfad, u, key)
	r := bufio.NewReader(conn)
	status, err := r.ReadString('\n')
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(status, "101") {
		body, _ := io.ReadAll(r)
		t.Fatalf("Upgrade fehlgeschlagen: %s %s", strings.TrimSpace(status), strings.TrimSpace(string(body)))
	}
	for {
		line, err := r.ReadString('\n')
		if err != nil {
			t.Fatal(err)
		}
		if line == "\r\n" {
			break
		}
	}
	return &testWS{conn: conn, r: r}
}

func (c *testWS) schreiben(t *testing.T, text string) {
	t.Helper()
	nutz := []byte(text)
	kopf := []byte{0x81, 0x80 | byte(len(nutz))}
	if len(nutz) >= 126 {
		t.Fatal("Testnachricht zu groß")
	}
	maske := []byte{1, 2, 3, 4}
	kopf = append(kopf, maske...)
	verdeckt := make([]byte, len(nutz))
	for i := range nutz {
		verdeckt[i] = nutz[i] ^ maske[i%4]
	}
	if _, err := c.conn.Write(append(kopf, verdeckt...)); err != nil {
		t.Fatal(err)
	}
}

func (c *testWS) lesen(t *testing.T) map[string]any {
	t.Helper()
	c.conn.SetReadDeadline(time.Now().Add(3 * time.Second))
	kopf := make([]byte, 2)
	if _, err := io.ReadFull(c.r, kopf); err != nil {
		t.Fatalf("Rahmen nicht gelesen: %v", err)
	}
	n := uint64(kopf[1] & 0x7f)
	if n == 126 {
		b := make([]byte, 2)
		io.ReadFull(c.r, b)
		n = uint64(binary.BigEndian.Uint16(b))
	}
	daten := make([]byte, n)
	if _, err := io.ReadFull(c.r, daten); err != nil {
		t.Fatal(err)
	}
	if kopf[0]&0x0f == 0x8 {
		return map[string]any{"t": "close"}
	}
	var m map[string]any
	if err := json.Unmarshal(daten, &m); err != nil {
		t.Fatalf("kein JSON: %q", daten)
	}
	return m
}

// mitRaum setzt Kennung und Raum so, wie es withIdentity im Betrieb tut.
func mitRaum(req *http.Request, id, raum string) *http.Request {
	ctx := context.WithValue(req.Context(), kontextKennung, id)
	ctx = context.WithValue(ctx, kontextRaum, raum)
	return req.WithContext(ctx)
}

func TestDingbatZugangNurImRaum(t *testing.T) {
	t.Setenv("TG_DINGBAT_ROMS", t.TempDir())
	testRaumAnlegen(t)

	// Ohne Raum und Kennung: 401.
	w := httptest.NewRecorder()
	dingbatRomsHandler(w, httptest.NewRequest(http.MethodGet, "/api/dingbat/roms", nil))
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("ohne Angaben: %d statt 401", w.Code)
	}

	// Bekannter Raum, aber kein Platz darin: 403.
	w = httptest.NewRecorder()
	dingbatRomsHandler(w, mitRaum(httptest.NewRequest(http.MethodGet, "/api/dingbat/roms", nil), "clara", "TG-TEST"))
	if w.Code != http.StatusForbidden {
		t.Fatalf("Nicht-Mitglied: %d statt 403", w.Code)
	}

	// Spieler im Raum: 200.
	w = httptest.NewRecorder()
	dingbatRomsHandler(w, mitRaum(httptest.NewRequest(http.MethodGet, "/api/dingbat/roms", nil), "anna", "TG-TEST"))
	if w.Code != http.StatusOK {
		t.Fatalf("Mitglied: %d statt 200", w.Code)
	}

	// ROM-Abruf ohne Raum: 401.
	w = httptest.NewRecorder()
	dingbatRomHandler(w, httptest.NewRequest(http.MethodGet, "/api/dingbat/rom/abc", nil))
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("ROM ohne Angaben: %d statt 401", w.Code)
	}
}

func testRaumAnlegen(t *testing.T) {
	t.Helper()
	mu.Lock()
	defer mu.Unlock()
	rooms["TG-TEST"] = &Room{
		Code:    "TG-TEST",
		Name:    "Testraum",
		Players: map[string]Player{"anna": {Name: "Anna", Token: "token-a"}, "bert": {Name: "Bert", Token: "token-b"}},
		Mutes:   map[string]time.Time{},
	}
}

func TestDingbatSignalPaartUndVermittelt(t *testing.T) {
	dingbatMu.Lock()
	dingbatPaare = map[string]*dingbatPaar{}
	dingbatMu.Unlock()
	testRaumAnlegen(t)

	srv := httptest.NewServer(routes())
	defer srv.Close()
	pfad := "/api/dingbat/signal?room=TG-TEST&spiel=abc"

	a := testWSVerbinden(t, srv.URL, pfad+"&id=anna&token=token-a")
	defer a.conn.Close()
	if m := a.lesen(t); m["t"] != "waiting" {
		t.Fatalf("anna: %v", m)
	}

	b := testWSVerbinden(t, srv.URL, pfad+"&id=bert&token=token-b")
	defer b.conn.Close()
	ma, mb := a.lesen(t), b.lesen(t)
	if ma["t"] != "paired" || ma["role"] != "host" {
		t.Fatalf("anna nicht host: %v", ma)
	}
	if mb["t"] != "paired" || mb["role"] != "guest" {
		t.Fatalf("bert nicht guest: %v", mb)
	}

	// SDP wandert in beide Richtungen.
	a.schreiben(t, `{"t":"sdp","d":{"type":"offer"}}`)
	if m := b.lesen(t); m["t"] != "sdp" {
		t.Fatalf("bert bekam kein sdp: %v", m)
	}
	b.schreiben(t, `{"t":"ice","c":{"candidate":"x"}}`)
	if m := a.lesen(t); m["t"] != "ice" {
		t.Fatalf("anna bekam kein ice: %v", m)
	}

	// Andere Nachrichten werden nicht weitergegeben; sdp danach kommt an.
	a.schreiben(t, `{"t":"spielzug","x":1}`)
	a.schreiben(t, `{"t":"sdp","d":{"type":"x"}}`)
	if m := b.lesen(t); m["t"] != "sdp" || m["t"] == "spielzug" {
		t.Fatalf("falsche Nachricht: %v", m)
	}

	// Geht anna, hört bert davon.
	a.conn.Close()
	if m := b.lesen(t); m["t"] != "peer-closed" {
		t.Fatalf("bert ohne peer-closed: %v", m)
	}
}

func TestDingbatSignalNurFuerRaummitglieder(t *testing.T) {
	testRaumAnlegen(t)
	srv := httptest.NewServer(routes())
	defer srv.Close()

	// Falsches Token: withIdentity weist ab.
	conn, err := net.Dial("tcp", strings.TrimPrefix(srv.URL, "http://"))
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	fmt.Fprintf(conn, "GET /api/dingbat/signal?room=TG-TEST&id=anna&token=falsch HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n",
		base64.StdEncoding.EncodeToString([]byte("0123456789abcdef")))
	r := bufio.NewReader(conn)
	status, err := r.ReadString('\n')
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(status, "403") {
		t.Fatalf("fremdes Token bekam %q", strings.TrimSpace(status))
	}

	// Richtiges Token, aber kein Platz im Raum.
	res, err := http.Get(srv.URL + "/api/dingbat/signal?room=TG-TEST&id=clara&token=x")
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != http.StatusForbidden {
		t.Fatalf("Nicht-Mitglied bekam %d", res.StatusCode)
	}
}

func TestDingbatTitelAusBibliothek(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("TG_DINGBAT_ROMS", dir)
	var rom bytes.Buffer
	rom.Write([]byte{0x00, 0xC0})
	rom.Write(bytes.Repeat([]byte{0xAB}, 200))
	var pack bytes.Buffer
	zw := zip.NewWriter(&pack)
	w, _ := zw.Create("irgendein-gba-name.gba")
	w.Write(rom.Bytes())
	zw.Close()
	if err := os.WriteFile(filepath.Join(dir, "1.zip"), pack.Bytes(), 0o644); err != nil {
		t.Fatal(err)
	}
	bib := `{"1.zip":{"titel":"Testspiel"}}`
	if err := os.WriteFile(filepath.Join(dir, "bibliothek.json"), []byte(bib), 0o644); err != nil {
		t.Fatal(err)
	}

	spiele, _ := dingbatBibliothek()
	if len(spiele) != 1 {
		t.Fatalf("%d Spiele statt 1", len(spiele))
	}
	if spiele[0].Titel != "Testspiel" {
		t.Fatalf("Titel %q statt Testspiel", spiele[0].Titel)
	}

	// Die Liste nach aussen nennt nur Kennung, Titel, System, Groesse.
	testRaumAnlegen(t)
	rec := httptest.NewRecorder()
	dingbatRomsHandler(rec, mitRaum(httptest.NewRequest(http.MethodGet, "/api/dingbat/roms", nil), "anna", "TG-TEST"))
	var roh struct {
		Games []map[string]any `json:"games"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &roh); err != nil {
		t.Fatal(err)
	}
	if len(roh.Games) != 1 {
		t.Fatalf("%d Eintraege", len(roh.Games))
	}
	for _, verboten := range []string{"file", "archive", "folder"} {
		if _, da := roh.Games[0][verboten]; da {
			t.Fatalf("Feld %q steht noch in der Liste", verboten)
		}
	}
	if roh.Games[0]["titel"] != "Testspiel" {
		t.Fatalf("JSON-Titel %v", roh.Games[0]["titel"])
	}
}

// Die Titelzuordnung muss auch ausserhalb des ROM-Ordners gefunden werden:
// neben dem Ordner und ueber TG_DINGBAT_BIBLIOTHEK.
func TestDingbatBibliothekAusserhalbRomOrdner(t *testing.T) {
	basis := t.TempDir()
	roms := filepath.Join(basis, "roms")
	if err := os.MkdirAll(roms, 0o755); err != nil {
		t.Fatal(err)
	}
	var rom bytes.Buffer
	rom.Write([]byte{0x00, 0xC0})
	rom.Write(bytes.Repeat([]byte{0xAB}, 200))
	if err := os.WriteFile(filepath.Join(roms, "1.gb"), rom.Bytes(), 0o644); err != nil {
		t.Fatal(err)
	}
	t.Setenv("TG_DINGBAT_ROMS", roms)
	t.Setenv("TG_DINGBAT_BIBLIOTHEK", "")

	// Fall 1: bibliothek.json liegt neben dem ROM-Ordner.
	bib := `{"1.gb":{"titel":"Neben dem ROM-Ordner"}}`
	if err := os.WriteFile(filepath.Join(basis, "bibliothek.json"), []byte(bib), 0o644); err != nil {
		t.Fatal(err)
	}
	spiele, _ := dingbatBibliothek()
	if len(spiele) != 1 || spiele[0].Titel != "Neben dem ROM-Ordner" {
		t.Fatalf("Fall neben dem Ordner: %+v", spiele)
	}

	// Fall 2: TG_DINGBAT_BIBLIOTHEK zeigt auf eine eigene Datei und gewinnt.
	extra := filepath.Join(t.TempDir(), "titel.json")
	bib = `{"1.gb":{"titel":"Aus TG_DINGBAT_BIBLIOTHEK"}}`
	if err := os.WriteFile(extra, []byte(bib), 0o644); err != nil {
		t.Fatal(err)
	}
	t.Setenv("TG_DINGBAT_BIBLIOTHEK", extra)
	spiele, _ = dingbatBibliothek()
	if len(spiele) != 1 || spiele[0].Titel != "Aus TG_DINGBAT_BIBLIOTHEK" {
		t.Fatalf("Fall Umgebungsvariable: %+v", spiele)
	}

	// Fall 3: Datei im ROM-Ordner hat Vorrang vor der Kopie daneben.
	t.Setenv("TG_DINGBAT_BIBLIOTHEK", "")
	bib = `{"1.gb":{"titel":"Im ROM-Ordner"}}`
	if err := os.WriteFile(filepath.Join(roms, "bibliothek.json"), []byte(bib), 0o644); err != nil {
		t.Fatal(err)
	}
	spiele, _ = dingbatBibliothek()
	if len(spiele) != 1 || spiele[0].Titel != "Im ROM-Ordner" {
		t.Fatalf("Fall im Ordner: %+v", spiele)
	}
}
