package main

// Kleiner WebSocket-Server für den Echtzeit-Transport.
//
// Bewusst ohne Fremdpaket: Der Connector soll sich weiterhin allein aus dem
// Go-Standardpaket bauen lassen (kein go get, kein neuer Eintrag in go.sum).
// Gelesen werden nur maskierte Text-/Steuerrahmen vom Browser, geschrieben
// werden unmaskierte Textrahmen – mehr braucht der Echtzeitkanal nicht.
//
// Der Transport ist spielunabhängig: Er kennt nur Verbindungen, Räume und
// Textnachrichten. Was darin steckt (Eingaben, Zustände), entscheidet das
// jeweilige Spielmodul.

import (
	"bufio"
	"crypto/sha1"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

const wsKennung = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

const (
	wsText   = 0x1
	wsBinär  = 0x2
	wsClose  = 0x8
	wsPing   = 0x9
	wsPong   = 0xA
	wsMaxLen = 1 << 20
)

type wsVerbindung struct {
	net.Conn
	leser *bufio.Reader
	mu    sync.Mutex
	// Geteilte Nachrichten: Der Browser zerlegt große Texte (etwa einen
	// C64-Schnappschuss) in mehrere Fragmente. Sie werden hier wieder
	// zusammengesetzt, bevor die Nutzdaten an den Aufrufer gehen.
	fragOp    byte
	fragDaten []byte
}

// wsAufwerten beantwortet den Upgrade-Wunsch und übernimmt die Verbindung.
func wsAufwerten(w http.ResponseWriter, r *http.Request) (*wsVerbindung, error) {
	if !strings.EqualFold(strings.TrimSpace(r.Header.Get("Upgrade")), "websocket") {
		return nil, errors.New("kein WebSocket-Wunsch")
	}
	schluessel := strings.TrimSpace(r.Header.Get("Sec-WebSocket-Key"))
	if schluessel == "" {
		return nil, errors.New("Sec-WebSocket-Key fehlt")
	}
	hj, ok := w.(http.Hijacker)
	if !ok {
		return nil, errors.New("Verbindung lässt sich nicht übernehmen")
	}
	conn, puffer, err := hj.Hijack()
	if err != nil {
		return nil, err
	}
	summe := sha1.Sum([]byte(schluessel + wsKennung))
	antwort := "HTTP/1.1 101 Switching Protocols\r\n" +
		"Upgrade: websocket\r\n" +
		"Connection: Upgrade\r\n" +
		"Sec-WebSocket-Accept: " + base64.StdEncoding.EncodeToString(summe[:]) + "\r\n\r\n"
	if _, err := puffer.WriteString(antwort); err != nil {
		conn.Close()
		return nil, err
	}
	if err := puffer.Flush(); err != nil {
		conn.Close()
		return nil, err
	}
	return &wsVerbindung{Conn: conn, leser: puffer.Reader}, nil
}

// lesen liefert Opcode und Nutzdaten der nächsten vollständigen Nachricht.
// Geteilte Nachrichten (FIN = 0) werden bis zum letzten Fragment gesammelt.
func (c *wsVerbindung) lesen() (byte, []byte, error) {
	for {
		kopf := make([]byte, 2)
		if _, err := io.ReadFull(c.leser, kopf); err != nil {
			return 0, nil, err
		}
		fin := kopf[0]&0x80 != 0
		op := kopf[0] & 0x0f
		maskiert := kopf[1]&0x80 != 0
		laenge := uint64(kopf[1] & 0x7f)
		switch laenge {
		case 126:
			b := make([]byte, 2)
			if _, err := io.ReadFull(c.leser, b); err != nil {
				return 0, nil, err
			}
			laenge = uint64(binary.BigEndian.Uint16(b))
		case 127:
			b := make([]byte, 8)
			if _, err := io.ReadFull(c.leser, b); err != nil {
				return 0, nil, err
			}
			laenge = binary.BigEndian.Uint64(b)
		}
		if laenge > wsMaxLen {
			return 0, nil, errors.New("Rahmen zu groß")
		}
		var maske [4]byte
		if maskiert {
			if _, err := io.ReadFull(c.leser, maske[:]); err != nil {
				return 0, nil, err
			}
		}
		daten := make([]byte, laenge)
		if laenge > 0 {
			if _, err := io.ReadFull(c.leser, daten); err != nil {
				return 0, nil, err
			}
		}
		if maskiert {
			for i := range daten {
				daten[i] ^= maske[i%4]
			}
		}
		// Steuerrahmen dürfen zwischen Fragmenten stehen. Sie werden sofort
		// geliefert, ohne den angefangenen Text zu verwerfen.
		if op&0x08 != 0 {
			return op, daten, nil
		}
		if op == 0 {
			// Fortsetzung einer geteilten Nachricht.
			if c.fragOp == 0 {
				return 0, nil, errors.New("Fortsetzung ohne Anfang")
			}
			if len(c.fragDaten)+len(daten) > wsMaxLen {
				c.fragOp = 0
				c.fragDaten = nil
				return 0, nil, errors.New("Nachricht zu groß")
			}
			c.fragDaten = append(c.fragDaten, daten...)
			if !fin {
				continue
			}
			ergebnis := c.fragDaten
			ergebnisOp := c.fragOp
			c.fragOp = 0
			c.fragDaten = nil
			return ergebnisOp, ergebnis, nil
		}
		if !fin {
			c.fragOp = op
			c.fragDaten = append(c.fragDaten[:0], daten...)
			continue
		}
		return op, daten, nil
	}
}

// schreiben schickt einen unmaskierten Rahmen (Server → Browser).
func (c *wsVerbindung) schreiben(op byte, daten []byte) error {
	c.mu.Lock()
	defer c.mu.Unlock()
	kopf := []byte{0x80 | op, 0}
	n := len(daten)
	switch {
	case n < 126:
		kopf[1] = byte(n)
	case n < 65536:
		kopf[1] = 126
		kopf = append(kopf, byte(n>>8), byte(n))
	default:
		kopf[1] = 127
		var b [8]byte
		binary.BigEndian.PutUint64(b[:], uint64(n))
		kopf = append(kopf, b[:]...)
	}
	c.SetWriteDeadline(time.Now().Add(3 * time.Second))
	_, err := c.Write(append(kopf, daten...))
	return err
}

func (c *wsVerbindung) text(s string) error { return c.schreiben(wsText, []byte(s)) }

func (c *wsVerbindung) schliessen() {
	_ = c.schreiben(wsClose, []byte{0x03, 0xE8})
	_ = c.Close()
}
