package main

// Von daten.js/bahnen.js erzeugt: zehn Originalfelder für die Online-Simulation.

type aciaGegnerDef struct {
	X, Y, DX, DY float64
	Bild, Farbe   int
	Anim          []int
}

type aciaLevelDef struct {
	ID         string
	Name       string
	Zeit       int
	IDs        string
	StartX     float64
	StartY     float64
	StartDX    int
	StartDY    int
	StartFarbe int
	Gegner     []aciaGegnerDef
}

var aciaLevels = []aciaLevelDef{
	{ID: "L1", Name: "Rauten", Zeit: 65, IDs: "BgAAAAAAAAAAAAAAAAAHAAEBAQEjIyMjIwEBAQEAAAEMDQ0AAAAAAA4ODQEAAAENDQAAAAAAAAAODgEAAAENACAAAAAAACAADgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEOACAAAAAAACAADAEAAAENDAAAAAAAAAAMDAEAAAEMDQ4AAAAAAAwMDgEAAAEBAQEiIiIiIgEBAQEAEAAAAAAAAAAAAAAAAAAI",
		StartX: 4.5, StartY: 11.5, StartDX: 1, StartDY: 0, StartFarbe: 14,
		Gegner: []aciaGegnerDef{
			{X: 112, Y: 5, DX: 0, DY: 1, Bild: 39, Farbe: 10, Anim: []int{39, 38, 40}},
			{X: 54, Y: 95, DX: 1, DY: 0, Bild: 36, Farbe: 5, Anim: []int{36, 35, 37}},
			{X: 41, Y: -1, DX: 1, DY: 0, Bild: 33, Farbe: 4, Anim: []int{34, 33}},
		}},
	{ID: "L2", Name: "Vier Tore", Zeit: 100, IDs: "DAwMACAAADMAACAADQ0NDAwAACAAADMAACAAAA0NDBAIACAAADMAACAACBANDAwAACAAADMAACAAAA0NDAwMACAAETMtACAADQ0NMzU1NTU1NQA1NTU1NTUzMzw8PDw8PAA8PDw8PDwzAAcAAAAAEjMsAAAAAAYAAAAANQAAADMAAAA1AAAAICAgICAgIDMgICAgICAgAAAAAAAAADMAAAAAAAAADg4ODg4ODjMODg4ODg4O",
		StartX: 3.5, StartY: 7.5, StartDX: 1, StartDY: 0, StartFarbe: 13,
		Gegner: []aciaGegnerDef{
		}},
	{ID: "L3", Name: "Ringe", Zeit: 100, IDs: "BwcHLi4uLi4uLi4uBwcHBwcuAAAAAAAAAAAALgcHBwcwDAwAAAAAAAwMOwcHBwcwAAwMABAADAwAOwcHBwcwAAAgAAAAIAAAOwcHBwcwAAAAAAAAAAAAOwcHBzEAAAAADg4OAAAAADYHBzANAAAABg4GAAAADTsHBzANDQAAAAAAAAANDTsHBzIADQ0NDQ0NDQ0NADkHBwcyAA0NDQ0NDQ0AOQcHBwcHMjw8PDw8PDw5BwcH",
		StartX: 0.5, StartY: 5.5, StartDX: 0, StartDY: -1, StartFarbe: 10,
		Gegner: []aciaGegnerDef{
			{X: 192, Y: 56, DX: 0, DY: 1, Bild: 34, Farbe: 4, Anim: []int{34, 33}},
			{X: 71, Y: 175, DX: -1, DY: 0, Bild: 34, Farbe: 4, Anim: []int{34, 33}},
		}},
	{ID: "L4", Name: "Schachbrett", Zeit: 100, IDs: "AAAAAAAAABAAAAAAAAAAAAwADQAOAAkACgALAAwAAAA1AAAAAAAAAAAANQAAAA0ADgAJNQo1CwAMAA0AADAAAAAAAAAAAAAAADsAAA4ACQAKAAsADAANAA4AAAAAADUAAAAAADUAAAAAAAkACgALAAwADQAOAAkAADAAAAAwAAAAOwAAADsAAAo1CwAMAA0ADgAJNQoAAAAAAAAAAAAAAAAAAAAANTU1NTYABgcIADE1NTU1",
		StartX: 14.5, StartY: 6.5, StartDX: 0, StartDY: 1, StartFarbe: 14,
		Gegner: []aciaGegnerDef{
			{X: 58, Y: 63, DX: 1, DY: 0, Bild: 36, Farbe: 3, Anim: []int{36, 35, 37}},
			{X: 96, Y: 69, DX: 0, DY: 1, Bild: 39, Farbe: 10, Anim: []int{39, 38, 40}},
			{X: 160, Y: 137, DX: 0, DY: -1, Bild: 34, Farbe: 2, Anim: []int{34, 33}},
			{X: 23, Y: -1, DX: -1, DY: 0, Bild: 34, Farbe: 4, Anim: []int{34, 33}},
		}},
	{ID: "L5", Name: "Kreuze", Zeit: 100, IDs: "EQAAAAAAAAgAAAAAAAAtAAAAAAAAAAAAAAAAAAAAAAAAAAAAARgBAAAAAAAAAAAAAA0NAQABDg4AAAAAAAAAAA0VAQABFg4AAAAAAAEBAQEBASABAQEBAQEABgEMEBAQHAAbEBAQDgEHAAEBAQEBARoBAQEBAQEAAAAAAAkTARABFwwAAAAAAAAAAAoLAQ0BDAwAAAAAAAAAAAAAAQEBAAAAAAAAEgAAAAAAAAAAAAAAAAAs",
		StartX: 14.5, StartY: 10.5, StartDX: 0, StartDY: -1, StartFarbe: 14,
		Gegner: []aciaGegnerDef{
			{X: 71, Y: -1, DX: -1, DY: 0, Bild: 33, Farbe: 4, Anim: []int{34, 33}},
			{X: 71, Y: 175, DX: -1, DY: 0, Bild: 33, Farbe: 4, Anim: []int{34, 33}},
		}},
	{ID: "L6", Name: "Treppe", Zeit: 60, IDs: "AAAAAAAODg4AAA4ODgAAAAAAAAAAAA4ODg4ODg4AAAAAAAAODg4OAAAAAA4AAAAAAA4OAAwMAAAAAAAAAAAAAA4AAAAMDAAAAAAAAAAAAAAAAAAMDAAAAAAAAAAAAAAAAAwMAAAAAAAAAAAAAAAAAAwMAAAAAAAAAAAAAAAADAwAAAAAAAAAAAAAAAAMDBAAAAAAAAAABgYPDwwMDw8PDw8PDwgIDw8PDw8PDw8PDw8PDw8P",
		StartX: 0.5, StartY: 2.5, StartDX: 0, StartDY: -1, StartFarbe: 14,
		Gegner: []aciaGegnerDef{
			{X: 8, Y: -1, DX: -1, DY: 0, Bild: 33, Farbe: 4, Anim: []int{34, 33}},
			{X: 224, Y: 22, DX: 0, DY: 1, Bild: 33, Farbe: 4, Anim: []int{34, 33}},
			{X: 176, Y: 53, DX: 0, DY: 1, Bild: 39, Farbe: 10, Anim: []int{39, 38, 40}},
			{X: 74, Y: 95, DX: -1, DY: 0, Bild: 36, Farbe: 5, Anim: []int{36, 35, 37}},
			{X: 16, Y: 40, DX: 0, DY: 1, Bild: 39, Farbe: 12, Anim: []int{39, 38, 40}},
			{X: 215, Y: 143, DX: -1, DY: 0, Bild: 36, Farbe: 3, Anim: []int{36, 35, 37}},
		}},
	{ID: "L7", Name: "Spirale", Zeit: 50, IDs: "AAAAAAAAABAAAAAAAAAAAAEBAQEBAQEBAQEBAQEAAAEAAAAAAAAAAAAAAAEAAAEAAQEBAAAAAQEBAAEAAAEAASEiIyAjIiEBAAEAAAEMAQAAAAAAAAABDQEAAAEMAQAAAAAAAAABDQEAAAEAAQwNDA0MDQwBAAEAAAEAAQEBAQEBAQEBAAEAAAEAAAAAAAAAAAAAAAEAAAEBAQEBBggHAQEBAQEAAAAAAAAAAAAAAAAAAAAA",
		StartX: 0.5, StartY: 5.5, StartDX: 0, StartDY: -1, StartFarbe: 13,
		Gegner: []aciaGegnerDef{
			{X: 91, Y: 143, DX: -1, DY: 0, Bild: 34, Farbe: 2, Anim: []int{34, 33}},
			{X: 71, Y: -1, DX: -1, DY: 0, Bild: 34, Farbe: 4, Anim: []int{34, 33}},
		}},
	{ID: "L8", Name: "Gitter", Zeit: 25, IDs: "DQ0NDQ8PDw8PDw8PDQ0NEA8PDQ0NDQ0NDQ0NDQ8NDw8PDQ8PDw8NDw8PDQ8NDw8PDQ8PDw8NDw0PDQ8PDQ0NDQ0NDQ0NDw0NDQ0NDQ8PDw8PDw8NDw8PDw8PDQ8PDw8PDw0NDQ8PDw8PDQ8PDw8PDw0PDQ8NDw8PDQ8NDQ0NDQ0PDQ0NDQ0NDw8PDw8PDw0PDw8PDw8NEA0NDQ0NDQ0PDQ0NDQ0NDw8PDw0PDw8PDw8PDw8P",
		StartX: 0.5, StartY: 10.5, StartDX: 1, StartDY: 0, StartFarbe: 10,
		Gegner: []aciaGegnerDef{
			{X: 70, Y: 79, DX: 1, DY: 0, Bild: 36, Farbe: 5, Anim: []int{36, 35, 37}},
			{X: 176, Y: 85, DX: 0, DY: 1, Bild: 39, Farbe: 10, Anim: []int{39, 38, 40}},
			{X: 112, Y: 41, DX: 0, DY: 1, Bild: 39, Farbe: 12, Anim: []int{39, 38, 40}},
			{X: 166, Y: 143, DX: 1, DY: 0, Bild: 36, Farbe: 5, Anim: []int{36, 35, 37}},
		}},
	{ID: "L9", Name: "Labyrinth", Zeit: 100, IDs: "AAAAAAAAAAAAAAAAAAAAAAEBAS4uLi4BLgEBAQEAAC4IAQAAAQEBAAAKAQcAAAEEAQEADQAAAAAAAS4AAAEACQEAAQEBAQEAAQEAAAEAAQEAAQAAAAAAAAEAAAEAAAAADgAAAQEBAAEAAAsAAQEAAQAABQwAAAEAAAEAAAwAAQEAAQEBAQEAAAEQAQEAAC4AAA0BBi4AAAEBDi4BAQEBAQEBAQEAAAAAAAAAAAAAAAAAAAAA",
		StartX: 0.5, StartY: 10.5, StartDX: 0, StartDY: 1, StartFarbe: 14,
		Gegner: []aciaGegnerDef{
			{X: 68, Y: 31, DX: 1, DY: 0, Bild: 34, Farbe: 2, Anim: []int{34, 33}},
			{X: 137, Y: 175, DX: 1, DY: 0, Bild: 34, Farbe: 4, Anim: []int{34, 33}},
			{X: 139, Y: 79, DX: -1, DY: 0, Bild: 34, Farbe: 2, Anim: []int{34, 33}},
		}},
	{ID: "L10", Name: "Füllung", Zeit: 100, IDs: "HR0dHR0dIB0dHR0dHR0dHR4eHh4eHh4eHh4eHg0dHQ0MHR4dHR0dHR0dHR0dHR0dHR4eIB4eHh4eHh0dHQ0eHh4MHgwdHh0dHh0dHSAdHR0MHhAdDR0dHh0dHQ0dHiAeHg0dHR0dHh4gHR4dHh0dHR0dDR0dDB4dHR4dHh0eHh4dHh4gHh4dHR4MHh0eHR4MHgwdHR0dHR4gHh0eHR4HHh4eDQYdHR0dHR0NDB0dHR0dHR0d",
		StartX: 0.5, StartY: 4.5, StartDX: 0, StartDY: -1, StartFarbe: 14,
		Gegner: []aciaGegnerDef{
		}},
}
