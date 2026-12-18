# Docker-Abbild der Online-Fassung des Connectors.
#
# Gebaut wird aus dem Repo-Wurzelverzeichnis, weil dort die Webseite und der
# Ordner "spiele" liegen (die Online-Fassung liefert beides aus):
#
#   docker build -f spiele/connector-online/Dockerfile -t trashygecko-connector .
#   docker run -p 8080:8080 trashygecko-connector
#
# Auf Render übernimmt das render.yaml im Repo-Wurzelverzeichnis.

# 1) Programm bauen – nur der Go-Ordner, damit die Webseite den Build nicht
#    aufhält.
FROM golang:1.27 AS bauen
WORKDIR /bau
COPY spiele/connector-online/go.mod spiele/connector-online/go.sum ./
RUN go mod download
COPY spiele/connector-online/ ./
# Ohne cgo: das Ergebnis ist eine einzelne Datei, die auch in Alpine läuft.
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w -X main.bauZeit=$(date -u +%Y-%m-%dT%H:%M:%SZ)" -o /aus/connector .

# 2) Webseite einsammeln. Die beiden Programmordner bleiben draußen: dort
#    liegen Quelltext und die (großen) exen, die niemand herunterladen soll.
FROM alpine:3.20 AS webseite
WORKDIR /web
COPY . .
# Der eigene Smiley-Bestand liegt im Betrieb unter spiele/connector/smilies
# (der Server liest ihn relativ zur Webseite, SITE_DIR).  Der Ordner
# spiele/connector selbst bleibt draussen - nur die Grafiken kommen mit.
RUN if [ -d spiele/connector/smilies ]; then cp -a spiele/connector/smilies /tmp/smilies; fi
RUN rm -rf .git spiele/connector spiele/connector-online
# ROMs kommen mit, aber NICHT in den ausgelieferten Web-Ordner: Sie wandern
# nach /roms und im Betrieb nach /app/roms. Dort sind sie nur ueber die
# gepruefte API (/api/dingbat/rom/<id>, nur fuer Mitglieder des Raums) zu
# erreichen, nicht als statische Datei. So funktionieren die Spiele auch ohne
# eigenen Datentraeger (Render Free hat keine Disk).
RUN mkdir -p /roms && if [ -d spiele/dingbat/roms ]; then cp -a spiele/dingbat/roms/. /roms/ && rm -rf spiele/dingbat/roms; fi
# C64: lokale Spieleabbilder/ROMs (nicht im Repo, per .gitignore) duerfen nicht
# ins Abbild. Die geprueften Open-ROMs unter spiele/c64/roms/open-roms bleiben.
RUN if [ -d spiele/c64/roms ]; then for f in spiele/c64/roms/*; do [ "$f" = "spiele/c64/roms/open-roms" ] || rm -rf "$f"; done; fi
RUN if [ -d /tmp/smilies ]; then mkdir -p spiele/connector && mv /tmp/smilies spiele/connector/smilies; fi
# spiele/downloads (fertige ZIPs) liegt ausserhalb des Projekts (arbeit/temp)
# und ist per .gitignore ausgeschlossen; im Abbild gibt es den Ordner nicht.

# 3) Laufzeit
FROM alpine:3.20
WORKDIR /app
RUN adduser -D -u 10001 spieler
# Die Oberfläche sucht connector.html neben der Programmdatei …
COPY --from=bauen /aus/connector /app/connector
COPY --from=bauen /bau/connector.html /app/connector.html
# … und die Webseite im Ordner SITE_DIR.
COPY --from=webseite /web /app/webseite
# ROMs getrennt von der Webseite, damit kein direkter Download moeglich ist.
COPY --from=webseite /roms /app/roms
# Bauzeit des Abbilds: Der Go-Bauschritt kann aus dem Docker-Zwischenspeicher
# kommen, wenn sich nur die Webseite geändert hat. Diese Datei entsteht erst
# nach allen COPY-Schichten und wird deshalb bei jeder neuen Webseite oder
# Programmdatei neu geschrieben; /api/status liest sie.
RUN date -u +%Y-%m-%dT%H:%M:%SZ > /app/gebaut
ENV TG_BAUZEIT_DATEI=/app/gebaut
ENV SITE_DIR=/app/webseite
ENV TG_DINGBAT_ROMS=/app/roms
ENV PORT=8080
EXPOSE 8080
USER spieler
CMD ["/app/connector"]
