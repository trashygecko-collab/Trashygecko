/* ===========================================================================
   ROTLICHT – Spielregeln und Wirtschaft (ohne DOM)

   Diese Datei kennt kein Fenster, keinen Speicher und keine Zeitquelle: alles
   wird hereingereicht. Dadurch kann dasselbe Rechenwerk im Browser laufen und
   in Node Bild für Bild durchgespielt werden (sicherung/…/pruefung.js).

   Grundeinheit: eine Spielstunde = 60 Sekunden Echtzeit.
   =========================================================================== */
(function (root, fabrik) {
  "use strict";
  var RL = fabrik();
  if (typeof module === "object" && module.exports) module.exports = RL;
  if (root) root.RLKern = RL;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var VERSION = 6;
  var STUNDE_SEK = 60;              /* eine Spielstunde in Echtzeitsekunden */
  var AKTION_SEK = 20;              /* Grundtakt der Straßenarbeit in Sekunden */
  var KONDOM = { anzahl: 4, preis: 5 };
  /* Zwei Stunden Abwesenheit zählen voll, jede Buchhaltungs-Stufe gibt eine
     Stunde dazu. Länger als vier Stunden sammelt niemand – sonst würde eine
     Nacht das halbe Spiel abkürzen. */
  var OFFLINE_GRUND_STUNDEN = 2;

  /* ------------------------------------------------------------ Laden & Lager */
  var LAGER_MAX = 12;
  var FACH_MAX = 8;
  var LAGER = [
    { id: "gleit", name: "Gleitmittel", rolle: "Flasche", preis: 16, paket: 4,
      text: "Macht den Weg frei, ohne Spuren zu hinterlassen – diskret, glatt und bereit für mehr." },
    { id: "spielzeug", name: "Spielzeug", rolle: "Stück", preis: 44, paket: 4,
      text: "Vom Einsteiger bis zum Ferngesteuerten: Für jede Vorliebe ist etwas dabei, das summt." },
    { id: "dessous", name: "Dessous", rolle: "Set", preis: 36, paket: 4,
      text: "Spitze, Samt und Verschlüsse, die schneller aufgehen als so manche Ausrede." },
    { id: "pflege", name: "Pflege", rolle: "Tube", preis: 20, paket: 4,
      text: "Creme, Öl und Reinigung: Damit alles geschmeidig bleibt – auch nach dem letzten Gast." }
  ];
  /* Produktlager: ein gemeinsamer Vorrat aus Fächern. Früher hatte jedes der
     vier Regale einen eigenen Topf; die Anzeige summierte sie aber, und ein
     volles Regal blockierte Produkte, obwohl anderswo Fächer frei waren.
     Grundbestand bleibt die alte Gesamtkapazität (4 × 8 = 32 Fächer). */
  var FACH_AUSBAU_PLAETZE = 4;
  var FACH_AUSBAU_PREIS = 1200;
  var FACH_AUSBAU_FAKTOR = 1.75;

  var SORTIMENT_KATEGORIEN = [
    "Vibratoren",
    "Dildos & Spezialmodelle",
    "Paarspielzeug",
    "BDSM & Fesselzubehör",
    "Handschellen & Leder",
    "Massage & Massagestifte",
    "Kostüme & Dessous",
    "Fetisch & Rollenspiel",
    "Scherzartikel",
    "Gleitmittel",
    "Pflege & Hygiene",
    "Sonderanfertigungen & Luxus"
  ];
  var SORTIMENT = [
    { id: "vib-mini", name: "Mini-Vibrator „Handgepäck“", kategorie: "Vibratoren", regal: "spielzeug",
      einkauf: 8, verkauf: 22, nachfrage: 3,
      effekt: { cooldownExtra: 0.04, zusatz: 0.01 },
      wunsch: "Ein Kunde mit Sonnenbrille will diskrete Beratung. So diskret, dass selbst sein Schatten draußen wartet.",
      kommentar: "Ich habe ihm drei Modelle gezeigt. Er nahm das, das nicht piept – hoffentlich." },
    { id: "vib-pro", name: "Vibrator „Nachbar-Schreck 3000“", kategorie: "Vibratoren", regal: "spielzeug",
      einkauf: 17, verkauf: 46, nachfrage: 2,
      effekt: { cooldownHand: 0.05, aktion: 0.03 },
      wunsch: "Ein Kunde will viele Funktionen, aber eine Anleitung, die kürzer ist als sein Vorspiel.",
      kommentar: "Die Kurzanleitung passt auf eine Serviette. Sie wackelt jetzt ein bisschen." },
    { id: "vib-samt", name: "Luxusvibrator „Samtsturm Deluxe“", kategorie: "Vibratoren", regal: "spielzeug",
      einkauf: 34, verkauf: 92, nachfrage: 2, selten: true, max: 2, ab: 2,
      effekt: { einnahme: 0.01, wunsch: 0.05, kategorien: ["Vibratoren", "Sonderanfertigungen & Luxus"] },
      wunsch: "Eine Kundin will ein Luxusmodell mit seidigem Finish. Es soll leiser sein als ihr Ex und länger halten.",
      kommentar: "Sie hat es kurz summen lassen. Der Ex hat daraufhin freiwillig das Feld geräumt." },
    { id: "vib-fern", name: "Fernbedienungs-Vibrator „Nachbarhilfe“", kategorie: "Vibratoren", regal: "spielzeug",
      einkauf: 23, verkauf: 62, nachfrage: 2,
      effekt: { paar: 0.03, cooldownHand: 0.02 },
      wunsch: "Ein Paar will etwas, das einer bedient und beide gleichzeitig bereuen – vor Freude, versteht sich.",
      kommentar: "Reichweite bis in den Garten. Die Nachbarn haben jetzt auch eine Fernbedienung." },
    { id: "dildo-nachbar", name: "Dildo „Der nette Nachbar“", kategorie: "Dildos & Spezialmodelle", regal: "spielzeug",
      einkauf: 7, verkauf: 18, nachfrage: 2,
      effekt: { laune: 0.4 },
      wunsch: "Eine Kundin sucht ein Geschenk, das niemand errät – am wenigsten der Nachbar, der immer rüberkommt.",
      kommentar: "In Zeitungspapier gewickelt. Diskreter geht nur mit einem Karton, auf dem „Buch“ steht." },
    { id: "dildo-einhorn", name: "Sondermodell „Einhorn mit Nachbrenner“", kategorie: "Dildos & Spezialmodelle", regal: "spielzeug",
      einkauf: 15, verkauf: 39, nachfrage: 2, selten: true,
      effekt: { event: 0.04, wunsch: 0.04, kategorien: ["Dildos & Spezialmodelle"] },
      wunsch: "Ein Kunde will ein Sondermodell, das glitzert, leuchtet und aussieht, als hätte es ein Eigenleben.",
      kommentar: "Glitzer ist kein Versteck. Aber es macht die Rückgabe spannender." },
    { id: "dildo-glas", name: "Glasdildo „Kühler Kopf, heißer Rest“", kategorie: "Dildos & Spezialmodelle", regal: "spielzeug",
      einkauf: 24, verkauf: 61, nachfrage: 2,
      effekt: { trinkgeld: 0.04, kunden: 0.3 },
      wunsch: "Eine Kundin will ein Spielzeug, das edel aussieht und sich temperaturflexibel anfühlt. Das Sofa bleibt außen vor.",
      kommentar: "Handkalt empfohlen. Sie hat es trotzdem erst am Abend ausprobiert – und dann zweimal." },
    { id: "dildo-doppel", name: "Doppelkopf „Teamarbeit“", kategorie: "Dildos & Spezialmodelle", regal: "spielzeug",
      einkauf: 18, verkauf: 47, nachfrage: 2,
      effekt: { paar: 0.04, aktion: 0.02 },
      wunsch: "Ein Paar sucht ein Modell, bei dem keiner nur zuschauen muss. Kommunikation sei ausdrücklich erwünscht.",
      kommentar: "Sie haben sich für diese Variante entschieden. Danach war die Kommunikation jedenfalls sehr direkt." },
    { id: "paar-wuerfel", name: "Paarwürfel „Wer zuerst?“", kategorie: "Paarspielzeug", regal: "spielzeug",
      einkauf: 4, verkauf: 13, nachfrage: 3,
      effekt: { paar: 0.02, zusatz: 0.02 },
      wunsch: "Ein Paar will ein Spiel, bei dem beide verlieren können – aber wenigstens einer danach zufrieden ist.",
      kommentar: "Ich habe die Karten gemischt. Jetzt streiten sie darüber, wer oben liegt." },
    { id: "paar-duo", name: "Fernbedienungs-Duo „Zimmer 69“", kategorie: "Paarspielzeug", regal: "spielzeug",
      einkauf: 20, verkauf: 52, nachfrage: 2, selten: true,
      effekt: { einnahme: 0.012, paar: 0.04 },
      wunsch: "Ein Paar will etwas, das beide gleichzeitig bedienen können. Streit ist Teil des Vorspiels.",
      kommentar: "Zwei Fernbedienungen. Ich habe Batterien dazugelegt und die Nachbarn vorgewarnt." },
    { id: "paar-app", name: "App-Duo „Update fürs Bett“", kategorie: "Paarspielzeug", regal: "spielzeug",
      einkauf: 27, verkauf: 72, nachfrage: 2, ab: 2,
      effekt: { cooldownHand: 0.03, paar: 0.03 },
      wunsch: "Ein Paar will ein Spielzeug mit App-Steuerung. Die Verbindung soll stabiler sein als ihre letzte Beziehung.",
      kommentar: "Nach dem Update lief es besser. Das Update war für die App – die Beziehung bekam keins." },
    { id: "paar-ring", name: "Paarring „Gemeinsamer Puls“", kategorie: "Paarspielzeug", regal: "spielzeug",
      einkauf: 12, verkauf: 33, nachfrage: 3,
      effekt: { aktion: 0.04, paar: 0.02 },
      wunsch: "Ein Paar will ein kleines Geschenk, das näher sitzt als der Ehering und weniger Fragen stellt.",
      kommentar: "Er passte. Sie trug ihn zuerst. Jetzt will er ihn zurück – nur für eine Nacht." },
    { id: "bdsm-seil", name: "Seilset „Knotenpunkt“", kategorie: "BDSM & Fesselzubehör", regal: "spielzeug",
      einkauf: 6, verkauf: 17, nachfrage: 2,
      effekt: { wunsch: 0.06, kategorien: ["BDSM & Fesselzubehör"] },
      wunsch: "Ein Kunde will ein Seilset für Anfänger: sicher, stabil und mit einer Anleitung, die nicht nach Keller klingt.",
      kommentar: "Knotenkurs beigelegt. Der Rest ist Vertrauenssache – und ein Safeword." },
    { id: "bdsm-samt", name: "Fessel-Set „Samt & Safeword“", kategorie: "BDSM & Fesselzubehör", regal: "spielzeug",
      einkauf: 13, verkauf: 32, nachfrage: 2,
      effekt: { kunden: 0.4, wunsch: 0.04, kategorien: ["BDSM & Fesselzubehör"] },
      wunsch: "Eine Kundin will ein Fessel-Set, das aussieht wie ein Notfallkoffer – aber nur für sehr freiwillige Notfälle.",
      kommentar: "Sicherheitshinweise doppelt beigelegt. Man weiß ja nie, wer zuerst lacht." },
    { id: "bdsm-paddle", name: "Paddle „Klatsche fürs Protokoll“", kategorie: "BDSM & Fesselzubehör", regal: "spielzeug",
      einkauf: 9, verkauf: 26, nachfrage: 2,
      effekt: { aktion: 0.04, wunsch: 0.04, kategorien: ["BDSM & Fesselzubehör"] },
      wunsch: "Ein Kunde will ein Paddle mit angenehmem Griff. Die Anwendung soll lauter klingen, als sie ist.",
      kommentar: "Bernd hat es einmal ausprobiert. Die Kundschaft fand es witzig, Bernd nicht." },
    { id: "bdsm-wachs", name: "Wachskerze „Warmwechsel“", kategorie: "BDSM & Fesselzubehör", regal: "spielzeug",
      einkauf: 11, verkauf: 31, nachfrage: 1, selten: true,
      effekt: { laune: 0.5, event: 0.03 },
      wunsch: "Eine Kundin sucht eine Kerze mit niedriger Temperatur. Warm, nicht gefährlich – und ohne Wachs im Teppich.",
      kommentar: "Wachsreste angeblich nicht schlimm. Der Teppich sieht das anders." },
    { id: "hand-pluesch", name: "Plüschhandschellen „Haftbefehl“", kategorie: "Handschellen & Leder", regal: "spielzeug",
      einkauf: 5, verkauf: 14, nachfrage: 3,
      effekt: { laune: 0.3, paar: 0.01 },
      wunsch: "Ein Kunde will Handschellen, die man auf einer Hochzeit auspacken kann. Plüsch ist Pflicht, Ausrede optional.",
      kommentar: "Plüsch ist immer noch Handschellen. Das erklärt die Blicke am Buffet." },
    { id: "hand-leder", name: "Lederaugenbinde „Überraschung“", kategorie: "Handschellen & Leder", regal: "spielzeug",
      einkauf: 6, verkauf: 16, nachfrage: 2,
      effekt: { wunsch: 0.03 },
      wunsch: "Ein Kunde will ein Geschenk, das niemand errät. Es soll trotzdem nach einem langen Abend aussehen.",
      kommentar: "In einer neutralen Tüte verpackt. Die Tüte ist inzwischen das Auffälligste am Geschenk." },
    { id: "hand-manschetten", name: "Lederfesseln „Doppelt gesichert“", kategorie: "Handschellen & Leder", regal: "spielzeug",
      einkauf: 14, verkauf: 38, nachfrage: 2,
      effekt: { trinkgeld: 0.03, kunden: 0.2 },
      wunsch: "Ein Paar will weiche Lederfesseln mit Schnellverschluss. Sicherheit zuerst, Überraschung danach.",
      kommentar: "Schnellverschluss erklärt. Sie war schneller – er hat nur noch den Schlüssel gesucht." },
    { id: "hand-halsband", name: "Halsband „Brav gesagt“", kategorie: "Handschellen & Leder", regal: "spielzeug",
      einkauf: 18, verkauf: 48, nachfrage: 1, selten: true,
      effekt: { kunden: 0.4, wunsch: 0.03, kategorien: ["Handschellen & Leder", "Fetisch & Rollenspiel"] },
      wunsch: "Eine Kundin will ein Halsband für eine Rollenspiel-Nacht. Diskret genug für den Flur, deutlich genug fürs Schlafzimmer.",
      kommentar: "In Samt verpackt. Der Hund hat es gesehen und schaut jetzt sehr respektvoll." },
    { id: "massage-stab", name: "Massagestab „Rückenretter Plus“", kategorie: "Massage & Massagestifte", regal: "pflege",
      einkauf: 10, verkauf: 26, nachfrage: 2,
      effekt: { cooldownHand: 0.03, trinkgeld: 0.03 },
      wunsch: "Eine Kundin sucht etwas gegen Verspannungen – und gegen Mitbewohner, die an der Tür lauschen.",
      kommentar: "Es ist ein Massagegerät. Offiziell. Die Rechnung habe ich entsprechend massagefreundlich geschrieben." },
    { id: "massage-knet", name: "Massagegerät „Kneti der Kneter“", kategorie: "Massage & Massagestifte", regal: "pflege",
      einkauf: 16, verkauf: 41, nachfrage: 2,
      effekt: { aktion: 0.04, kunden: 0.3 },
      wunsch: "Ein Kunde will eine Massage, die tiefer geht als sein letzter Urlaub – aber ohne Arztbesuch danach.",
      kommentar: "Ich habe ihm die niedrigste Stufe gezeigt. Er nimmt die höchste und bestellt schon Eis." },
    { id: "massage-oel", name: "Massageöl „Gleitender Übergang“", kategorie: "Massage & Massagestifte", regal: "pflege",
      einkauf: 8, verkauf: 24, nachfrage: 3,
      effekt: { cooldown: 0.02, trinkgeld: 0.06, laune: 0.3 },
      wunsch: "Eine Kundin will ein Massageöl, das warm wird, gut riecht und nicht nach einem langen Arbeitstag klingt.",
      kommentar: "Eine Flasche für den Rücken, eine fürs Vorspiel. Ich habe beide als Pflegeprodukt abgerechnet." },
    { id: "massage-kerze", name: "Massagekerze „Wachswechsel“", kategorie: "Massage & Massagestifte", regal: "pflege",
      einkauf: 13, verkauf: 36, nachfrage: 1, selten: true,
      effekt: { laune: 0.5, einnahme: 0.008 },
      wunsch: "Ein Kunde sucht eine Kerze, die Wachs in Öl verwandelt – warmer Effekt, keine Brandschutzübung.",
      kommentar: "Er wollte sie anzünden. Ich habe ihm vorher den Feuerlöscher gezeigt. Romantik ist planbar." },
    { id: "kostuem-buero", name: "Kostüm „Bürokatze auf Abwegen“", kategorie: "Kostüme & Dessous", regal: "dessous",
      einkauf: 11, verkauf: 29, nachfrage: 2,
      effekt: { wunsch: 0.04, kategorien: ["Kostüme & Dessous"], selten: 0.04 },
      wunsch: "Eine Kundin will ein Kostüm, das im Alltag unauffällig ist und im Dunkeln leuchtet. Praktisch fürs Büro und danach.",
      kommentar: "Im Dunkeln leuchtet es. Im Alltag leuchtet nur die Rechnung – und die ist diskret." },
    { id: "dessous-feierabend", name: "Dessous-Set „Feierabend ohne Feierabend“", kategorie: "Kostüme & Dessous", regal: "dessous",
      einkauf: 14, verkauf: 36, nachfrage: 2,
      effekt: { kunden: 0.4, trinkgeld: 0.03 },
      wunsch: "Ein Kunde will ein Dessous-Set, das aussieht wie Feierabend: bequem, aber mit genug Drama für die Nacht.",
      kommentar: "Samt, Spitze und ein Verschluss, der schneller offen ist als die Flasche Sekt." },
    { id: "kostuem-krank", name: "Kostüm „Dienst nach Vorschrift“", kategorie: "Kostüme & Dessous", regal: "dessous",
      einkauf: 10, verkauf: 28, nachfrage: 2,
      effekt: { kunden: 0.4, zusatz: 0.02 },
      wunsch: "Eine Kundin will ein Krankenschwester-Kostüm, das mehr nach Rollenspiel als nach Bereitschaftsdienst aussieht.",
      kommentar: "Pflaster beigelegt. Der Patient war nicht krank, aber plötzlich sehr kooperativ." },
    { id: "kostuem-dominatrix", name: "Kostüm „Chefin für eine Nacht“", kategorie: "Kostüme & Dessous", regal: "dessous",
      einkauf: 21, verkauf: 56, nachfrage: 1, selten: true,
      effekt: { einnahme: 0.008, wunsch: 0.04, kategorien: ["Kostüme & Dessous", "Fetisch & Rollenspiel"] },
      wunsch: "Ein Paar sucht ein dominantes Kostüm mit klaren Ansagen. Die Ansagen kommen später, das Kostüm sofort.",
      kommentar: "Sie hat es anprobiert und sofort eine Gehaltserhöhung gefordert. Ich habe ihr den Laden überlassen." },
    { id: "rollen-chef", name: "Rollenspiel-Set „Chef & Praktikantin“", kategorie: "Fetisch & Rollenspiel", regal: "dessous",
      einkauf: 12, verkauf: 31, nachfrage: 2,
      effekt: { wunsch: 0.05, kategorien: ["Fetisch & Rollenspiel", "Kostüme & Dessous"], kunden: 0.3 },
      wunsch: "Ein Paar sucht ein Rollenspiel, bei dem keiner echte Überstunden machen muss – aber beide pünktlich kommen.",
      kommentar: "Die Krawatte bleibt. Die Überstunden sind gestrichen. Der Praktikant bekommt trotzdem Bonus." },
    { id: "fetisch-kiste", name: "Fetisch-Kiste „Samt & Seil“", kategorie: "Fetisch & Rollenspiel", regal: "dessous",
      einkauf: 19, verkauf: 49, nachfrage: 2, selten: true,
      effekt: { einnahme: 0.012, wunsch: 0.04, kategorien: ["Fetisch & Rollenspiel"] },
      wunsch: "Ein Kunde will eine Fetisch-Kiste für Fortgeschrittene – mit genug Platz für Überraschungen und Safewords.",
      kommentar: "Alles in eine Kiste gepackt. Die Kiste ist jetzt das eigentliche Geschenk – und der Deckel das Safeword." },
    { id: "fetisch-maske", name: "Maske „Anonym mit Aussicht“", kategorie: "Fetisch & Rollenspiel", regal: "dessous",
      einkauf: 8, verkauf: 23, nachfrage: 2,
      effekt: { paar: 0.03, kunden: 0.3 },
      wunsch: "Ein Paar will Masken, die anonym machen, aber nicht den Spaß verderben. Atmen muss noch drin sein.",
      kommentar: "Beide haben sich für dieselbe Maske entschieden. Jetzt streiten sie, wer die bessere ist." },
    { id: "fetisch-harness", name: "Harness „Tragbarer Skandal“", kategorie: "Fetisch & Rollenspiel", regal: "dessous",
      einkauf: 16, verkauf: 42, nachfrage: 2,
      effekt: { aktion: 0.04, wunsch: 0.04, kategorien: ["Fetisch & Rollenspiel"] },
      wunsch: "Eine Kundin will einen Harness, der aussieht wie ein Accessoire – auffällig genug für die Party, diskret genug für die Heimkehr.",
      kommentar: "Unter der Jacke unsichtbar. Darüber ein Statement. Die Nachbarn haben applaudiert." },
    { id: "scherz-vibrator", name: "Scherzartikel „Der falsche Vibrator“", kategorie: "Scherzartikel", regal: "spielzeug",
      einkauf: 3, verkauf: 10, nachfrage: 2,
      effekt: { zusatz: 0.03, event: 0.05 },
      wunsch: "Ein Kunde sucht ein Geschenk für den Junggesellenabschied: laut, peinlich und batteriebetrieben, aber bitte mit Pointe.",
      kommentar: "Batterien sind nicht enthalten. Die Peinlichkeit auch nicht – die kommt später." },
    { id: "party-fragen", name: "Partyspiel „Peinliche Fragen, laute Antworten“", kategorie: "Scherzartikel", regal: "spielzeug",
      einkauf: 5, verkauf: 13, nachfrage: 2,
      effekt: { event: 0.04, zusatz: 0.02 },
      wunsch: "Eine Kundin will ein Partyspiel mit peinlichen Fragen – für Erwachsene, aber ohne Polizei im Wohnzimmer.",
      kommentar: "Die lautesten Fragen habe ich nach unten sortiert. Für die Nachbarn und die Hausordnung." },
    { id: "scherz-ente", name: "Quietschente „Lauter als Bernd“", kategorie: "Scherzartikel", regal: "spielzeug",
      einkauf: 3, verkauf: 11, nachfrage: 3,
      effekt: { event: 0.06, laune: 0.4 },
      wunsch: "Ein Kunde will ein Geschenk, das bei jedem Druck Geräusche macht und die Stimmung im Raum sofort erklärt.",
      kommentar: "Bernd hat sie gedrückt. Die Kundschaft antwortete. Jetzt ist sie Teil des Teams." },
    { id: "scherz-set", name: "Scherzpaket „Falsches Geschenk“", kategorie: "Scherzartikel", regal: "spielzeug",
      einkauf: 8, verkauf: 24, nachfrage: 1, selten: true,
      effekt: { zusatz: 0.04, event: 0.05 },
      wunsch: "Eine Kundin will ein Set, das aussieht wie ein seriöses Geschenk und erst beim Auspacken für Aufruhr sorgt.",
      kommentar: "Die Verpackung ist so seriös, dass der Beschenkte zuerst an Steuerunterlagen dachte. Dann kam der Rest." },
    { id: "gleit-samt", name: "Gleitgel „Samtpfote“", kategorie: "Gleitmittel", regal: "gleit",
      einkauf: 3, verkauf: 10, nachfrage: 3,
      effekt: { cooldownHand: 0.04, cooldownExtra: 0.04 },
      wunsch: "Eine Kundin will Gleitmittel, das nicht klebt, nicht riecht und nicht nach Chemie schmeckt. Also ein kleines Wunder.",
      kommentar: "Drei Varianten hingestellt. Sie nahm die mit dem schönsten Etikett – und dem vielversprechendsten Namen." },
    { id: "gleit-warm", name: "Wärmegleitgel „Kerzenschein mit Nachglühen“", kategorie: "Gleitmittel", regal: "gleit",
      einkauf: 5, verkauf: 14, nachfrage: 2,
      effekt: { cooldown: 0.03, laune: 0.3 },
      wunsch: "Ein Kunde will Gleitmittel mit Temperatur: nicht zu heiß, nicht zu kalt, genau wie sein Kaffee – nur aufregender.",
      kommentar: "Mittlere Variante empfohlen. Sein Kaffee ist immer lauwarm; das hier wird heißer." },
    { id: "gleit-premium", name: "Premium-Gleitgel „Goldzug“", kategorie: "Gleitmittel", regal: "gleit",
      einkauf: 12, verkauf: 35, nachfrage: 2, ab: 2,
      effekt: { cooldownHand: 0.07, cooldownExtra: 0.07 },
      wunsch: "Ein Kunde will das teuerste Gleitgel im Regal. Nicht weil er es braucht, sondern weil er es sich leisten kann.",
      kommentar: "Er hat es gekauft und sofort eine Quittung für die Steuer verlangt. Wegen der „Fortbildung“." },
    { id: "gleit-nacht", name: "Spezialgleitgel „Nachtschicht“", kategorie: "Gleitmittel", regal: "gleit",
      einkauf: 16, verkauf: 44, nachfrage: 1, selten: true,
      effekt: { cooldown: 0.06, kunden: 0.5, laune: 0.4 },
      wunsch: "Eine Stammkundin will ein Spezialgleitgel für lange Nächte. Es soll länger halten als ihre letzte Beziehung.",
      kommentar: "Sie hat es mitgenommen und gelächelt. Ich will nicht wissen, was sie noch eingepackt hat." },
    { id: "pflege-gel", name: "Reinigungsgel „Frisch gewischt“", kategorie: "Pflege & Hygiene", regal: "pflege",
      einkauf: 4, verkauf: 11, nachfrage: 3,
      effekt: { kunden: 0.3, laune: 0.2 },
      wunsch: "Ein Kunde sucht tägliche Pflege, die nicht nach Krankenhaus riecht – eher nach einem sehr guten Morgen danach.",
      kommentar: "Riecht nach Zitrone. Sehr beruhigend. Für mich, nicht für ihn." },
    { id: "pflege-oel", name: "Pflegeöl „Samt & Schweiß“", kategorie: "Pflege & Hygiene", regal: "pflege",
      einkauf: 6, verkauf: 15, nachfrage: 2,
      effekt: { trinkgeld: 0.04, laune: 0.3 },
      wunsch: "Eine Kundin will ein Pflegeöl, das schnell einzieht. Ihr Sofa soll nicht wieder zum Tatort werden.",
      kommentar: "Handtuch dazugelegt. Das war der eigentliche Verkauf – der Rest ist Gleitmittel." },
    { id: "pflege-spray", name: "Hygienespray „Frisch verführt“", kategorie: "Pflege & Hygiene", regal: "pflege",
      einkauf: 5, verkauf: 14, nachfrage: 2,
      effekt: { kunden: 0.4, zusatz: 0.01 },
      wunsch: "Eine Kundin will ein Spray für zwischendurch: frisch, unauffällig und kein medizinischer Weckruf.",
      kommentar: "Ein Sprühstoß genügt. Bernd hat drei genommen und riecht jetzt nach einer sehr sauberen Entscheidung." },
    { id: "pflege-clean", name: "Toy-Reiniger „Unschuldig aussehend“", kategorie: "Pflege & Hygiene", regal: "pflege",
      einkauf: 6, verkauf: 17, nachfrage: 2,
      effekt: { cooldown: 0.02, einnahme: 0.005 },
      wunsch: "Ein Kunde will einen Reiniger, der aussieht wie ein normales Haushaltsprodukt. Die Gäste müssen nicht alles wissen.",
      kommentar: "Etikett neutral, Wirkung gründlich. Der Besuch hat gefragt, ob es für die Fenster ist. Ich sagte: für alles." },
    { id: "luxus-mass", name: "Sonderanfertigung „Maßarbeit“", kategorie: "Sonderanfertigungen & Luxus", regal: "spielzeug",
      einkauf: 28, verkauf: 84, nachfrage: 1, selten: true, max: 1,
      effekt: { einnahme: 0.02, wunsch: 0.06, kategorien: ["Sonderanfertigungen & Luxus"] },
      wunsch: "Eine Kundin hat eine Wunschliste mit 14 Punkten: diskret, leise, luxuriös, kein Plastik – und Punkt 14 ist ein Geheimnis mit Vibrationsalarm.",
      kommentar: "Liste abgearbeitet. Punkt 14 bleibt ein Geheimnis. Sogar für mich – und ich habe die Rechnung geschrieben." },
    { id: "luxus-etui", name: "Luxusetui „Diskret“", kategorie: "Sonderanfertigungen & Luxus", regal: "spielzeug",
      einkauf: 17, verkauf: 45, nachfrage: 1, selten: true,
      effekt: { einnahme: 0.015, trinkgeld: 0.05 },
      wunsch: "Ein Kunde will ein Luxusetui, so diskret, dass selbst die Rechnung aussieht wie ein Kontoauszug – nur teurer.",
      kommentar: "Für den Preis bekommt er einen Karton ohne Rechnung. Sehr diskret. Sehr teuer. Sehr rot." },
    { id: "luxus-obsidian", name: "Obsidian-Set „Schwarzes Schaf“", kategorie: "Sonderanfertigungen & Luxus", regal: "spielzeug",
      einkauf: 55, verkauf: 160, nachfrage: 1, selten: true, max: 1, ab: 3,
      effekt: { einnahme: 0.025, wunsch: 0.05, kategorien: ["Sonderanfertigungen & Luxus"] },
      wunsch: "Ein Sammler will ein dunkles Luxus-Set mit eigener Geschichte. Die Geschichte darf gern teurer sein als das Set.",
      kommentar: "Handgefertigt, nummeriert, unbezahlbar. Letzteres steht zumindest auf der Rechnung." },
    { id: "luxus-gold", name: "Goldvibrator „Börsengang“", kategorie: "Sonderanfertigungen & Luxus", regal: "spielzeug",
      einkauf: 90, verkauf: 260, nachfrage: 1, selten: true, max: 1, ab: 4,
      effekt: { einnahme: 0.03, aktion: 0.05 },
      wunsch: "Ein Kunde will das teuerste Stück im Laden. Es soll leuchten, summen und nach einer erfolgreichen Kapitalanlage aussehen.",
      kommentar: "Er hat bar gezahlt und den Karton behalten. Der Karton ist jetzt vermutlich ebenfalls versichert." },

    /* --- Stufe 3: Ware, die den Laden selbst nach vorn bringt --- */
    { id: "laden-verpackung", name: "Geschenkverpackung „Diskret in Gold“", kategorie: "Sonderanfertigungen & Luxus", regal: "pflege",
      einkauf: 3, verkauf: 10, nachfrage: 3,
      effekt: { laden: 0.02, trinkgeld: 0.01 },
      wunsch: "Ein Kunde will etwas, das aussieht wie ein Geburtstagsgeschenk – für die Schwiegermutter, sagt er, ohne zu blinzeln.",
      kommentar: "Schleife drum, Karte dazu: „Alles Gute“. Die Schwiegermutter wird es nie erfahren." },
    { id: "laden-treue", name: "Treuekarte „Zehnmal kommen“", kategorie: "Scherzartikel", regal: "pflege",
      einkauf: 2, verkauf: 9, nachfrage: 3,
      effekt: { laden: 0.03, kunden: 0.2 },
      wunsch: "Ein Stammgast will eine Karte, auf der niemand sieht, wofür er sie sammelt. Am liebsten ohne Stempel.",
      kommentar: "Er hat sie sofort vollgestempelt. Bernd hat nicht gefragt, womit." },
    { id: "laden-spot", name: "Vitrinen-Spot „Spot an“", kategorie: "Sonderanfertigungen & Luxus", regal: "spielzeug",
      einkauf: 40, verkauf: 115, nachfrage: 1, ab: 2,
      effekt: { laden: 0.06 },
      wunsch: "Eine Kundin will, dass das teuerste Stück im Fenster leuchtet. Nicht sie – das Stück.",
      kommentar: "Seit der Spot an ist, kauft die Kundschaft mit den Augen. Bezahlt wird trotzdem an der Kasse." },
    { id: "laden-theke", name: "Beratungstheke „Rosa Empfang“", kategorie: "Sonderanfertigungen & Luxus", regal: "spielzeug",
      einkauf: 70, verkauf: 195, nachfrage: 1, selten: true, max: 1, ab: 3,
      effekt: { laden: 0.08, wunsch: 0.03 },
      wunsch: "Ein Kunde will eine echte Beratung – mit Sitzgelegenheit, Tee und ohne Blickkontakt zur Nachbarschaft.",
      kommentar: "Die Theke ist aus Rosenholz, der Tee aus dem Discounter. Bernd nennt es „Konzept“." },
    { id: "laden-handtuch", name: "Handtuchspender „Frisch gewischt“", kategorie: "Pflege & Hygiene", regal: "pflege",
      einkauf: 6, verkauf: 16, nachfrage: 2,
      effekt: { laden: 0.015, kunden: 0.2 },
      wunsch: "Eine Kundin will den Spender, der nicht mehr quietscht. Das Quietschen war ihr peinlicher als der Rest.",
      kommentar: "Neu, leise, desinfizierbar. Das alte Quietschen steht jetzt als Kunstobjekt im Pausenraum." },
    { id: "laden-kerze", name: "Duftkerze „Zimmer 3“", kategorie: "Pflege & Hygiene", regal: "pflege",
      einkauf: 4, verkauf: 13, nachfrage: 3,
      effekt: { laden: 0.01, laune: 0.3 },
      wunsch: "Ein Kunde sucht einen Duft, der nach „frisch bezogen“ klingt und nicht nach „hier war jemand“.",
      kommentar: "Riecht nach Vanille und schlechtem Gewissen. Der Verkaufsschlager der Woche." },
    { id: "laden-probier", name: "Probierpaket „Erste Male“", kategorie: "Paarspielzeug", regal: "spielzeug",
      einkauf: 9, verkauf: 25, nachfrage: 3,
      effekt: { laden: 0.02, paar: 0.02 },
      wunsch: "Ein Paar will ein Paket für Anfänger: klein, günstig, und nichts, was erklärungsbedürftig aussieht.",
      kommentar: "Alles drin, was man einmal ausprobiert und danach nie wieder erwähnt. Außer man heiratet." },

    /* --- Stufe 4: Kostüme und Requisiten für ROSA Pictures --- */
    { id: "kostuem-vorhang", name: "Kostüm „Roter Vorhang“", kategorie: "Kostüme & Dessous", regal: "dessous",
      einkauf: 22, verkauf: 58, nachfrage: 2, ab: 2,
      effekt: { wunsch: 0.03, kunden: 0.3 },
      wunsch: "Eine Kundin will ein Kostüm mit Schleppe: dramatisch, teuer und ohne Rücksicht auf Türrahmen.",
      kommentar: "Samt, Gold und drei Meter Stoff. Der Flur ist jetzt ein roter Teppich." },
    { id: "kostuem-schulbank", name: "Kostüm „Nachsitzen, aber diskret“", kategorie: "Kostüme & Dessous", regal: "dessous",
      einkauf: 14, verkauf: 38, nachfrage: 3, ab: 2,
      effekt: { wunsch: 0.02, paar: 0.02 },
      wunsch: "Ein Paar will ein Rollenspiel mit klaren Regeln: wer fragt, wer antwortet, wer nachsitzen muss.",
      kommentar: "Die Schulbehörde hat nicht gefragt. Das Publikum schon." },
    { id: "requisite-samtkoffer", name: "Requisite „Samtkoffer mit Geheimfach“", kategorie: "Sonderanfertigungen & Luxus", regal: "spielzeug",
      einkauf: 30, verkauf: 82, nachfrage: 1, selten: true, max: 1, ab: 3,
      effekt: { wunsch: 0.03, event: 0.02 },
      wunsch: "Ein Sammler will einen Koffer, der aussieht wie ein Erbstück und sich anfühlt wie eine Ausrede.",
      kommentar: "Innen Samt, außen diskret. Das Geheimfach ist leer – offiziell." }
  ];

  /* --------------------------------------------------------------- Set-Boni */
  var SETS = [
    { id: "handfest", name: "Handfest", teile: ["gleit-samt", "vib-mini"], ab: 1,
      effekt: { aktion: 0.06, wunsch: 0.04 }, wunschBonus: 0.10,
      text: "Gleitgel plus Vibrator: geschmeidiger Einstieg, doppelte Wirkung. Der Klassiker unter den Kombis.",
      wunschText: "Ein Kunde will das Rundum-Paket: erst geschmeidig machen, dann ordentlich Betrieb. Bernd soll diskret bleiben." },
    { id: "samt-safeword", name: "Samt & Safeword", teile: ["bdsm-samt", "hand-leder"], ab: 1,
      effekt: { kunden: 0.4, wunsch: 0.06 }, wunschBonus: 0.12,
      text: "Fesseln und Augenbinde: klare Absprache, weiche Materialien und ein sehr deutliches Signalwort.",
      wunschText: "Ein Paar will ein Fessel-Set mit Augenbinde. Sicher, samtig und mit einem Safeword, das auch der Nachbar versteht." },
    { id: "wellness", name: "Gleitender Wellnessabend", teile: ["massage-oel", "massage-knet"], ab: 1,
      effekt: { trinkgeld: 0.06, laune: 0.5 }, wunschBonus: 0.12,
      text: "Massageöl plus Massagegerät: erst locker, dann weich. Trinkgeld und Laune steigen spürbar.",
      wunschText: "Eine Kundin will einen Wellnessabend mit Öl und Massagegerät. Danach soll nichts mehr wehtun – außer vielleicht vor Lachen." },
    { id: "buero", name: "Büro außer Kontrolle", teile: ["kostuem-buero", "rollen-chef"], ab: 2,
      effekt: { einnahme: 0.01, kunden: 0.3 }, wunschBonus: 0.12,
      text: "Kostüm plus Rollenspiel: Chef, Praktikantin und ein Arbeitsplatz, der nie wieder normal aussehen wird.",
      wunschText: "Ein Paar will das komplette Büro-Rollenspiel. Die Krawatte bleibt, der Respekt wird verhandelbar." },
    { id: "luxus", name: "Luxusdiskret", teile: ["luxus-mass", "luxus-etui"], ab: 2,
      effekt: { einnahme: 0.02, trinkgeld: 0.05 }, wunschBonus: 0.15,
      text: "Sonderanfertigung plus Etui: teuer, diskret und mit genug Platz für Geheimnisse.",
      wunschText: "Ein Kunde will Maßarbeit im Luxusetui. Aussehen wie ein Kontoauszug, wirken wie ein ganzer Abend." },
    { id: "date-night", name: "Date Night", teile: ["paar-duo", "gleit-warm"], ab: 1,
      effekt: { paar: 0.05, aktion: 0.03 }, wunschBonus: 0.12,
      text: "Fernbedienungs-Duo plus Wärmegleitgel: ein Abend, zwei Fernbedienungen, keine Ausreden.",
      wunschText: "Ein Paar will alles für eine heiße Nacht: Fernbedienung, Wärme und eine Bedienungsanleitung für danach." },
    { id: "lachen", name: "Lachen bis zum Schluss", teile: ["scherz-vibrator", "party-fragen"], ab: 1,
      effekt: { zusatz: 0.03, event: 0.08 }, wunschBonus: 0.08,
      text: "Scherzartikel plus Partyspiel: peinliche Fragen, laute Antworten und gelegentlich ein Zusatzverkauf.",
      wunschText: "Eine Gruppe will ein Geschenk für den Junggesellenabschied: laut, peinlich und garantiert nicht jugendfrei." },
    { id: "leder", name: "Leder und Ansage", teile: ["hand-manschetten", "fetisch-harness"], ab: 2,
      effekt: { aktion: 0.05, wunsch: 0.04 }, wunschBonus: 0.12,
      text: "Lederfesseln plus Harness: erst anziehen, dann bestimmen, wer heute die Ansagen macht.",
      wunschText: "Eine Kundin will Leder, das sitzt: Fesseln für ihn, Harness für sie und eine Nacht mit klarer Rollenverteilung." },
    { id: "golddiskret", name: "Gold & Diskret", teile: ["luxus-gold", "luxus-etui"], ab: 4,
      effekt: { einnahme: 0.025, trinkgeld: 0.03 }, wunschBonus: 0.18,
      text: "Goldvibrator plus Luxusetui: maximale Kapitalanlage, minimale Erklärungsnot.",
      wunschText: "Ein Stammkunde will das teuerste Set im Haus. Es soll leuchten, summen und aussehen wie eine sehr gute Entscheidung." }
  ];

  /* Bernd redet viel. Sehr viel. Damit es nicht immer derselbe Satz ist,
     gibt es zusätzlich Sprüche für leere Regale, schlechte Laune oder
     unzufriedene Kunden. */
  var BERND_SPRUECHE = [
    "Chef, wir haben kein Gleitmittel. Die Kundschaft rutscht nur noch auf Ausreden aus.",
    "Ich bin Verkäufer, kein Versuchskaninchen – und schon gar nicht das Sondermodell mit Akku.",
    "Kunde Nummer drei will das Sondermodell. Ich brauche Urlaub – oder wenigstens ein Safeword.",
    "Lieferung da. Diesmal nichts, was wir erklären müssen – ich bin fast enttäuscht.",
    "Dessous sortiert. Ich weiß jetzt mehr über Größen als über meine eigene Würde.",
    "Kunde wollte etwas Diskretes. Sein Auto hat jetzt Werbeaufkleber und eine Sonnenbrille.",
    "Spielzeugregale geputzt. Meine Würde liegt hinter dem Sonderangebot und will nicht mehr raus.",
    "Kaffeemaschine läuft. Das ist die einzige Maschine hier, die nicht nach einer Erklärung fragt.",
    "Kundin sucht Geschenk für den Ex. Ich habe ihr die Reklamationsabteilung gezeigt – die ist gut besucht.",
    "Wenn noch einer nach „normalen Sachen“ fragt, zeige ich ihm den Staubsauger. Der saugt wenigstens.",
    "Ich bin fürs Lager zuständig, nicht für Erklärungen, warum das Ding summt und dabei lächelt.",
    "Schaufenster leuchtet. Ich leuchte auch – aber nur vor Stress und leichtem Neid.",
    "Können wir die Preisauszeichnung ändern? „Überraschung“ ist kein Preis, das ist ein Versprechen.",
    "Lieferung angenommen. Der Fahrer hat gegrinst. Ich will nicht wissen, was er eingepackt hat.",
    "Kunde wollte nur die Verpackung. Ich habe ihm eine Tüte gegeben – und diskret die Tür.",
    "Pflegeprodukte alle. Die Kunden sehen aus, als hätten sie mehr als nur Feuchtigkeit nötig.",
    "Lager gezählt. Dann habe ich mich mitgezählt und aufgehört, als es interessant wurde.",
    "Neonröhre flackert. Ich flackere auch. Wir passen zusammen – wenigstens etwas hier.",
    "Ein Paar wollte Beratung. Ich habe „viel Spaß“ gesagt und bin hinter die Theke – da ist es sicherer.",
    "Sonderwünsche sind okay. Sonderwünsche mit Akku und App sind ein Fall für die Buchhaltung.",
    "Neuer Katalog da. Auf Seite 12 ist ein Bild von mir. Ich klage – wegen unerlaubter Ganzkörperansicht.",
    "Wir brauchen mehr Dessous. Oder weniger Kunden mit sehr klaren Vorstellungen und sehr wenig Geduld.",
    "Kasse stimmt. Bis auf den Teil, den ich nicht erklären kann – und den Teil, der mich angelächelt hat.",
    "Regale nach Farbe sortiert. Jetzt findet niemand mehr etwas, aber es sieht verdammt gut aus.",
    "Kunde fragte, ob das Spielzeug oder Sportgerät ist. Ich sagte ja – und habe die Anleitung versteckt.",
    "Pause. Falls jemand nach dem Sondermodell fragt: Ich bin im Lager. Für immer. Mit Safeword.",
    "Lieferung da, diesmal ohne Zusatzpaket. Ich bin fast enttäuscht – oder erleichtert.",
    "Reklamation bearbeitet. Der Kunde auch. Jetzt haben wir beide einen Gutschein und keine Erklärung.",
    "Kunden sind heute entspannt. Das macht mich nervös – normalerweise wollen sie danach etwas.",
    "Ich bin nicht zynisch. Ich arbeite nur im Einzelhandel mit sehr viel Haut und sehr wenig Privatsphäre.",
    "Der Staubsauger heißt jetzt Bernds Rache. Er saugt alles außer meine Probleme und die Kundschaft.",
    "Kasse abgeschlossen. Schlüssel weg. Das ist auch eine Art Sonderangebot – ohne Rückgaberecht.",
    "Schild „Bitte nicht anfassen“ gilt nicht für mich. Ich muss das Zeug ja einräumen – und manchmal erklären.",
    "Kundin will diskretes Gerät. Ich habe ihr den Nachbarn empfohlen. Der wohnt nebenan und ist sehr diskret.",
    "Weihnachtsdeko da. Ja, Dezember. Ich habe einen Kalender – und einen Wunschzettel mit Kündigung."
  ];
  var BERND_WENIG_GLEIT = [
    "Chef, Gleitmittel leer. Ich kann nicht zaubern – und will es auch nicht ohne Gleitmittel.",
    "Gleitmittel: null. Bernd: kurz davor, die Theke zu verlassen.",
    "Ohne Gleitmittel wird das hier eine trockene Angelegenheit – im schlechten Sinn.",
    "Letzte Flasche weg. Ein Kunde nennt es Investition in die Zukunft; ich nenne es leere Regale.",
    "Leeres Gleitmittelregal fotografiert. Es ist jetzt Kunst – und das einzige feuchte Exponat hier."
  ];
  var BERND_GENERVT = [
    "Meine Laune ist ein Sonderangebot: reduziert, angefasst und nicht erstattungsfähig.",
    "Ich brauche Urlaub. Nicht den ich-starre-hinter-die-Theke-Urlaub, sondern echten mit Bett und ohne Kunden.",
    "Wenn noch ein Kunde klingelt, klingele ich zurück – aber nicht an der Tür.",
    "Drei Wunder erlebt. Kein Trinkgeld, keine Pause, kein Safeword.",
    "Ich bin nicht müde. Ich bin nur sehr lange wach und sehr kurz davor."
  ];
  var BERND_FILM = [
    "Chef, ich habe den Film gesehen. Zweimal. Beim zweiten Mal wusste ich, was passiert. Es hat nicht geholfen.",
    "Die Kritik sagt „mutig“. Ich sage „teuer“. Wir meinen dasselbe.",
    "Ich habe die Requisiten gezählt. Zwei fehlen, drei sind schwanger. Ich frage nicht.",
    "Der Star will eine Limousine. Wir haben einen Kombi und einen sehr überzeugenden Fahrer: mich.",
    "Ich habe das Drehbuch gelesen. Es endet wie unser Lager: offen.",
    "Wenn die Kritiker uns „Bordellkino“ nennen, soll ich dann klagen oder Tantiemen verlangen?",
    "Am Set riecht es wie im Lager. Nur mit mehr Selbstbewusstsein.",
    "Der Regisseur sagt, der Film sei „eine Reise“. Ich hoffe, sie endet in der Kasse."
  ];
  var BERND_LEITER = [
    "Ich bin jetzt Leiter. Das bedeutet, ich darf entscheiden – und niemand darf widersprechen. Ich widerspreche mir trotzdem.",
    "Meine erste Amtshandlung: ein Schild. „Bernd.“ Zweite Amtshandlung: ein zweites Schild. „Nicht Bernd.“",
    "Neue Verkaufsstrategie: alles, was blinkt, ist ein Set. Niemand versteht sie. Ich auch nicht. Das macht sie stark.",
    "Als Leiter habe ich eine Vision: weniger Arbeit für mich, mehr Umsatz für uns, mehr Schuld für andere.",
    "Ich habe die Regale neu geordnet. Nach Gefühl. Jetzt findet niemand etwas, aber alle reden darüber.",
    "Chef, ich habe jetzt ein Büro. Es ist die Abstellkammer, aber die Tür schließt. Das ist mehr, als ich je hatte.",
    "Ich habe eine Fortbildung gemacht. Sie hieß „Führen lernen“. Ich habe sie geleitet und mich durchfallen lassen.",
    "Leiter des Sexshops. Endlich ein Titel, der erklärt, warum ich so aussehe."
  ];
  var BERND_KUNDEN = [
    "Kunden unzufrieden. Ich auch. Wir könnten eine Selbsthilfegruppe aufmachen – mit Getränken und diskreter Tür.",
    "Eine Beschwerde nach der anderen. Bald habe ich ein Album voll – und einen Verlagsvertrag.",
    "Alle wollen nur reden. Ich verkaufe hier keine Therapie – außer vielleicht mit Batterien.",
    "Kundenzufriedenheit ist ein dehnbarer Begriff. Wie die meisten hier.",
    "Beschwerdeformular voll. Soll ich ein zweites Regal dafür aufstellen oder gleich ein Bett?"
  ];

  /* ---------------------------------------------------------------- Stufen */
  var STUFEN = [
    { nr: 1, name: "Straßenarbeit", kosten: 0, faktor: 1.5,
      text: "Ein Laternenpfahl, eine Decke und große Träume – die erste Kundschaft kommt, wenn das Licht rot genug ist." },
    { nr: 2, name: "Erste eigene Adresse", kosten: 500, faktor: 1.72,
      text: "Aus der Straßenecke wird eine Adresse. Eine kleine private Unterkunft ist deine erste eigene Tür – Zimmer und Betten richtest du erst danach ein." },
    { nr: 3, name: "Erste eigene Geschäftsräume", kosten: 21500, faktor: 1.94,
      text: "Schaufenster, Neonherz, Kopierer. Die Nachbarschaft nennt es „Studio“, die Kundschaft „endlich diskret“." },
    { nr: 4, name: "Kleines Freudenhaus", kosten: 300000, faktor: 2.16,
      text: "Drei Zimmer, ein Wartebereich und ein Staubsauger, der mehr Saugkraft hat als die meisten Gäste." },
    { nr: 5, name: "Größeres Etablissement", kosten: 2500000, faktor: 2.38,
      text: "Bar, Musik, Kaffeemaschine. Die Kaffeemaschine ist der einzige Star, der nicht nach Trinkgeld fragt." },
    { nr: 6, name: "Mehrstöckiges Rotlichtgebäude", kosten: 25000000, faktor: 2.6,
      text: "Aufzug, Etagenklingel, Sicherheitsdienst. Der Aufzug fährt jetzt rund um die Uhr – meistens mit Begleitung." },
    { nr: 7, name: "Luxus-Freudenhaus", kosten: 250000000, faktor: 2.82,
      text: "Marmor, Samt und ein Pissoir mit Beleuchtung. Der Hausmeister weint vor Glück – oder weil er putzen muss." },
    { nr: 8, name: "Großes Stundenhotel", kosten: 3000000000, faktor: 3.04,
      text: "Zimmerkarten, Zimmerservice und Zimmer mit Aussicht auf den Parkplatz. Mehr Romantik geht immer." },
    { nr: 9, name: "Luxushotel in der Großstadt", kosten: 40000000000, faktor: 3.26,
      text: "Die Skyline kennt euren Namen. Der Concierge kennt ihn schon lange – und die Zimmernummer dazu." },
    { nr: 10, name: "Internationales Luxusimperium", kosten: 600000000000, faktor: 3.48,
      text: "Von der Straße an die Börse. Die erste Laterne steht jetzt im Foyer – als Mahnmal für gute Haltung." }
  ];

  /* ------------------------------------------------------------ Gebäude
     Kein künstliches Fortschrittslevel: Der Betrieb wächst über echte
     Immobilien. Jedes Gebäude hat eine feste Raumzahl, eigene Bereiche und
     einen eigenen Einkommensfaktor. Die Faktoren und Kaufpreise entsprechen
     der bisherigen Wirtschaftsleiter, damit alte Spielstände und Preise
     erhalten bleiben. */
  var GEBAEUDE = [
    { id: "klein", name: "Kleine private Unterkunft", kurz: "Private Unterkunft", kosten: 150, faktor: 1.72,
      maxRaeume: 4, stufe: 2, bild: 1, bereiche: [],
      text: "Eine kleine private Unterkunft mit einem Flur und Platz für vier Räume. Erst wenn du hier Zimmer einrichtest, werden Betten und Arbeitsplätze daraus – ein ganzes Bordell ist das noch nicht." },
    { id: "geschaeftshaus", name: "Geschäftshaus", kurz: "Geschäftshaus", kosten: 21500, faktor: 1.94,
      maxRaeume: 8, stufe: 3, bild: 1, bereiche: ["buero"],
      text: "Ein richtiges Geschäftshaus mit Schaufensterfront und Platz für acht Räume. Hier lässt sich ein Büro einrichten – die Voraussetzung für Verwaltung, Sexshop und weitere Geschäfte." },
    { id: "freudenhaus", name: "Freudenhaus", kurz: "Freudenhaus", kosten: 300000, faktor: 2.16,
      maxRaeume: 12, stufe: 4, bild: 2, bereiche: ["buero", "fotostudio"],
      text: "Ein Freudenhaus mit zwölf Räumen und Platz für ein Fotostudio. Hier entstehen die ersten richtigen Aufnahmen und die Basis für ROSA Pictures." },
    { id: "etablissement", name: "Etablissement", kurz: "Etablissement", kosten: 2500000, faktor: 2.38,
      maxRaeume: 18, stufe: 5, bild: 2, bereiche: ["buero", "fotostudio", "filmstudio"],
      text: "Ein Etablissement mit achtzehn Räumen und einem eigenen Filmstudio. Mit Kamera, Licht und Kulisse werden aus Aufnahmen richtige Filmproduktionen." },
    { id: "rotlichtgebaeude", name: "Mehrstöckiges Rotlichtgebäude", kurz: "Rotlichtgebäude", kosten: 25000000, faktor: 2.60,
      maxRaeume: 26, stufe: 6, bild: 2, bereiche: ["buero", "fotostudio", "filmstudio", "gastraum"],
      text: "Mehrere Etagen, Aufzug und ein eigener Gastraum mit Bar. Hier können Gäste bleiben, feiern und mehr ausgeben – und das Personal hat endlich Platz." },
    { id: "luxus-freudenhaus", name: "Luxus-Freudenhaus", kurz: "Luxus-Freudenhaus", kosten: 250000000, faktor: 2.82,
      maxRaeume: 34, stufe: 7, bild: 3, bereiche: ["buero", "fotostudio", "filmstudio", "gastraum", "hotel"],
      text: "Marmor, Samt und ein eigener Hotelbereich mit Gästezimmern. Wer hier arbeitet, braucht keine Ausreden mehr – nur noch einen freien Termin." },
    { id: "stundenhotel", name: "Großes Stundenhotel", kurz: "Stundenhotel", kosten: 2000000000, faktor: 3.04,
      maxRaeume: 44, stufe: 8, bild: 3, bereiche: ["buero", "fotostudio", "filmstudio", "gastraum", "hotel"],
      programm: "Zimmerservice", programmText: "Der Gästeabend läuft ohne Pause zwischen den Runden.",
      text: "Ein großes Stundenhotel mit 44 Räumen, Zimmerservice und eigenem Hotelbereich. Die Gäste kommen für eine Nacht und bleiben für die Rechnung." },
    { id: "luxushotel", name: "Luxushotel in der Großstadt", kurz: "Luxushotel", kosten: 12000000000, faktor: 3.26,
      maxRaeume: 56, stufe: 9, bild: 3, bereiche: ["buero", "fotostudio", "filmstudio", "gastraum", "hotel"],
      programm: "Concierge", programmText: "Jeden Abend ist mindestens ein VIP-Gast dabei.",
      text: "Ein Luxushotel mit 56 Räumen, Concierge und Blick auf die Skyline. Die Zimmernummer kennt hier jeder, den Namen nur die Kasse." },
    { id: "imperium", name: "Internationales Luxusimperium", kurz: "Luxusimperium", kosten: 80000000000, faktor: 3.48,
      maxRaeume: 72, stufe: 10, bild: 3, bereiche: ["buero", "fotostudio", "filmstudio", "gastraum", "hotel"],
      programm: "Weltempfang", programmText: "Jeden Abend kommt ein Stargast mit doppeltem Honorar und zwei Wünschen, wenn dein Team beide abdeckt.",
      text: "Das internationale Luxusimperium mit 72 Räumen und allen Bereichen. Die erste Laterne steht im Foyer – als Mahnmal für gute Haltung." }
  ];

  /* Funktionsräume brauchen einen echten Bauplatz im Gebäude. */
  var ANLAGEN = [
    { id: "buero", name: "Büro", kurz: "Büro", icon: "🗂️", kosten: 500,
      text: "Ein Schreibtisch, ein Aktenschrank und eine Tür, die schließt. Ab hier wird aus dem Betrieb ein Unternehmen.",
      wirkung: "Verwaltung: Bernd kann den Sexshop übernehmen, Büro-Personal und Verwaltungsausstattung werden verfügbar." },
    { id: "fotostudio", name: "Fotostudio", kurz: "Fotostudio", icon: "📸", kosten: 8000,
      text: "Weiße Wand, weiches Licht, ein Stativ mit Kamera. Hier entstehen die ersten richtigen Aufnahmen.",
      wirkung: "ROSA Pictures & Studioausstattung: Kamera, Licht und Requisiten werden verfügbar." },
    { id: "filmstudio", name: "Filmstudio", kurz: "Filmstudio", icon: "🎬", kosten: 40000,
      text: "Kulisse, Scheinwerfer und ein Schnittplatz. Hier werden aus Aufnahmen Filme.",
      wirkung: "Filmproduktionen: Drehs, Kulisse, Schnitt und Werbung werden verfügbar." },
    { id: "gastraum", name: "Gastraum & Bar", kurz: "Gastraum", icon: "🍸", kosten: 25000,
      text: "Eine Theke, ein paar Sitzgruppen und eine Musikbox, die nie leise genug ist.",
      wirkung: "Gastraum: Bar- und Servicepersonal sowie VIP- und Lounge-Ausbau werden verfügbar." },
    { id: "hotel", name: "Hotelbereich", kurz: "Hotelbereich", icon: "🛎️", kosten: 250000,
      text: "Eigene Gästezimmer mit frischer Bettwäsche und einem Empfang, der alles sieht und nichts sagt.",
      wirkung: "Hotelbetrieb: Hotelpersonal, Wäscherei und Chauffeur-Service werden verfügbar." }
  ];

  /* Vor dem ersten Gebäude steht der Spieler auf der Straße. Dieser Zustand
     ist kein kaufbares Gebäude, sondern die Startstufe ohne Zimmer und Betten. */
  var STRASSE = {
    id: "", name: "Noch kein eigenes Gebäude", kurz: "Straße · kein Gebäude", kosten: 0, faktor: 1,
    maxRaeume: 0, stufe: 1, bild: 0, bereiche: [],
    text: "Du arbeitest noch auf der Straße: kein eigenes Gebäude, keine Zimmer, keine Betten. Verdiene Geld, kaufe im Sexshop ein und sichere dir zuerst eine kleine private Unterkunft."
  };

  function gebaeudeDef(id) {
    for (var i = 0; i < GEBAEUDE.length; i++) if (GEBAEUDE[i].id === id) return GEBAEUDE[i];
    return null;
  }
  function gebaeudeIdAusStufe(nr) {
    var alt = Math.min(10, Math.max(1, ganz(nr) || 1));
    var karte = { 1: "klein", 2: "klein", 3: "geschaeftshaus", 4: "freudenhaus",
      5: "etablissement", 6: "rotlichtgebaeude", 7: "luxus-freudenhaus",
      8: "stundenhotel", 9: "luxushotel", 10: "imperium" };
    return karte[alt] || "klein";
  }
  function gebaeudeIndex(s) {
    if (s && (s.gebaeude === "" || s.gebaeude === null || s.gebaeude === "strasse")) return -1;
    var id = s && typeof s.gebaeude === "string" ? s.gebaeude : "";
    for (var i = 0; i < GEBAEUDE.length; i++) if (GEBAEUDE[i].id === id) return i;
    var altId = gebaeudeIdAusStufe(s && s.stufe);
    for (i = 0; i < GEBAEUDE.length; i++) if (GEBAEUDE[i].id === altId) return i;
    return 0;
  }
  function gebaeudeAktuell(s) {
    var i = gebaeudeIndex(s);
    return i < 0 ? STRASSE : GEBAEUDE[i];
  }
  function gebaeudeNaechste(s) {
    return GEBAEUDE[gebaeudeIndex(s) + 1] || null;
  }
  function gebaeudeNaechsteMit(s, art) {
    for (var i = gebaeudeIndex(s) + 1; i < GEBAEUDE.length; i++) {
      if (GEBAEUDE[i].bereiche.indexOf(art) >= 0) return GEBAEUDE[i];
    }
    return null;
  }
  function gebaeudeBietet(s, art) {
    var g = gebaeudeAktuell(s);
    return !!g && g.bereiche.indexOf(art) >= 0;
  }
  function anlageDef(id) {
    for (var i = 0; i < ANLAGEN.length; i++) if (ANLAGEN[i].id === id) return ANLAGEN[i];
    return null;
  }
  function anlageGebaut(s, id) {
    return !!(s && s.anlagen && s.anlagen[id]);
  }
  function anlagenAnzahl(s) {
    var n = 0;
    for (var i = 0; i < ANLAGEN.length; i++) if (anlageGebaut(s, ANLAGEN[i].id)) n++;
    return n;
  }
  function maxRaeume(s) {
    var g = gebaeudeAktuell(s);
    var basis = g ? g.maxRaeume : 4;
    var gebaut = Math.max(0, ganz(s && s.zimmer)) + anlagenAnzahl(s);
    /* Alte Spielstände mit mehr Räumen behalten ihren Bestand. */
    return Math.max(basis, gebaut);
  }
  function freieBauplaetze(s) {
    return Math.max(0, maxRaeume(s) - Math.max(0, ganz(s && s.zimmer)) - anlagenAnzahl(s));
  }
  function anlageFehlt(s, id) {
    var def = anlageDef(id), fehlt = [];
    if (!def) return ["Unbekannter Raum"];
    if (anlageGebaut(s, id)) return fehlt;
    if (!gebaeudeBietet(s, id)) {
      var naechste = gebaeudeNaechsteMit(s, id);
      fehlt.push(naechste ? "Gebäude mit " + def.name + " (" + naechste.name + ")" : "Gebäude mit " + def.name);
    }
    if (freieBauplaetze(s) < 1) fehlt.push("freier Bauplatz (" + maxRaeume(s) + " Räume belegt)");
    return fehlt;
  }
  function anlageKaufen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = anlageDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (anlageGebaut(s, id)) return { ok: false, grund: "gekauft", name: def.name };
    var fehlt = anlageFehlt(s, id);
    if (fehlt.length) return { ok: false, grund: "bedingung", fehlt: fehlt, name: def.name };
    if (s.geld + 1e-9 < def.kosten) return { ok: false, grund: "geld", preis: def.kosten, name: def.name };
    s.geld -= def.kosten;
    s.gesamtAusgaben += def.kosten;
    if (!s.anlagen) s.anlagen = {};
    s.anlagen[id] = true;
    chronik(s, def.name + " eingerichtet (−" + def.kosten + " €). " + def.wirkung, t);
    erfolgePruefen(s, t);
    return { ok: true, preis: def.kosten, name: def.name, id: id, wirkung: def.wirkung };
  }
  function gebaeudeKaufen(s, jetzt, zielId) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var jetztIdx = gebaeudeIndex(s), naechste = GEBAEUDE[jetztIdx + 1] || null;
    if (!naechste) return { ok: false, grund: "max" };
    var ziel = zielId ? gebaeudeDef(zielId) : naechste;
    if (!ziel) return { ok: false, grund: "unbekannt" };
    var zielIdx = GEBAEUDE.indexOf(ziel);
    if (zielIdx <= jetztIdx) return { ok: false, grund: "besitz", name: ziel.name };
    if (zielIdx !== jetztIdx + 1) return { ok: false, grund: "reihenfolge", name: naechste.name };
    if (s.geld + 1e-9 < ziel.kosten) return { ok: false, grund: "geld", preis: ziel.kosten, name: ziel.name };
    s.geld -= ziel.kosten;
    s.gesamtAusgaben += ziel.kosten;
    s.gebaeude = ziel.id;
    s.stufe = ziel.stufe;
    var aufgefuellt = bettenAuffuellen(s);
    chronik(s, "Neues Gebäude bezogen: " + ziel.name + " (−" + ziel.kosten + " €). " +
      ziel.maxRaeume + " Räume Platz, neue Bereiche inklusive.", t);
    erfolgePruefen(s, t);
    return { ok: true, preis: ziel.kosten, gebaeude: ziel.id, name: ziel.name,
      maxRaeume: ziel.maxRaeume, plaetze: personalKapazitaet(s), aufgefuellt: aufgefuellt };
  }

  /* -------------------------------------------------------------- Personal */
  /* preis = erster Mitarbeiter, stunde = Euro je Spielstunde und Kopf,
     wuchs = Preissteigerung je weiterem Kopf, ab = nötige Stufe. */
  var PERSONAL = [
    { id: "mia", name: "Mia", rolle: "Praktikantin", preis: 200, stunde: 27.2, wuchs: 1.33, ab: 1,
      text: "Macht den ersten Kaffee, den ersten Eindruck und den ersten Kunden so heiß, dass er freiwillig mehr zahlt." },
    { id: "ruby", name: "Ruby", rolle: "Hostess", preis: 500, stunde: 136, wuchs: 1.33, ab: 1,
      text: "Hat zwei Händchen: eins für Stammkunden, das andere fürs Trinkgeld. Und manchmal noch ganz andere Talente!" },
    { id: "bea", name: "Bea", rolle: "Studioleitung", preis: 3000, stunde: 748, wuchs: 1.34, ab: 2,
      text: "Hat das ganze Gehoppel im Blick und weiß, wer hier wem auf die Sprünge helfen muss!" },
    { id: "kevin", name: "Kevin", rolle: "Türsteher", preis: 12000, stunde: 2992, wuchs: 1.34, ab: 2,
      text: "Lässt keinen rein, der nicht ordentlich steht – und meint damit ausdrücklich die Tür!" },
    { id: "krueger", name: "Frau Krüger", rolle: "Buchhaltung", preis: 60000, stunde: 16320, wuchs: 1.35, ab: 3,
      text: "Findet jede Quittung. Selbst die für Dinge, von denen der Chef behauptet, sie wären nie passiert!" },
    { id: "ali", name: "Ali", rolle: "Chauffeur", preis: 560000, stunde: 108800, wuchs: 1.35, ab: 3,
      text: "Fährt die Gäste spazieren, bis sie wieder geradeaus gucken können. Der Auspuff bleibt dabei heiß!" },
    { id: "bohne", name: "Dr. Bohne", rolle: "Anwalt", preis: 4e+06, stunde: 952000, wuchs: 1.36, ab: 4,
      text: "Wenn etwas bricht, wird nicht geheult, sondern abgerechnet. Auch ein gebrochener Lümmel braucht schließlich Rechtsbeistand!" },
    { id: "steffi", name: "Steffi", rolle: "Marketing", preis: 3.2e+07, stunde: 8.16e+06, wuchs: 1.36, ab: 5,
      text: "Macht aus zwei großen Argumenten eine Marke und aus jedem roten Fenster einen Hingucker!" },
    { id: "conny", name: "Conny", rolle: "Hotelmanagerin", preis: 5.4e+08, stunde: 1.224e+08, wuchs: 1.37, ab: 6,
      text: "Checkt Gäste ein, Beschwerden aus und sorgt dafür, dass nachts keiner vor lauter Bettenmangel auf dem Teppich landet!" },
    { id: "glanz", name: "Agentur Glanz", rolle: "PR", preis: 1.08e+10, stunde: 2.72e+09, wuchs: 1.37, ab: 7,
      text: "Macht aus jedem diskreten Termin eine Schlagzeile – und aus jedem Skandal eine neue Zielgruppe." },
    { id: "guenther", name: "Günther", rolle: "Immobilienhai", preis: 3e+11, stunde: 6.8e+10, wuchs: 1.38, ab: 8,
      text: "Kauft Häuser, bevor sie gebaut sind – und die Straße davor gleich mit. Hauptsache, die Betten quietschen nicht." },
    { id: "family", name: "Family Office", rolle: "Vermögensverwaltung", preis: 8e+12, stunde: 1.904e+12, wuchs: 1.38, ab: 9,
      text: "Verwaltet das Geld so diskret, dass selbst der Chef nicht mehr weiß, in welcher Schublade es liegt – oder mit wem." },
    { id: "concierge", name: "Jet-Set-Concierge", rolle: "Concierge", preis: 4.4e+14, stunde: 1.088e+14, wuchs: 1.39, ab: 10,
      text: "Bucht Suite, Jet und Alibi – und sorgt dafür, dass die Bettwäsche schneller gewechselt ist als die Geschichte." },
    { id: "filz", name: "Dr. Filz", rolle: "Lobbyist", preis: 2.2e+16, stunde: 5.44e+15, wuchs: 1.39, ab: 10,
      text: "Macht aus jedem Bordellbesuch eine Betriebsausgabe und aus jedem Finanzamt einen Stammkunden." }
  ];

  /* -------------------------------------------------- Mitarbeiter-Ausbildung */
  var LEVEL_MAX = 10;
  var LEVEL_PROZENT = 0.16; /* je Level über 1; Level 10 = ×2,44 */
  var LEVEL_KOSTEN_FAKTOR = 0.55;
  var LEVEL_KOSTEN_WACHSTUM = 1.72;

  /* Jeder Mitarbeitertyp ist eine kleine Crew. Level und Ausbildung gelten für
     alle Köpfe dieses Typs – so bleiben alte Spielstände mit „×3 Mia“ gültig. */
  var PERSONAL_PROFILE = {
    mia: { geschlecht: "w", avatar: "☕", spezialName: "Kaffee-Kick", spezialArt: "trinkgeld", wunschKategorien: ["Gleitmittel", "Scherzartikel"],
      spezialWert: 0.007, spezialText: "Riecht den Kunden, bevor er klingelt – und den Kaffee, bevor er fertig ist." },
    ruby: { geschlecht: "w", avatar: "💋", spezialName: "Stammkunden-Zauber", spezialArt: "trinkgeld", wunschKategorien: ["Kostüme & Dessous", "Paarspielzeug"],
      spezialWert: 0.009, spezialText: "Kennt die Lieblingsgetränke, die Lieblingsräume und die Namen, die keiner sagen darf." },
    bea: { geschlecht: "w", avatar: "🎧", spezialName: "Studio-Takt", spezialArt: "kundenFaktor", wunschKategorien: ["Vibratoren", "Dildos & Spezialmodelle"],
      spezialWert: 0.0025, spezialText: "Hört jedes Kichern im Flur und weiß sofort, welches Zimmer mehr Personal braucht." },
    kevin: { geschlecht: "m", avatar: "💪", spezialName: "Türsteher-Autorität", spezialArt: "aktion", wunschKategorien: ["BDSM & Fesselzubehör", "Handschellen & Leder"],
      spezialWert: 0.006, spezialText: "Sagt „nein“ mit einer Stimme, die selbst die Getränkekarte respektiert." },
    krueger: { geschlecht: "w", avatar: "🧾", spezialName: "Quittungs-Magie", spezialArt: "einkommen", wunschKategorien: ["Sonderanfertigungen & Luxus", "Pflege & Hygiene"],
      spezialWert: 0.006, spezialText: "Findet in jeder Rechnung noch eine Zeile, die sich steuerlich lohnt. Und in jedem Gast eine Ausrede." },
    ali: { geschlecht: "m", avatar: "🚕", spezialName: "Nachtfahrplan", spezialArt: "cooldown", wunschKategorien: ["Massage & Massagestifte", "Gleitmittel"],
      spezialWert: 0.005, spezialText: "Kennt jede Abkürzung, jeden Hintereingang und jede Ausrede, die schneller ans Ziel kommt." },
    bohne: { geschlecht: "m", avatar: "⚖️", spezialName: "Paragraphen-Charme", spezialArt: "wunsch", wunschKategorien: ["Sonderanfertigungen & Luxus", "Fetisch & Rollenspiel"],
      spezialWert: 0.006, spezialText: "Verwandelt einen Kundenwunsch in einen Vertrag – mit Kleingedrucktem und diskretem Deckblatt." },
    steffi: { geschlecht: "w", avatar: "📣", spezialName: "Reichweiten-Rausch", spezialArt: "wunschChance", wunschKategorien: ["Kostüme & Dessous", "Scherzartikel"],
      spezialWert: 0.004, spezialText: "Macht aus einem Gerücht eine Kampagne und aus einer Kampagne einen neuen Stammkunden." },
    conny: { geschlecht: "w", avatar: "🏨", spezialName: "Gäste-Flüsterin", spezialArt: "kunden", wunschKategorien: ["Pflege & Hygiene", "Massage & Massagestifte"],
      spezialWert: 0.018, spezialText: "Checkt Beschwerden aus, bevor sie einchecken – und Wünsche, bevor sie ausgesprochen sind." },
    glanz: { geschlecht: "n", avatar: "✨", spezialName: "Skandal-Glanz", spezialArt: "event", wunschKategorien: ["Fetisch & Rollenspiel", "Kostüme & Dessous"],
      spezialWert: 0.008, spezialText: "Macht aus jedem peinlichen Moment eine Schlagzeile und aus jeder Schlagzeile eine Zielgruppe." },
    guenther: { geschlecht: "m", avatar: "🏢", spezialName: "Immobilien-Druck", spezialArt: "einkommen", wunschKategorien: ["Sonderanfertigungen & Luxus", "BDSM & Fesselzubehör"],
      spezialWert: 0.007, spezialText: "Kauft die Straße, bevor die Laterne weiß, dass sie rot leuchten soll." },
    family: { geschlecht: "n", avatar: "💼", spezialName: "Diskretions-Dividende", spezialArt: "einkommen", wunschKategorien: ["Paarspielzeug", "Sonderanfertigungen & Luxus"],
      spezialWert: 0.008, spezialText: "Verwaltet Geld so diskret, dass selbst die Steuererklärung rot wird – vor Neugier." },
    concierge: { geschlecht: "m", avatar: "🛎️", spezialName: "Jetlag-Trick", spezialArt: "cooldown", wunschKategorien: ["Massage & Massagestifte", "Sonderanfertigungen & Luxus"],
      spezialWert: 0.006, spezialText: "Bucht Suite, Jet und Alibi – und ist schneller zurück als die Bettwäsche trocken." },
    filz: { geschlecht: "m", avatar: "🤝", spezialName: "Lobby-Kunst", spezialArt: "wunsch", wunschKategorien: ["Fetisch & Rollenspiel", "Scherzartikel"],
      spezialWert: 0.008, spezialText: "Macht aus einem Kundenwunsch eine Betriebsausgabe und aus dem Finanzamt einen Stammgast." }
  };

  var KOERPER_UPGRADES = {
    w: [
      { id: "zahn", name: "Zahnkosmetik", ab: 2, kosten: 0.30,
        effekt: { wunsch: 0.03, kunden: 0.15, kundenFaktor: 0.01 },
        text: "Ein Lächeln, das mehr öffnet als die Tür. Die Zahnfee bekommt Provision, der Kunde erstmal einen Termin." },
      { id: "brust", name: "Brustvergrößerung", ab: 3, kosten: 0.55,
        effekt: { trinkgeld: 0.05, kunden: 0.2 },
        text: "Zwei Argumente mehr im Beratungsgespräch. Die Kundschaft schaut jetzt wenigstens in die Augen – meistens." },
      { id: "beauty", name: "Beauty-Behandlung", ab: 3, kosten: 0.45,
        effekt: { kunden: 0.25, laune: 0.15, kundenFaktor: 0.01 },
        text: "Gesicht wie ein Feiertag, Laune wie ein verlängertes Wochenende. Der Spiegel fragt schon nach Autogrammen." },
      { id: "styling", name: "Luxus-Styling", ab: 5, kosten: 1.1, selten: true,
        effekt: { einkommen: 0.05, trinkgeld: 0.03 },
        text: "Von „auch dabei“ zu „wer ist das?“ – der Stundenlohn merkt es zuerst, der Teppich bekommt einen roten Läufer." }
    ],
    m: [
      { id: "enthaarung", name: "Rücken- & Körperenthaarung", ab: 2, kosten: 0.30,
        effekt: { wunsch: 0.03, kunden: 0.15, kundenFaktor: 0.01 },
        text: "Rücken frei, Hemd offen, Ausrede weg. Der Kunde weiß nicht, ob er buchen oder staunen soll." },
      { id: "fitness", name: "Fitnessprogramm", ab: 3, kosten: 0.55,
        effekt: { einkommen: 0.04, aktion: 0.03 },
        text: "Drei Sätze mehr Ausdauer und ein Bizeps, der die Rechnung mitunterschreibt. Der Hantel fällt es leichter." },
      { id: "intim", name: "Intim-Wellness", ab: 3, kosten: 0.45,
        effekt: { kunden: 0.25, trinkgeld: 0.03, kundenFaktor: 0.01 },
        text: "Diskret gepflegt, humorvoll entspannt. Die Zufriedenheit kommt freiwillig – und bleibt zum Frühstück." },
      { id: "styling", name: "Luxus-Styling", ab: 5, kosten: 1.1, selten: true,
        effekt: { trinkgeld: 0.04, wunsch: 0.03, kundenFaktor: 0.01 },
        text: "Der Anzug sitzt, das Grinsen auch. Trinkgeld nennt man jetzt „Anerkennung“ und die Rechnung „Investition“." }
    ],
    n: [
      { id: "zahn", name: "Zahnkosmetik", ab: 2, kosten: 0.30,
        effekt: { wunsch: 0.025, kunden: 0.15 },
        text: "Ein Lächeln für die Akte. Die Kunden unterschreiben jetzt freiwillig – zumindest fast." },
      { id: "beauty", name: "Beauty-Behandlung", ab: 3, kosten: 0.45,
        effekt: { kunden: 0.2, laune: 0.15 },
        text: "Frische Haut, frische Ausstrahlung, frische Ausreden. Der Empfang riecht plötzlich nach Erfolg." },
      { id: "styling", name: "Luxus-Styling", ab: 5, kosten: 1.1, selten: true,
        effekt: { einkommen: 0.05, trinkgeld: 0.02 },
        text: "Ein Auftritt wie eine Pressemitteilung: teuer, glänzend und mit einer Pointe im letzten Absatz." },
      { id: "aura", name: "Executive-Aura", ab: 6, kosten: 1.35, selten: true,
        effekt: { kunden: 0.2, wunsch: 0.025 },
        text: "Betritt den Raum und die Krawatten richten sich von selbst. Die Kasse nickt anerkennend." }
    ]
  };

  var TRAINING_UPGRADES = [
    { id: "verkauf", name: "Verkaufstraining", ab: 2, kosten: 0.35,
      effekt: { wunsch: 0.05 },
      text: "Aus „Vielleicht“ wird „Mit Gleitgel?“ – den Rest erledigt die Rechnung, hoffentlich ohne Rückfragen." },
    { id: "ausdauer", name: "Ausdauertraining", ab: 3, kosten: 0.55,
      effekt: { aktion: 0.05, cooldown: 0.02 },
      text: "Mehr Energie pro Schicht, weniger Gähnen im Spiegel. Der Cooldown merkt es, die Matratze auch." },
    { id: "charme", name: "Charme-Kurs", ab: 2, kosten: 0.40,
      effekt: { trinkgeld: 0.05 },
      text: "Drei Komplimente, ein Zwinkern, ein Trinkgeld. Der Rest ist Charakter – oder ein sehr gutes Seminar." },
    { id: "spezial", name: "Spezialausbildung", ab: 4, kosten: 0.85, selten: true,
      effekt: { wunschChance: 0.06, wunsch: 0.02 },
      text: "Wenn der Kunde etwas will, das nicht im Regal steht, holt sie es aus der zweiten Schublade. Diskret." },
    { id: "marketing", name: "Marketingkurs", ab: 3, kosten: 0.60,
      effekt: { kundenFaktor: 0.02, wunschChance: 0.02 },
      text: "Mehr Laufkundschaft, mehr Wünsche, mehr Leute, die angeblich nur die Aussicht wollten." },
    { id: "verhandlung", name: "Verhandlungstraining", ab: 4, kosten: 0.80,
      effekt: { wunsch: 0.06, einkommen: 0.015 },
      text: "Preis hoch, Stimme tief, Handschlag fest. Der Kunde nennt es Service, die Bilanz nennt es Fortbildung." }
  ];

  function personalProfil(id) {
    return PERSONAL_PROFILE[id] || { geschlecht: "n", avatar: "★", spezialName: "Allrounder",
      spezialArt: "einkommen", spezialWert: 0.005, spezialText: "Kann alles ein bisschen – und das sehr überzeugend." };
  }

  var PERSONAL_ARTEN = {
    trinkgeld: { label: "Trinkgeld", prozent: true },
    aktion: { label: "Aktionserlös", prozent: true },
    wunsch: { label: "Wunscherlös", prozent: true },
    cooldown: { label: "Abklingzeit", prozent: true, minus: true },
    wunschChance: { label: "Wunschchance", prozent: true },
    kundenFaktor: { label: "Kundenfaktor", prozent: true },
    einkommen: { label: "Stundenlohn", prozent: true },
    event: { label: "Ereignisgeld", prozent: true },
    kunden: { label: "Kundenzufriedenheit", prozent: false },
    laune: { label: "Laune pro Aktion", prozent: false }
  };

  function personalProzentText(x) {
    var n = zahl(x, 0) * 100;
    if (Math.abs(n) < 0.005) return "0 %";
    var digits = Math.abs(n) >= 100 ? 0 : (Math.abs(n) >= 0.1 ? 1 : 2);
    return n.toFixed(digits).replace(".", ",") + " %";
  }

  function personalZahlText(x) {
    var n = zahl(x, 0);
    if (Math.abs(n) < 0.0005) return "0";
    var digits = Math.abs(n) < 1 ? 3 : 2;
    return n.toFixed(digits).replace(".", ",");
  }

  function personalSpezialWertText(profil, wert) {
    var art = PERSONAL_ARTEN[profil && profil.spezialArt] ||
      { label: "Bonus", prozent: true };
    var zahlWert = zahl(wert, 0);
    var vz = zahlWert > 0 ? (art.minus ? "−" : "+") : "";
    var wertText = art.prozent ? personalProzentText(zahlWert) : personalZahlText(zahlWert);
    return vz + wertText + " " + art.label;
  }

  /* Aktueller Spezialwert und der Wert beim nächsten Level. Die Wirkung gilt
     je Kopf; koepfe liefert zusätzlich die Summe für die ganze Crew. */
  function personalSpezialInfo(p, lvl, koepfe) {
    var profil = personalProfil(p && p.id);
    var level = personalLevelSauber(lvl);
    var kopf = Math.max(0, Math.floor(typeof koepfe === "number" ? koepfe : 1));
    var aktuell = profil.spezialWert * Math.max(0, level - 1);
    var naechste = level < LEVEL_MAX ? profil.spezialWert * level : null;
    return {
      name: profil.spezialName,
      text: profil.spezialText,
      art: profil.spezialArt,
      aktuell: aktuell,
      naechste: naechste,
      aktuellText: personalSpezialWertText(profil, aktuell),
      naechsteText: naechste === null ? "" : personalSpezialWertText(profil, naechste),
      aktuellGesamtText: personalSpezialWertText(profil, aktuell * kopf),
      naechsteGesamtText: naechste === null ? "" : personalSpezialWertText(profil, naechste * kopf)
    };
  }

  /* ---------------------------------------------------- Wunsch-Matching */
  /* Jeder Mitarbeitertyp hat zwei Wunschkategorien. Wer im Dienst ist,
     erhöht den Erlös passender Wünsche und zieht solche Wünsche etwas
     häufiger an. Der Bonus gilt je Kopf. */
  var WUNSCH_MATCH_PRO_KOPF = 0.012;
  var WUNSCH_MATCH_PRO_LEVEL = 0.003;
  var WUNSCH_MATCH_MAX = 0.25;
  var WUNSCH_MATCH_ZUG = 0.06;
  var WUNSCH_MATCH_ZUG_LEVEL = 0.01;
  var WUNSCH_MATCH_ZUG_MAX = 0.60;

  function personalMatchKategorien(id) {
    var profil = personalProfil(id);
    if (!profil || !profil.wunschKategorien) return [];
    return profil.wunschKategorien;
  }

  function personalMatchProKopf(lvl) {
    return WUNSCH_MATCH_PRO_KOPF + WUNSCH_MATCH_PRO_LEVEL * (personalLevelSauber(lvl) - 1);
  }

  function personalMatchZugProKopf(lvl) {
    return WUNSCH_MATCH_ZUG + WUNSCH_MATCH_ZUG_LEVEL * (personalLevelSauber(lvl) - 1);
  }

  function personalMatchInfo(s, p) {
    var lvl = personalLevelWert(s, p && p.id);
    var koepfe = personalKopfZahl(s, p);
    var proKopf = personalMatchProKopf(lvl);
    var naechsteProKopf = lvl < LEVEL_MAX ? personalMatchProKopf(lvl + 1) : null;
    var zugProKopf = personalMatchZugProKopf(lvl);
    var zugGesamt = Math.min(WUNSCH_MATCH_ZUG_MAX, zugProKopf * koepfe);
    return {
      kategorien: personalMatchKategorien(p && p.id),
      level: lvl,
      koepfe: koepfe,
      proKopf: proKopf,
      gesamt: proKopf * koepfe,
      naechsteProKopf: naechsteProKopf,
      naechsteGesamt: naechsteProKopf === null ? null : naechsteProKopf * koepfe,
      zugProKopf: zugProKopf,
      zugGesamt: zugGesamt,
      proKopfText: personalProzentText(proKopf),
      gesamtText: personalProzentText(proKopf * koepfe),
      naechsteProKopfText: naechsteProKopf === null ? "" : personalProzentText(naechsteProKopf),
      naechsteGesamtText: naechsteProKopf === null ? "" : personalProzentText(naechsteProKopf * koepfe),
      zugProKopfText: personalProzentText(zugProKopf),
      zugGesamtText: personalProzentText(zugGesamt)
    };
  }

  function kopieUpgrade(u) {
    var k = {};
    for (var key in u) if (Object.prototype.hasOwnProperty.call(u, key)) k[key] = u[key];
    return k;
  }

  function personalUpgradeDefs(p) {
    var profil = personalProfil(p && p.id);
    var roh = KOERPER_UPGRADES[profil.geschlecht] || KOERPER_UPGRADES.n;
    var liste = [], i, k;
    for (i = 0; i < roh.length; i++) {
      k = kopieUpgrade(roh[i]);
      k.gruppe = "Körper & Styling";
      liste.push(k);
    }
    for (i = 0; i < TRAINING_UPGRADES.length; i++) {
      k = kopieUpgrade(TRAINING_UPGRADES[i]);
      k.gruppe = "Training & Verkauf";
      liste.push(k);
    }
    return liste;
  }

  function personalUpgradeDef(p, id) {
    var liste = personalUpgradeDefs(p);
    for (var i = 0; i < liste.length; i++) if (liste[i].id === id) return liste[i];
    return null;
  }

  function personalLevelSauber(x) {
    return begrenze(Math.floor(zahl(x, 1)), 1, LEVEL_MAX);
  }

  function personalLevelWert(s, id) {
    return personalLevelSauber(s && s.personalLevel ? s.personalLevel[id] : 1);
  }

  function personalUpgradeGekauft(s, id, upgradeId) {
    return !!(s && s.personalUpgrades && s.personalUpgrades[id] &&
      s.personalUpgrades[id][upgradeId]);
  }

  function personalUpgradeAnzahl(s, p) {
    var liste = personalUpgradeDefs(p), n = 0;
    for (var i = 0; i < liste.length; i++) if (personalUpgradeGekauft(s, p.id, liste[i].id)) n++;
    return n;
  }

  var PERSONAL_BONI_KEYS = ["einkommen", "aktion", "wunsch", "trinkgeld", "cooldown",
    "kunden", "laune", "wunschChance", "kundenFaktor", "event"];

  function leerePersonalBoni() {
    var b = {};
    for (var i = 0; i < PERSONAL_BONI_KEYS.length; i++) b[PERSONAL_BONI_KEYS[i]] = 0;
    return b;
  }

  function addPersonalEffekt(b, e, faktor) {
    if (!e) return;
    for (var i = 0; i < PERSONAL_BONI_KEYS.length; i++) {
      var key = PERSONAL_BONI_KEYS[i];
      if (e[key]) b[key] += zahl(e[key], 0) * faktor;
    }
  }

  /* Boni eines einzelnen Mitarbeitertyps. Der Einkommensbonus wird direkt im
     Stundenlohn verrechnet, alle anderen Werte sammelt personalBoni global. */
  function personalBoniFuer(s, p, stufe) {
    var b = leerePersonalBoni();
    if (!p) return b;
    var lvl = typeof stufe === "number" ? personalLevelSauber(stufe) : personalLevelWert(s, p.id);
    var profil = personalProfil(p.id);
    if (lvl > 1 && typeof b[profil.spezialArt] === "number" && profil.spezialWert) {
      b[profil.spezialArt] += profil.spezialWert * (lvl - 1);
    }
    var liste = personalUpgradeDefs(p);
    for (var i = 0; i < liste.length; i++) {
      if (!personalUpgradeGekauft(s, p.id, liste[i].id)) continue;
      addPersonalEffekt(b, liste[i].effekt, 1);
    }
    b.einkommen = Math.min(0.40, b.einkommen);
    return b;
  }

  function personalBoni(s) {
    var o = leerePersonalBoni(), i, k;
    for (i = 0; i < PERSONAL.length; i++) {
      var p = PERSONAL[i];
      var koepfe = ganz(s && s.personal && s.personal[p.id]);
      if (koepfe < 1) continue;
      var b = personalBoniFuer(s, p);
      for (k = 0; k < PERSONAL_BONI_KEYS.length; k++) {
        var key = PERSONAL_BONI_KEYS[k];
        if (key !== "einkommen") o[key] += b[key] * koepfe;
      }
    }
    var cb = charakterBoni(s);
    for (k = 0; k < PERSONAL_BONI_KEYS.length; k++) {
      var ck = PERSONAL_BONI_KEYS[k];
      if (ck !== "einkommen") o[ck] += cb[ck];
    }
    o.aktion = Math.min(0.30, o.aktion);
    o.wunsch = Math.min(0.30, o.wunsch);
    o.trinkgeld = Math.min(0.30, o.trinkgeld);
    o.cooldown = Math.min(0.20, o.cooldown);
    o.kunden = Math.min(2.0, o.kunden);
    o.laune = Math.min(1.5, o.laune);
    o.wunschChance = Math.min(0.18, o.wunschChance);
    o.kundenFaktor = Math.min(0.15, o.kundenFaktor);
    o.event = Math.min(0.30, o.event);
    return o;
  }

  function personalStunde(s, p, stufe) {
    if (!p) return 0;
    var lvl = typeof stufe === "number" ? personalLevelSauber(stufe) : personalLevelWert(s, p.id);
    var b = personalBoniFuer(s, p, lvl);
    var levelFaktor = 1 + LEVEL_PROZENT * (lvl - 1);
    return runde(p.stunde * levelFaktor * (1 + b.einkommen));
  }

  function personalKopfZahl(s, p) {
    return ganz(s && s.personal && s.personal[p && p.id]);
  }

  /* Was ein neuer Kopf an Ausbildung mitbringt, muss beim Einstellen bezahlt
     werden. Sonst könnte man billig einen Rohling holen und ihm Level und
     Upgrades der bereits bezahlten Crew schenken. */
  function personalLevelEinzelkosten(p, lvl) {
    return p.preis * LEVEL_KOSTEN_FAKTOR * Math.pow(LEVEL_KOSTEN_WACHSTUM, lvl - 1);
  }

  function personalUpgradeEinzelkosten(p, u) {
    return p.preis * zahl(u.kosten, 0.5);
  }

  function personalLevelGesamtkosten(p, lvl) {
    var summe = 0;
    for (var l = 1; l < lvl; l++) summe += personalLevelEinzelkosten(p, l);
    return summe;
  }

  function personalEinarbeitungKosten(s, p) {
    if (!p || !s || personalKopfZahl(s, p) < 1) return 0;
    var summe = personalLevelGesamtkosten(p, personalLevelWert(s, p.id));
    var liste = personalUpgradeDefs(p);
    for (var i = 0; i < liste.length; i++) {
      if (personalUpgradeGekauft(s, p.id, liste[i].id)) summe += personalUpgradeEinzelkosten(p, liste[i]);
    }
    return runde(summe);
  }

  function personalLevelKosten(s, p) {
    if (!p) return 0;
    var lvl = personalLevelWert(s, p.id);
    if (lvl >= LEVEL_MAX) return 0;
    return runde(personalLevelEinzelkosten(p, lvl) * personalKopfZahl(s, p));
  }

  function personalUpgradeKosten(s, p, u) {
    if (!p || !u) return 0;
    return runde(personalUpgradeEinzelkosten(p, u) * personalKopfZahl(s, p));
  }

  function personalLevelKaufen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var p = personalDef(id);
    if (!p) return { ok: false, grund: "unbekannt" };
    if (ganz(s.personal && s.personal[id]) < 1) return { ok: false, grund: "kein-personal" };
    if (!s.personalLevel) s.personalLevel = {};
    var lvl = personalLevelWert(s, id);
    if (lvl >= LEVEL_MAX) return { ok: false, grund: "max" };
    var koepfe = personalKopfZahl(s, p);
    var preis = personalLevelKosten(s, p);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.personalLevel[id] = lvl + 1;
    chronik(s, "Ausbildung: " + p.name + " erreicht Level " + (lvl + 1) +
      (koepfe > 1 ? " für " + koepfe + " Köpfe" : "") + " (−" + preis + " €)", t);
    erfolgePruefen(s, t);
    return { ok: true, level: lvl + 1, preis: preis, koepfe: koepfe, stunde: personalStunde(s, p) };
  }

  function personalUpgradeKaufen(s, id, upgradeId, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var p = personalDef(id);
    if (!p) return { ok: false, grund: "unbekannt" };
    if (ganz(s.personal && s.personal[id]) < 1) return { ok: false, grund: "kein-personal" };
    var u = personalUpgradeDef(p, upgradeId);
    if (!u) return { ok: false, grund: "unbekannt" };
    if (personalUpgradeGekauft(s, id, u.id)) return { ok: false, grund: "gekauft", name: u.name };
    var lvl = personalLevelWert(s, id);
    if (lvl < u.ab) return { ok: false, grund: "level", ab: u.ab, name: u.name };
    var koepfe = personalKopfZahl(s, p);
    var preis = personalUpgradeKosten(s, p, u);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis, name: u.name };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    if (!s.personalUpgrades) s.personalUpgrades = {};
    if (!s.personalUpgrades[id]) s.personalUpgrades[id] = {};
    s.personalUpgrades[id][u.id] = true;
    chronik(s, "Weiterbildung: " + p.name + " – " + u.name +
      (koepfe > 1 ? " für " + koepfe + " Köpfe" : "") + " (−" + preis + " €)", t);
    erfolgePruefen(s, t);
    return { ok: true, preis: preis, name: u.name, koepfe: koepfe, stunde: personalStunde(s, p) };
  }

  function personalEffektWorte(u) {
    var e = u && u.effekt ? u.effekt : {}, teile = [];
    function dez(x) { return String(Math.round(zahl(x, 0) * 10) / 10).replace(".", ","); }
    if (e.einkommen) teile.push("+" + prozentText(e.einkommen) + " Stundenlohn");
    if (e.aktion) teile.push("+" + prozentText(e.aktion) + " Aktionserlös");
    if (e.wunsch) teile.push("+" + prozentText(e.wunsch) + " Wunscherlös");
    if (e.trinkgeld) teile.push("+" + prozentText(e.trinkgeld) + " Trinkgeld");
    if (e.cooldown) teile.push("−" + prozentText(e.cooldown) + " Abklingzeit");
    if (e.kunden) teile.push("+" + dez(e.kunden) + " Kundenzufriedenheit");
    if (e.laune) teile.push("+" + dez(e.laune) + " Laune pro Aktion");
    if (e.wunschChance) teile.push("+" + prozentText(e.wunschChance) + " Wunschchance");
    if (e.kundenFaktor) teile.push("+" + prozentText(e.kundenFaktor) + " Kundenfaktor");
    if (e.event) teile.push("+" + prozentText(e.event) + " Ereignisgeld");
    return teile.length ? teile.join(" · ") : "Nur Selbstbewusstsein";
  }

  /* -------------------------------------------------------------- Upgrades */
  var UPGRADES = [
    { id: "tafel", name: "Reklametafel", art: "einnahme", faktor: 1.06, preis: 250, ab: 1,
      text: "Ein Schild an der Laterne: diskret, aber mit Pfeil. Wer ihn übersieht, ist blind oder verheiratet." },
    { id: "ausstattung", name: "Bessere Ausstattung", art: "einnahme", faktor: 1.08, preis: 900, ab: 1,
      text: "Frische Bezüge, weiche Decke, ein Spiegel ohne Sprung – und ein Kopfkissen, das nicht nach dem letzten Gast fragt." },
    { id: "kalender", name: "Terminkalender", art: "tempo", faktor: 0.94, preis: 1500, ab: 1,
      text: "Doppelbuchungen werden weniger. Die Wartezeit auch – und die Ausrede „Ich war nur kurz Luft holen“." },
    { id: "eingang", name: "Zweiter Eingang", art: "einnahme", faktor: 1.1, preis: 24000, ab: 2, bed: {},
      text: "Zwei Türen, zwei Wege – einer für die Kundschaft, einer für die, die nicht gesehen werden wollen." },
    { id: "blatt", name: "Werbung im Lokalblatt", art: "einnahme", faktor: 1.12, preis: 80000, ab: 2, bed: {},
      text: "Vier Zeilen, ein Foto vom Hinterkopf, erstaunlich viele Anrufe. Die Redaktion fragt nicht, was „Massage“ bedeutet." },
    { id: "reinigung", name: "Reinigungspersonal", art: "einnahme", faktor: 1.08, preis: 180000, ab: 3, bed: { gebaeude: 1 },
      text: "Riecht nach Zitrone statt nach Entscheidungen – und hat schon Dinge gesehen, die bleiben im Keller." },
    { id: "sicherheit", name: "Sicherheitsdienst", art: "einnahme", faktor: 1.1, preis: 360000, ab: 3, bed: { gebaeude: 1 },
      text: "Zwei kräftige Kollegen und ein Funkgerät. Sie lassen niemanden rein, der nicht ordentlich steht – die Tür bleibt trotzdem zu." },
    { id: "buchhaltung", name: "Automatische Buchhaltung", art: "offline", faktor: 1.1, stunden: 1,
      preis: 600000, ab: 3, bed: { buero: true },
      text: "Zählt weiter, während niemand hinsieht – und findet es völlig normal, dass Betten mehr Umsatz machen als Betten." },
    { id: "raeume", name: "Größere Räumlichkeiten", art: "einnahme", faktor: 1.14, preis: 1.6e+06, ab: 4, bed: { gebaeude: 2 },
      text: "Mehr Zimmer heißt mehr Umsatz, mehr Flure – und mehr Gelegenheiten, sich zu verlaufen." },
    { id: "marketing", name: "Professionelles Marketing", art: "einnahme", faktor: 1.16, preis: 4.8e+06, ab: 4, bed: { gebaeude: 2 },
      text: "Zielgruppe, Reichweite und rote Zahlen nur in der Bilanz. Der Rest ist Fleisch." },
    { id: "kapazitaet", name: "Kundenkapazität verdoppelt", art: "einnahme", faktor: 1.2, preis: 1.6e+07, ab: 5, bed: { gebaeude: 3 },
      text: "Statt Wartezimmer jetzt Wartebereich mit Sitzsack und Bildschirm. Wer länger wartet, bekommt mehr Fantasie." },
    { id: "etage", name: "Zusätzliche Etage", art: "einnahme", faktor: 1.12, preis: 6e+07, ab: 5, bed: { gebaeude: 3 },
      text: "Eine Treppe mehr, ein Aufzug weniger. Beschwerden: zwei – beide aus dem Treppenhaus." },
    { id: "organisation", name: "Bessere Organisation", art: "tempo", faktor: 0.94, preis: 8e+07, ab: 6, bed: { gebaeude: 4 },
      text: "Schichtplan aus der Cloud. Der Kalender hat jetzt einen Kalender – und der hat schon einen Termin mit dir." },
    { id: "neon", name: "Neonfassade", art: "einnahme", faktor: 1.14, preis: 2.5e+08, ab: 6, bed: { gebaeude: 4 },
      text: "Von drei Autobahnen aus sichtbar. Die Nachbarn haben aufgehört zu zählen, aber nicht aufzuhören." },
    { id: "vip", name: "VIP-Bereich", art: "einnahme", faktor: 1.2, preis: 1e+09, ab: 7, bed: { gastraum: true },
      text: "Samt, Sekt und eine Tür, die nur nach oben aufgeht. Unten bleibt, wer nicht diskret genug war." },
    { id: "waescherei", name: "Eigene Wäscherei", art: "einnahme", faktor: 1.08, preis: 3e+09, ab: 7, bed: { hotel: true },
      text: "Drei Maschinen, ein Trockner und ein Mitarbeiter mit starkem Rücken. Was da rauskommt, ist wieder sauber – offiziell." },
    { id: "chauffeur", name: "Chauffeur-Service", art: "einnahme", faktor: 1.16, preis: 9e+09, ab: 8, bed: { hotel: true },
      text: "Abholung an der Haustür, Rückweg ohne Umwege, Scheiben undurchsichtig. Der Chauffeur sieht nichts, der Gast alles." },
    { id: "interieur", name: "Designer-Interieur", art: "einnahme", faktor: 1.2, preis: 2.5e+10, ab: 8, bed: { gebaeude: 6 },
      text: "Alles in Roségold. Sogar der Aschenbecher hat einen Namen – und der ist teurer als dein erster Kunde." },
    { id: "pr", name: "Eigene PR-Abteilung", art: "einnahme", faktor: 1.24, preis: 6e+10, ab: 9, bed: { gebaeude: 7 },
      text: "Schreibt die Schlagzeilen selbst, bevor es jemand anders tut. Aus „Skandal“ wird „Szene“, aus „Sexshop“ ein „Wohlfühlort“." },
    { id: "lounge", name: "Luxus-Lounge", art: "tempo", faktor: 0.92, preis: 1.2e+11, ab: 9, bed: { gastraum: true },
      text: "Wer wartet, wartet jetzt auf einer Ledercouch mit Blick auf die Stadt – und auf die, die schon drinnen sind." },
    { id: "buchung", name: "Globales Buchungssystem", art: "offline", faktor: 1.12, stunden: 1,
      preis: 2.5e+11, ab: 10, bed: { gebaeude: 8 },
      text: "Bucht rund um die Uhr, in jeder Zeitzone, ohne ein einziges Telefonat. Die Bettkante kennt keine Feiertage." },
    { id: "jet", name: "Privatjet-Flotte", art: "einnahme", faktor: 1.32, preis: 5e+11, ab: 10, bed: { gebaeude: 8 },
      text: "Zwei Jets, eine Crew, sehr viele rote Koffer. Keiner fragt, was drin ist – nur, ob es warm bleibt." },
    { id: "steuern", name: "Steueroptimierung Deluxe", art: "einnahme", faktor: 1.28, preis: 1.2e+12, ab: 10, bed: { gebaeude: 8 },
      text: "Der Firmensitz ist jetzt ein Briefkasten mit Meerblick. Das Finanzamt schickt Postkarten." },
    { id: "regalflaeche", name: "Zusätzliche Regalfläche", art: "lager", plaetze: 6, preis: 2400, ab: 2, bed: { sexshop: true },
      text: "Zwei Meter mehr Regal, sechs Flaschen mehr Luft. Bernd hat endlich Platz für seine Würde – fast." },
    { id: "vitrine", name: "Beleuchtete Produktvitrine", art: "fach", plaetze: 16, preis: 65000, ab: 3, bed: { sexshop: true },
      text: "Sechzehn zusätzliche Lagerfächer mit eigenem Licht. Jedes Spielzeug bekommt einen Spot. Die Kundschaft bleibt stehen, die Kasse klingelt öfter." },
    { id: "tresen", name: "Verkaufstresen „Rosa Kasse“", art: "verkauf", faktor: 1.12, preis: 3200, ab: 2, bed: { sexshop: true },
      text: "Eine Theke statt einer Kiste, ein Kartenleser statt eines Schuhkartons. Bernd zählt jetzt, statt zu schätzen." },
    { id: "schaufenster", name: "Schaufenster mit Neonherz", art: "verkauf", faktor: 1.18, preis: 210000, ab: 4, bed: { sexshop: true },
      text: "Von der Straße sieht man nur Herz, Licht und Andeutungen. Das reicht für eine Fußgängerzone." },
    { id: "kassensystem", name: "Kassensystem mit Treueprogramm", art: "verkauf", faktor: 1.22, preis: 1.2e8, ab: 6, bed: { sexshop: true },
      text: "Jeder Einkauf wird erfasst, jeder Stammkunde erkannt, jeder Rabatt berechnet. Bernd hat jetzt eine PIN." },
    { id: "studio-kamera", name: "Studio-Kamera „Rosa 4K“", art: "studio", qualitaet: 4, preis: 12000, ab: 2, bed: { fotostudio: true },
      text: "Eine echte Kamera statt Handy auf Stativ. Der Autofokus findet jetzt auch Gesichter, nicht nur Haut." },
    { id: "studio-licht", name: "Dauerlicht mit Warmton", art: "studio", qualitaet: 5, einnahme: 1.08, preis: 48000, ab: 3, bed: { fotostudio: true },
      text: "Kein Schatten mehr an der Wand, kein Rotstich auf der Haut. Nur der Kameramann schwitzt weiter." },
    { id: "studio-kulisse", name: "Kulissenbau „Zimmer ohne Nachbarn“", art: "studio", qualitaet: 3, dauer: 0.9,
      preis: 260000, ab: 3, bed: { filmstudio: true },
      text: "Wand, Bett, Fenster – alles gebaut, nichts quietscht. Die Nachbarn haben endlich Ruhe, das Publikum nicht." },
    { id: "studio-schnitt", name: "Schnittplatz mit Übergängen", art: "studio", qualitaet: 2, einnahme: 1.15,
      preis: 2.4e6, ab: 4, bed: { filmstudio: true },
      text: "Blende, Überblendung, harter Schnitt. Am Ende sieht es aus, als hätte jemand einen Plan gehabt." },
    { id: "studio-werbung", name: "Filmplakat & Werbetrailer", art: "studio", einnahme: 1.25, kosten: 1.05,
      preis: 4e7, ab: 5, bed: { filmstudio: true },
      text: "Ein Plakat mit Silhouette und ein Trailer mit Bass. Die Nachbarschaft kennt den Titel auswendig." }
  ];

  /* ------------------------------------------------------------- Erfolge */
  var ERFOLGE = [
    { id: "erstes-geld", name: "Erste Einnahme", bonus: 0.007,
      text: "Die ersten 20 € sind verdient – ehrlicher als sie aussehen und feuchter als erwartet.",
      pruef: function (s) { return s.gesamtEinnahmen >= 20; } },
    { id: "hundert", name: "Der erste Hunni", bonus: 0.007,
      text: "100 € auf dem Konto. Die Laterne ist jetzt Stammgast und kennt deinen Namen.",
      pruef: function (s) { return s.gesamtEinnahmen >= 100; } },
    { id: "erste-kraft", name: "Erste Mitarbeiterin", bonus: 0.0105,
      text: "Zum ersten Mal verdient jemand anderes das Geld mit – hoffentlich nicht nur mit dem Mund.",
      pruef: function (s) { return anzahlPersonal(s) >= 1; } },
    { id: "team-10", name: "Zehn Leute", bonus: 0.0105,
      text: "Ein Team, ein Dienstplan, ein Kaffeeautomat. Und keiner fragt mehr, warum die Tür so oft quietscht.",
      pruef: function (s) { return anzahlPersonal(s) >= 10; } },
    { id: "team-50", name: "Fünfzig Leute", bonus: 0.0175,
      text: "Die Personalabteilung ist jetzt größer als das erste Zimmer – und das erste Zimmer hat schon viel gesehen.",
      pruef: function (s) { return anzahlPersonal(s) >= 50; } },
    { id: "stufe-3", name: "Eigene Räume", bonus: 0.0105,
      text: "Ein Schaufenster mit Neonherz. Kein Umweg mehr über die Straße, nur noch über den Hintereingang.",
      pruef: function (s) { return anlageGebaut(s, "buero") && sexshopBesitz(s); } },
    { id: "stufe-5", name: "Etablissement", bonus: 0.014,
      text: "Mit Bar. Die Bar war teurer als das Gebäude – und die Gäste bleiben länger als die Rechnung.",
      pruef: function (s) { return anlageGebaut(s, "gastraum"); } },
    { id: "stufe-7", name: "Luxus", bonus: 0.0175,
      text: "Marmor im Flur. Der Hausmeister trägt jetzt Handschuhe – nicht nur wegen der Fingerabdrücke.",
      pruef: function (s) { return gebaeudeIndex(s) >= 5; } },
    { id: "stufe-10", name: "Weltimperium", bonus: 0.028,
      text: "Die Laterne aus dem kleinen Haus steht im Foyer unter Denkmalschutz. Sie hat mehr gesehen als der Architekt.",
      pruef: function (s) { return gebaeudeIndex(s) >= 8; } },
    { id: "million", name: "Millionär", bonus: 0.014,
      text: "Eine Million Einnahmen. Die Bank fragt nicht mehr, woher – sie fragt nur noch, ob sie mitmachen darf.",
      pruef: function (s) { return s.gesamtEinnahmen >= 1e6; } },
    { id: "milliarde", name: "Milliardär", bonus: 0.0175,
      text: "Eine Milliarde. Der Steuerberater hat jetzt einen Steuerberater – und beide haben ein Alibi.",
      pruef: function (s) { return s.gesamtEinnahmen >= 1e9; } },
    { id: "billion", name: "Billionär", bonus: 0.021,
      text: "Eine Billion. Das Finanzamt schickt Grußkarten, der Prüfer kommt freiwillig.",
      pruef: function (s) { return s.gesamtEinnahmen >= 1e12; } },
    { id: "billiarde", name: "Billiardär", bonus: 0.0245,
      text: "Zahlen mit 16 Stellen. Die Buchhaltung nennt es „Montag“ – der Rest nennt es „feucht“.",
      pruef: function (s) { return s.gesamtEinnahmen >= 1e15; } },
    { id: "klicks-100", name: "100 Handgriffe", bonus: 0.007,
      text: "Einhundertmal selbst angepackt. Die Hände erinnern sich – der Rücken schreibt Beschwerde.",
      pruef: function (s) { return s.klicks >= 100; } },
    { id: "klicks-400", name: "400 Handgriffe", bonus: 0.0105,
      text: "Vierhundertmal selbst angepackt. Langsam übernimmt das Personal – hoffentlich mit beiden Händen.",
      pruef: function (s) { return s.klicks >= 400; } },
    { id: "standorte-5", name: "Fünf Standorte", bonus: 0.0175,
      text: "Fünf Städte, fünf Neonherzen, eine Rechnung. Die Betten sind alle schon bezogen.",
      pruef: function (s) { return s.standorte >= 5; } },
    { id: "standorte-25", name: "Fünfundzwanzig Standorte", bonus: 0.021,
      text: "Die Karte im Büro braucht eine zweite Karte – und die zweite Karte einen diskreten Standort.",
      pruef: function (s) { return s.standorte >= 25; } },
    { id: "upgrades-10", name: "Zehn Verbesserungen", bonus: 0.014,
      text: "Zehnmal nachgerüstet. Der Handwerker kennt den Weg blind – und den Hinterausgang auch.",
      pruef: function (s) { return anzahlUpgrades(s) >= 10; } },
    { id: "upgrades-alle", name: "Alles ausgebaut", bonus: 0.0175,
      text: "Keine einzige Baustelle mehr. Unheimlich – aber die Betten quietschen noch.",
      pruef: function (s) { return anzahlUpgrades(s) >= UPGRADES.length; } },
    { id: "kondome-100", name: "Großeinkauf", bonus: 0.007,
      text: "Hundert Kondome gekauft. Der Großhandel grüßt freundlich und fragt nicht nach dem Wetter.",
      pruef: function (s) { return s.kondomeGekauft >= 100; } },
    { id: "lager-voll", name: "Regal-Symmetrie", bonus: 0.006,
      text: "Alle vier Regale sind gut gefüllt. Bernd nickt anerkennend, einmal – dann muss er wieder stapeln.",
      pruef: function (s) { return lagerVoll(s); } },
    { id: "laune-90", name: "Bernds guter Tag", bonus: 0.006,
      text: "Bernd pfeift. Das ist entweder gute Laune oder ein Hilferuf aus dem Lager.",
      pruef: function (s) { return zahl(s.laune, 0) >= 90; } },
    { id: "film-erster", name: "Erste Premiere", bonus: 0.007,
      text: "Der erste Film ist im Kasten – und die Nachbarn fragen, ob das ein Dokumentarfilm war.",
      pruef: function (s) { return filmArchivAnzahl(s) >= 1; } },
    { id: "film-fuenf", name: "Kleine Filmfirma", bonus: 0.0105,
      text: "Fünf Filme im Archiv. Das Wohnzimmer heißt jetzt „Studio“ und der Flur „Postproduktion“.",
      pruef: function (s) { return filmArchivAnzahl(s) >= 5; } },
    { id: "film-ruf", name: "Guter Ruf", bonus: 0.014,
      text: "ROSA Pictures hat einen Ruf. Sogar einen, den man aussprechen kann.",
      pruef: function (s) { return filmRuf(s) >= 75; } },
    { id: "film-million", name: "Film-Million", bonus: 0.0175,
      text: "Eine Million aus dem Filmgeschäft. Bernd will jetzt Executive Producer werden.",
      pruef: function (s) { return filmGesamtEinnahmen(s) >= 1e6; } }
  ];
  var ERFOLG_BONUS = {};
  for (var e = 0; e < ERFOLGE.length; e++) ERFOLG_BONUS[ERFOLGE[e].id] = ERFOLGE[e].bonus;

  /* ------------------------------------------------------------- Ereignisse */
  /* ------------------------------------------------------------- Ereignisse
     Jedes Ereignis hat eine Kennung (gegen Wiederholungen), einen Zweig
     (bordell / laden / film / chef) und eine Mindeststufe. Ereignisse mit
     "wahl" verlangen eine Entscheidung; erst die Wahl hat Folgen. */
  var EREIGNISSE = [
    /* ---------------------------------------------------- Haus & Straße */
    { id: "b01", art: "bordell", ab: 1, text: "Ein Kunde beschwert sich, die Matratze sei durchgelegen. Er meint das wörtlich: Er ist durchgefallen und saß beim Abendbrot der Familie darunter.", laune: -3, kunden: 1 },
    { id: "b02", art: "bordell", ab: 1, text: "Zwei Kunden erkennen sich als Kollegen aus der Buchhaltung. Beide wollen „nur die Zahlen prüfen“. Die Zahlen sind eindeutig.", laune: 1, kunden: 3 },
    { id: "b03", art: "bordell", ab: 1, text: "Ein Stammgast bringt seine Mutter mit. Sie will nur schauen, ob es ihm gut geht. Er ist 54 und wohnt noch bei ihr.", laune: -4, kunden: -1 },
    { id: "b04", art: "bordell", ab: 1, text: "Die Polizei klingelt wegen Lärm. Der Beamte lässt sich die Preisliste zeigen – „dienstlich, zur Einordnung“.", laune: -2, kunden: 3 },
    { id: "b05", art: "bordell", ab: 1, text: "Ein Kunde will die Rechnung auf die Firma ausstellen: „Bürobedarf Meier“, Position „Besprechungsraum, halbe Stunde“.", laune: 2, kunden: 1 },
    { id: "b06", art: "bordell", ab: 1, text: "Eine Kundin braucht eine Quittung fürs Finanzamt. Fortbildung. Vier Sterne, sehr praxisnah, mit Übernachtung.", kunden: 2 },
    { id: "b07", art: "bordell", ab: 1, text: "Ein Gast schläft zwei Stunden im Wartezimmer und zahlt trotzdem. Er nennt es „das beste Zimmer, das ich nie gesehen habe“.", laune: 1, kunden: 1 },
    { id: "b08", art: "bordell", ab: 1, text: "Der Wäschelieferant hat sich vertan: 40 Laken in Kindergartengröße. Die Kinder fehlen. Die Größe auch.", laune: -2, kunden: -1 },
    { id: "b09", art: "bordell", ab: 1, text: "Ein Ehepaar bucht getrennt und trifft sich im Flur. Beide sind „geschäftlich hier“. Beide zahlen bar.", laune: -1, kunden: 2 },
    { id: "b10", art: "bordell", ab: 1, text: "Die Klimaanlage fällt aus. Bei 31 Grad wird aus dem Haus eine Sauna mit sehr klaren Preisen.", laune: -4, kunden: -3 },
    { id: "b11", art: "bordell", ab: 1, text: "Ein Gast will das Bett mitnehmen. Er hat einen Kombi und ein Argument: „Ich zahl’s ja.“", laune: 1 },
    { id: "b12", art: "bordell", ab: 1, text: "Der Rauchmelder geht los, weil ein Kunde „nur mal kurz“ eine Kerze angemacht hat. Die Feuerwehr kommt. Der Kunde auch.", laune: -2, kunden: 1 },
    { id: "b13", art: "bordell", ab: 1, text: "Zwei Kolleginnen streiten um die letzte Kundschaft. Sie klären es mit Schere, Stein, Papier – und sehr laut.", laune: -3, kunden: -1 },
    { id: "b14", art: "bordell", ab: 1, text: "Der Nachbar gegenüber hat ein Teleskop. Er sagt, er schaue Sterne. Die Sterne sind fensterförmig.", ruf: -2, kunden: 1 },
    { id: "b15", art: "bordell", ab: 1, text: "Ein Kegelclub kommt „nur auf ein Bier“. Nach zwei Stunden kennt jeder jeden und niemand mehr seinen Namen.", laune: -3, kunden: 4 },
    { id: "b16", art: "bordell", ab: 1, text: "Ein Gast bezahlt mit dem Gutschein der Konkurrenz. Bernd nimmt ihn an – aus Respekt vor der Frechheit.", laune: 2, kunden: 1 },
    { id: "b17", art: "bordell", ab: 1, selten: true, text: "Ein Gast lässt sein Handy liegen. Es klingelt. Seine Frau fragt, ob alles in Ordnung ist. Bernd sagt: „Er ist in einer Besprechung.“", laune: 3 },
    { id: "b18", art: "bordell", ab: 1, selten: true, text: "Die Lokalzeitung sucht das „Familienunternehmen des Jahres“. Ihr seid nominiert. Die Konkurrenz ist eine Wurstfabrik.", ruf: 2, kunden: 4 },
    { id: "b19", art: "bordell", ab: 2, text: "Ein Kunde will die Quittung mit dem Vermerk „Wohltätigkeit“. Bernd schreibt „Bildung“ – näher dran.", laune: 1 },
    { id: "b20", art: "bordell", ab: 2, text: "Die neue Aushilfe hat den Preis für „Handarbeit“ als Stundenlohn gelesen und sich beschwert, dass es zu wenig sei.", laune: -2, kunden: 2 },
    { id: "b21", art: "bordell", ab: 3, text: "Ein Gast fragt nach der „Promi-Suite“. Es gibt keine. Bernd führt ihn in die Abstellkammer und sagt: „Promi ist relativ.“", kunden: 2, laune: -1 },
    { id: "b22", art: "bordell", ab: 3, text: "Zwei Stammkunden streiten, wer zuerst da war. Beide waren 1998 da. Beide lügen. Beide zahlen trotzdem.", laune: -1, kunden: 2 },

    /* -------------------------------------------------------- Sexshop */
    { id: "l01", art: "laden", ab: 1, text: "Ein Kunde will ein Produkt umtauschen, das „nicht funktioniert“. Es funktioniert. Er auch.", kunden: 1 },
    { id: "l02", art: "laden", ab: 1, text: "200 Vibratoren in Pink geliefert, bestellt waren 20. Bernd nennt es „mutige Nachfrageforschung“.", bestand: { "vib-pro": 6 }, laune: 2 },
    { id: "l03", art: "laden", ab: 1, text: "Ein Rentner kauft das teuerste Dessous im Laden – für seine Frau. Sie kommt zwei Tage später und kauft es sich selbst zurück.", laune: 2, kunden: 2 },
    { id: "l04", art: "laden", ab: 1, text: "Eine Schulklasse steht vor der Tür. Der Lehrer sagt, sie seien „falsch abgebogen“. Die Klasse bleibt 20 Minuten.", kunden: -2, ruf: -1 },
    { id: "l05", art: "laden", ab: 1, text: "Bernds neues Schaufenster: ein Stuhl, ein Kaktus, ein Schild „Sitzen Sie bequem? Wir auch.“ Drei Leute haben geklingelt.", kunden: 3, laune: 2 },
    { id: "l06", art: "laden", ab: 1, text: "Ein Kunde reklamiert „zu laut“. Das Produkt war eine Augenbinde.", laune: 1, kunden: -1 },
    { id: "l07", art: "laden", ab: 1, text: "Der Lieferant will Vorkasse. Bernd will ein Selfie. Beide sind zufrieden, niemand erklärt warum.", laune: 2 },
    { id: "l08", art: "laden", ab: 1, text: "Ein Kunde möchte Beratung, aber ohne dass jemand mit ihm spricht. Bernd gibt ihm einen Zettel: „Viel Erfolg.“", kunden: -1, laune: 2 },
    { id: "l09", art: "laden", ab: 1, text: "Die Kundenkarte funktioniert endlich. Der erste Kunde will 400 Punkte einlösen – für etwas, das es seit 2019 nicht mehr gibt.", laune: -2, kunden: -2 },
    { id: "l10", art: "laden", ab: 1, text: "Ein Paar kauft „alles, was blinkt“. Zuhause blinkt nur noch die Sicherung.", laune: 1, kunden: 1 },
    { id: "l11", art: "laden", ab: 1, text: "Ein Kunde beschwert sich über die durchsichtige Tüte. Er will Diskretion – und trägt das größte Modell sichtbar zur Kasse.", kunden: 2, laune: -1 },
    { id: "l12", art: "laden", ab: 2, text: "Eine Werbeagentur will den Laden „jünger machen“. Bernd, 51, sagt: „Ich bin der Laden.“", laune: 3, ruf: 1 },
    { id: "l13", art: "laden", ab: 2, text: "Ein Kunde fragt, ob es „auch ohne reden“ geht. Bernd sagt ja. Der Kunde redet 40 Minuten.", laune: -2, kunden: 2 },
    { id: "l14", art: "laden", ab: 2, text: "Ein Lieferant bietet „Restposten aus Insolvenz“ an. Alles originalverpackt, alles riecht nach fremdem Büro.", kunden: 1, laune: -1 },
    { id: "l15", art: "laden", ab: 3, selten: true, text: "Ein Hersteller ruft an: Verwechslung in der Produktion, 300 Artikel sind eigentlich Massagegeräte. Die Kundschaft hat es gemerkt – und ist begeistert.", kunden: 5, laune: 3 },
    { id: "l16", art: "laden", ab: 3, text: "Ein Kunde will das Modell aus der Werbung von 1998. Das Modell arbeitet heute in der Verwaltung.", laune: 2, kunden: -1 },
    { id: "l17", art: "laden", ab: 3, text: "Bernd hat die Preisauszeichnung vereinheitlicht: „ab 3 €, je nach Ausrede“. Zwei Kunden haben mehr bezahlt.", laune: 1, kunden: 2 },

    /* --------------------------------------------------- ROSA Pictures */
    { id: "f01", art: "film", ab: 1, text: "Ein Kritiker nennt euren letzten Film „mutig“. Er meint die Entscheidung, ihn zu produzieren.", ruf: -1, kunden: 2 },
    { id: "f02", art: "film", ab: 1, text: "Der Hauptdarsteller verlangt eine eigene Garderobe. Er hat die letzte benutzt, um darin zu schlafen.", laune: -3 },
    { id: "f03", art: "film", ab: 1, text: "Ein Regisseur will „mehr Wahrheit“, dann „mehr Licht“, dann weniger Budget. Am Ende will er nur seinen Namen größer.", laune: -2, ruf: 1 },
    { id: "f04", art: "film", ab: 1, text: "Die Presseagentur schickt eine Mitteilung über den Film: drei Rechtschreibfehler und der Name der falschen Firma.", ruf: -2, kunden: 1 },
    { id: "f05", art: "film", ab: 1, text: "Ein Kritiker gibt 0 von 5 Sternen und schreibt 4.000 Wörter dazu. Ihr seid berühmt. Berühmt ist nicht beliebt.", ruf: 1, kunden: 3 },
    { id: "f06", art: "film", ab: 1, text: "Das Premierenpublikum besteht aus zwei Leuten und einem Hund. Der Hund bleibt bis zum Abspann.", laune: -2, kunden: -1 },
    { id: "f07", art: "film", ab: 1, text: "Ein Schauspieler erklärt im Interview, der Film sei „eine Metapher auf die Gesellschaft“. Er hat das Drehbuch nicht gelesen.", ruf: 1, laune: 1 },
    { id: "f08", art: "film", ab: 1, text: "Die Requisite ist verschwunden. Sie war das Einzige, was funktioniert hat.", laune: -3 },
    { id: "f09", art: "film", ab: 1, text: "Ein Kritiker schreibt: „Wie ein Besuch im Bordell: teuer, laut, und am Ende will man duschen.“ Ihr nennt das jetzt Werbespruch.", ruf: 2, kunden: 3 },
    { id: "f10", art: "film", ab: 1, text: "Der Kameramann hat vergessen, den Deckel abzunehmen. Der Film heißt jetzt „experimentell“.", ruf: -2, laune: 1 },
    { id: "f11", art: "film", ab: 2, text: "Ein Sponsor will Werbung im Abspann. Sein Produkt ist ein Rasenmäher. Der Film spielt im Bett.", laune: 1, kunden: 1 },
    { id: "f12", art: "film", ab: 2, text: "Die Filmförderung lehnt ab: „zu wenig gesellschaftliche Relevanz“. Ihr reicht denselben Film als Doku ein.", ruf: 1, laune: 1 },
    { id: "f13", art: "film", ab: 2, selten: true, text: "Ein Streamingdienst kauft euren schlechtesten Film als „Beispiel für mutiges Scheitern“. Zahlt gut, nennt keinen Namen.", geldStunden: 6, ruf: -1 },
    { id: "f14", art: "film", ab: 2, selten: true, text: "Ein Gericht entscheidet, euer Film sei „keine Kunst“. Die Steuererklärung freut sich, der Steuerberater schickt Blumen.", geldStunden: 4, ruf: -1 },
    { id: "f15", art: "film", ab: 3, text: "Eine Kritikerin schreibt, der Film habe „die Tiefe eines Parkplatzes, aber deutlich bessere Beleuchtung“. Ihr nehmt das als Kompliment.", laune: 2 },
    { id: "f16", art: "film", ab: 4, text: "Ein Branchenblatt nennt euch „die Bordellbrüder von der Leinwand“. Ihr habt nie Brüder erwähnt. Jetzt will jeder wissen, wer die sind.", ruf: 2, kunden: 4 },

    /* --------------------------------------------- Echte Entscheidungen */
    { id: "c01", art: "chef", ab: 1, text: "Ein Kunde bietet eine Jahres-Flatrate: unbegrenzt, jederzeit, ohne Termin. Er hat das Geld in einem Schuhkarton dabei.",
      wahl: { frage: "Flatrate für einen Stammkunden?",
        optionen: [
          { text: "Annehmen und den Karton nehmen", geldStunden: 14, flag: "flatrate", wirkung: { laune: -5, kunden: -2, ruf: -2 }, folge: "Der Kunde kommt jeden Tag. Auch sonntags. Auch wenn geschlossen ist. Er hat jetzt einen Schlüssel. Dauerhaft: +8 % Gästeerlös." },
          { text: "Ablehnen, aber höflich", wirkung: { laune: 2 }, folge: "Der Kunde geht. Zwei Tage später kommt er mit einem Freund und einem Zettel. Auf dem Zettel steht ein Preis pro Person." },
          { text: "Versteigern", wirkung: { laune: -2, kunden: 4, geldStunden: 7 }, folge: "Drei Bieter, ein Sieger, ein Anwalt. Der Anwalt hat nicht geboten, sondern nur mitgeschrieben." }
        ] } },
    { id: "c02", art: "chef", ab: 2, text: "Der Nachbar verlangt Schmerzensgeld für „seelische Belastung durch Neonlicht“. Er hat sein Schlafzimmer zur Straße.",
      wahl: { frage: "Zahlen, ignorieren oder einladen?",
        optionen: [
          { text: "Zahlen und Ruhe kaufen", kosten: 2500, wirkung: { ruf: 1 }, folge: "Der Nachbar nimmt das Geld und hängt sich eine Verdunkelung ins Fenster. Die Straße bleibt rot." },
          { text: "Ignorieren", wirkung: { ruf: -3, kunden: -3 }, folge: "Der Nachbar ruft die Zeitung an. Die Zeitung ruft euch an. Jetzt seid ihr „umstritten“ – und ausgebucht." },
          { text: "Ihn zum Essen einladen", flag: "nachbar", wirkung: { laune: -4, kunden: 3, ruf: -1 }, folge: "Der Nachbar bleibt drei Stunden und will eine Dauerkarte. Seine Frau schickt Grüße und eine Rechnung. Dauerhaft: ein Gast mehr pro Gästeabend." }
        ] } },
    { id: "c03", art: "chef", ab: 2, text: "Die Belegschaft will einen Betriebsrat. Oder wenigstens einen Kaffeeautomaten, der nicht nach Angst schmeckt.",
      wahl: { frage: "Betriebsrat, Kaffee oder beides ignorieren?",
        optionen: [
          { text: "Betriebsrat gründen", kosten: 900, wirkung: { laune: 8 }, folge: "Der Betriebsrat tagt im Pausenraum. Er beschließt mehr Pausen. Bernd beschließt mehr Kaffee." },
          { text: "Nur den Kaffeeautomaten kaufen", kosten: 1800, wirkung: { laune: 4 }, folge: "Der Automat steht. Er schmeckt nach Kaffee. Die Belegschaft ist irritiert, aber dankbar." },
          { text: "Ignorieren und auf Stimmung hoffen", wirkung: { laune: -9 }, folge: "Kein Betriebsrat, kein Kaffee, keine Pausen. Dafür ein sehr ausführliches Protokoll, das niemand liest." }
        ] } },
    { id: "c04", art: "chef", ab: 2, text: "Ein Fernsehteam will eine Doku drehen: „Nachtschicht – ehrlicher als die Politik“. Sie haben schon einen Titel und kein Konzept.",
      wahl: { frage: "Vor die Kamera oder nicht?",
        optionen: [
          { text: "Mitmachen, unverpixelt", flag: "doku", wirkung: { kunden: 6, ruf: 2, laune: -3 }, folge: "Die Doku läuft um 23:40. Die Quote ist gut, die Kommentare besser. Zwei Kunden erkennen sich im Fernsehen. Dauerhaft: mehr VIP-Gäste." },
          { text: "Nur maskiert", wirkung: { kunden: 2, ruf: -1 }, folge: "Alles wird verpixelt, inklusive der Preise. Die Doku heißt jetzt „Ein Betrieb wie jeder andere“." },
          { text: "Abweisen", wirkung: { ruf: -2, laune: 2 }, folge: "Das Team zieht zur Konkurrenz. Die Konkurrenz hat jetzt eine Doku und einen Anwalt." }
        ] } },
    { id: "c05", art: "chef", ab: 3, text: "Die Stadt will euch eine Kulturplakette verleihen. Bedingung: Fassade in „dezentem Grau“.",
      wahl: { frage: "Plakette oder rotes Licht?",
        optionen: [
          { text: "Annehmen und grau streichen", kosten: 6000, flag: "kultur", wirkung: { ruf: 4, kunden: 1 }, folge: "Die Fassade ist grau, die Plakette golden, die Stammkundschaft verwirrt. Ein Busfahrer fragt, ob hier jetzt ein Amt ist. Dauerhaft: Gäste verzeihen Fehlgriffe." },
          { text: "Ablehnen", flag: "rotlicht", wirkung: { ruf: -2, kunden: 2, laune: 3 }, folge: "Die Plakette geht an die Wurstfabrik. Die Wurstfabrik hat jetzt Kultur. Ihr habt das rote Licht. Dauerhaft: +6 % Gästeerlös." },
          { text: "Plakette kaufen, Fassade lassen", kosten: 12000, flag: "kultur", wirkung: { ruf: 2, laune: -2 }, folge: "Die Plakette hängt, die Fassade bleibt rot. Das Ordnungsamt schaut seitdem in eine andere Richtung. Dauerhaft: Gäste verzeihen Fehlgriffe." }
        ] } },
    { id: "c06", art: "chef", ab: 3, text: "Ein Anwalt bietet an, „die Rechtsform zu optimieren“. Er sagt „Stiftung“ und lächelt wie ein Mensch, der Steuern hasst.",
      wahl: { frage: "Stiftung, Broschüre oder Rückfragen?",
        optionen: [
          { text: "Stiftung gründen", kosten: 4000, flag: "stiftung", wirkung: { ruf: 2, laune: 1 }, folge: "Ihr seid jetzt eine „gemeinnützige Einrichtung für zwischenmenschliche Bildung“. Die Kasse merkt keinen Unterschied. Dauerhaft: +1 Stammpunkt bei passender Bedienung." },
          { text: "Broschüre nehmen und gehen", flag: "broschuere", wirkung: { laune: 2 }, folge: "Der Anwalt lässt eine Broschüre da: „Ihr gutes Recht auf Diskretion“. Sie liegt jetzt im Wartezimmer und wird gelesen. Dauerhaft: mehr Produktwünsche." },
          { text: "Nachfragen, bis er geht", wirkung: { ruf: -1, kunden: 2 }, folge: "Der Anwalt erklärt 40 Minuten Abschreibungen. Zwei Kunden hören zu und wollen jetzt auch eine Stiftung." }
        ] } },
    { id: "c07", art: "chef", ab: 4, text: "Die Stadt bietet euch eine eigene Adresse an: „Rotlichtplatz 1“. Mit eigenem Schild und einer Postleitzahl, die niemand glaubt.",
      wahl: { frage: "Adresse annehmen?",
        optionen: [
          { text: "Annehmen", wirkung: { ruf: 2, kunden: 2 }, folge: "Das Schild hängt. Die Anwohner beschweren sich. Die Post findet euch endlich." },
          { text: "Ablehnen, Straße bleibt Straße", wirkung: { laune: 1, kunden: -1 }, folge: "Kein Schild, keine Nummer, keine Würde. Dafür bleibt die Straße das, was sie ist." },
          { text: "Adresse plus Postleitzahl 069", kosten: 8000, wirkung: { ruf: 1, kunden: 4, laune: -1 }, folge: "Die Postleitzahl ist ein Witz, der Bürgermeister lacht mit. Zwei Anwohner haben Beschwerde eingereicht – mit korrekter Postleitzahl." }
        ] } },
    { id: "lB1", art: "laden", ab: 2, text: "Bernd hat 200 Kugelschreiber auf Rechnung bestellt. Er nennt es „Sortimentserweiterung Büro“.",
      wahl: { frage: "Bernds Büroartikel – mitmachen?",
        optionen: [
          { text: "Mitmachen und zahlen", kosten: 1400, wirkung: { kunden: 3, laune: 3 }, folge: "Die Kugelschreiber liegen neben den Vibratoren. Drei Kunden fragen, ob das ein Set ist. Einer kauft beides." },
          { text: "Stornieren", wirkung: { laune: -4 }, folge: "Bernd storniert. Die Lieferung kommt trotzdem. Bernd sagt, das sei „Schicksal mit Lieferschein“." },
          { text: "Als Gratisgabe verteilen", kosten: 300, wirkung: { kunden: 5, laune: -1 }, folge: "Jeder Kunde bekommt einen Kugelschreiber. Auf jedem steht „Bürobedarf Meier“. Niemand fragt, wer Meier ist." }
        ] } },
    { id: "lB2", art: "laden", ab: 2, text: "Bernd will „Bernds Bermudadreieck“: ein Regal für alles, was keiner kauft. Mit Rabatt, Schild und einem Kaktus als Deko.",
      wahl: { frage: "Das Bermudadreieck bauen?",
        optionen: [
          { text: "Machen", wirkung: { kunden: 4, laune: 4, geldStunden: 1 }, folge: "Das Regal ist nach zwei Tagen leer. Bernd nennt es „Nachfrage“. Es war Wutkauf." },
          { text: "Nicht machen", wirkung: { laune: -3 }, folge: "Bernd sagt nichts. Er stellt den Kaktus trotzdem hin. Der Kaktus verkauft sich besser als das Regal." },
          { text: "Größer machen, mit Banner", kosten: 600, wirkung: { kunden: 5, laune: 2 }, folge: "Zwei Regale, ein Banner, ein Kaktus. Der Kaktus war nicht geplant, aber er ist der einzige, der nicht reklamiert wird." }
        ] } },
    { id: "lB3", art: "laden", ab: 3, text: "Ein Lieferant bietet 400 „Überraschungspakete“ für 900 €. Inhalt unbekannt. Er trägt eine Sonnenbrille. Drinnen.",
      wahl: { frage: "Überraschungspakete kaufen?",
        optionen: [
          { text: "Alle 400 nehmen", kosten: 900, wirkung: { kunden: 6, laune: -2, ruf: -1, bestand: { "vib-mini": 3 } }, folge: "380 Massagegeräte und 20 Kugelschreiber. Drei wandern ins Regal, mit Preisschild. Bernd vermutet eine Botschaft, die Kundschaft ein Set." },
          { text: "Nur 40 nehmen", kosten: 120, wirkung: { kunden: 2 }, folge: "Vierzig Pakete, vierzig Überraschungen, drei Reklamationen. Das ist eine gute Quote für diesen Betrieb." },
          { text: "Ablehnen", wirkung: { laune: 1 }, folge: "Der Lieferant geht. Zwei Wochen später steht er wieder da, diesmal mit einem Karton und ohne Sonnenbrille." }
        ] } },
    { id: "fD1", art: "film", ab: 2, text: "Ein Kritiker bietet an, euren Film für 800 € „wohlwollend“ zu besprechen. Er nennt es „Kulturförderung“.",
      wahl: { frage: "Kritik kaufen?",
        optionen: [
          { text: "Zahlen", kosten: 800, wirkung: { ruf: 2, kunden: 1, laune: -2 }, folge: "Die Kritik erscheint. Sie ist gut. Sie ist auch die einzige." },
          { text: "Ablehnen", wirkung: { ruf: -1, laune: 2, kunden: 2 }, folge: "Die Kritik erscheint. Sie ist ehrlich. Sie ist auch die einzige, die gelesen wird." },
          { text: "Ihm eine Rolle anbieten", wirkung: { laune: -4, ruf: 1, kunden: 3 }, folge: "Der Kritiker spielt den Kritiker. Er ist überzeugend. Im Abspann verreißt er sich selbst." }
        ] } },
    { id: "fD2", art: "film", ab: 2, text: "Der Hauptdarsteller will die Dialoge improvisieren. Er kann sich nicht an seinen eigenen Namen erinnern.",
      wahl: { frage: "Improvisation erlauben?",
        optionen: [
          { text: "Erlauben", wirkung: { ruf: -3, kunden: 4, laune: 1 }, folge: "Der Film heißt jetzt „Äh“. Die Kritik nennt es „sprachlich radikal“. Er nennt es „endlich verstanden“." },
          { text: "Verbieten", wirkung: { laune: -3, ruf: 1 }, folge: "Er spielt seinen Text. Er spielt ihn falsch. Aber er spielt ihn." },
          { text: "Vertrag mit Klauseln", kosten: 1200, wirkung: { ruf: 2 }, folge: "Vierzehn Klauseln, eine über seinen Namen. Er unterschreibt mit einem X. Immerhin konsequent." }
        ] } },
    { id: "fD3", art: "film", ab: 3, text: "Der Verleih will den Film „familienfreundlich“ schneiden: ohne die Szenen, in denen etwas passiert.",
      wahl: { frage: "Schnittfassung freigeben?",
        optionen: [
          { text: "Ja, familienfreundlich", wirkung: { kunden: 5, ruf: -3, filmSchub: { faktor: 1.3, minuten: 20 } }, folge: "Der Film ist 41 Minuten lang und heißt „Ein Tag im Haus“. Er läuft in drei Kinos und in einem Altenheim." },
          { text: "Nein, Kunst bleibt Kunst", wirkung: { ruf: 1, kunden: -2 }, folge: "Der Verleih zieht zurück. Zwei Kinos zeigen den Film trotzdem. Eines davon heißt „Babylon“, das andere gehört einem Mann mit Hut." },
          { text: "Neues Ende drehen", kosten: 900, wirkung: { ruf: 1, kunden: 2, filmSchub: { faktor: 1.15, minuten: 15 } }, folge: "Neues Ende: alle gehen nach Hause. Es ist das erste Mal, dass jemand im Kino klatscht." }
        ] } },
    { id: "fD4", art: "film", ab: 4, text: "Ein Streamingriese will das komplette Archiv – exklusiv, für immer. Sein Anwalt hat schon einen Stift in der Hand.",
      wahl: { frage: "Archiv verkaufen?",
        optionen: [
          { text: "Alles verkaufen", wirkung: { geld: 180000, ruf: -2, laune: 2 }, folge: "Der Vertrag hat 90 Seiten. Seite 91 wäre die, auf der steht, dass ihr nichts mehr zu sagen habt." },
          { text: "Ablehnen", wirkung: { ruf: 2, kunden: 2 }, folge: "Der Riese zieht weiter. Zwei Wochen später heißt eine Serie „Haus Rosa“. Sie haben nicht mal gefragt." },
          { text: "Nur die schlechten Filme", wirkung: { geld: 55000, ruf: 1 }, folge: "Sie nehmen zwölf Filme. Es sind genau die richtigen zwölf. Der Rest bleibt – aus Prinzip und aus Trotz." }
        ] } },
    /* -------------------------------------------- Personal & Beziehungen */
    { id: "p01", art: "personal", ab: 2, braucht: ["omi"], text: "Omi hat einem Gast erklärt, dass „diskret“ kein Getränk ist. Der Gast hat es notiert und bestellt.", kunden: 2 },
    { id: "p02", art: "personal", ab: 2, braucht: ["omi"], selten: true, text: "Omi hat drei Gäste rausgeworfen. Zwei waren Stammkunden, einer war der Bürgermeister. Alle drei kommen wieder.", ruf: 2, kunden: 2 },
    { id: "p03", art: "personal", ab: 2, braucht: ["omi"], text: "Omi macht Überstunden, weil sie ohnehin nicht schlafen kann. Sie hat es niemandem gesagt – die Kasse hat es gemerkt.", geldStunden: 2 },
    { id: "p04", art: "personal", ab: 2, braucht: ["opi"], text: "Opi hat die Kasse mit einem Handtuch repariert. Sie funktioniert – aber nur, wenn man vorher freundlich mit ihr redet.", laune: 2 },
    { id: "p05", art: "personal", ab: 2, braucht: ["opi"], text: "Opi hat einem Lieferanten 20 % Rabatt abgeredet – mit einer Geschichte über 1978. Der Lieferant war da noch nicht geboren.", geldStunden: 2 },
    { id: "p06", art: "personal", ab: 2, braucht: ["opi"], selten: true, text: "Opi hat die Alarmanlage ausgelöst und dann mit ihr diskutiert. Die Polizei blieb zum Kaffee.", laune: 3 },
    { id: "p07", art: "personal", ab: 2, braucht: ["omi", "opi"], text: "Omi und Opi streiten seit 40 Minuten, ob ein Handtuch gefaltet oder geworfen wird. Das Personal hat Wetten abgeschlossen, die Küche macht mit.", laune: -2, kunden: 2 },
    { id: "p08", art: "personal", ab: 2, braucht: ["omi", "opi"], selten: true, text: "Omi und Opi haben sich geeinigt. Auf was, weiß keiner. Das Personal ist beunruhigt.", laune: 4, ruf: 1 },
    { id: "p09", art: "personal", ab: 2, braucht: ["omi", "opi"], text: "Opi hat Omi „jung“ genannt. Omi hat drei Gäste rausgeworfen, um das zu verarbeiten.", laune: -3, kunden: -1 },
    { id: "p10", art: "personal", ab: 3, braucht: ["hilde"], text: "Hilde hat zwei Stunden länger gemacht und wartet seitdem auffällig auf Anerkennung. Jeder hat es bemerkt. Niemand hat es gesagt.", laune: -2 },
    { id: "p11", art: "personal", ab: 3, braucht: ["hilde"], selten: true, text: "Hilde hat freiwillig die Nachtschicht übernommen und dabei den Laden umgebaut. Es sieht besser aus. Sie sagt, das sei Zufall.", geldStunden: 2, laune: 1 },
    { id: "p12", art: "personal", ab: 3, braucht: ["bo"], text: "Bo ist im Stehen eingeschlafen, mit einem Handtuch in der Hand. Gäste halten es für Kunst und fotografieren.", kunden: 1, laune: -2 },
    { id: "p13", art: "personal", ab: 3, braucht: ["desiree"], text: "Desiree hat einen Betriebsrat einberufen, weil das Kaffeepulver „nicht mehr derselbe Mensch“ sei. Der Betriebsrat besteht aus ihr.", laune: -3 },
    { id: "p14", art: "personal", ab: 4, braucht: ["rico", "nele"], text: "Rico und Nele wollen beide die Hauptrolle. Rico hat schon ein Kostüm. Nele hat schon Talent.", laune: -1, ruf: 1 },
    { id: "p15", art: "personal", ab: 4, braucht: ["rico", "nele"], selten: true, text: "Rico hat Nele vor der Kamera „unterstützt“. Sie war besser. Er nennt es „Teamleistung“.", kunden: 3, laune: -2 },
    { id: "p16", art: "personal", ab: 3, braucht: ["knuth"], text: "Knuth hat den Stromanbieter gewechselt. Das Licht ist jetzt günstiger und flackert wie ein Geständnis.", geldStunden: 1, laune: -1 },
    { id: "p17", art: "personal", ab: 3, braucht: ["knuth"], text: "Knuth hat Gleitmittel im Großhandel gekauft: 200 Liter. Bernd hat geweint, die Kundschaft ist zufrieden.", lager: { gleit: 6 }, laune: -1 },
    { id: "p18", art: "personal", ab: 2, braucht: ["paule"], selten: true, text: "Paule hat heute nichts kaputt gemacht. Der Tag steht noch.", laune: 3 },
    { id: "p19", art: "personal", ab: 2, braucht: ["paule"], text: "Paule ist über den Kabelkanal gestolpert und hat den Router in den Flur geschickt. Das WLAN ist jetzt draußen, die Gäste auch.", laune: -3 },
    { id: "p20", art: "personal", ab: 3, braucht: ["werner"], text: "Werner hat den Kaffeeautomaten repariert. Er funktioniert jetzt, aber er spricht. Werner sagt, das sei normal.", laune: 1 },
    { id: "p21", art: "personal", ab: 4, braucht: ["enzo"], text: "Enzo hat zwei Kolleginnen Komplimente gemacht. Jetzt reden sie nicht mehr miteinander, aber beide mit ihm.", laune: -4, kunden: 1 },
    { id: "p22", art: "personal", ab: 5, braucht: ["kalt"], text: "Frau Kalt hat einen Lieferanten auf 30 % runterverhandelt. Er hat danach zwei Jahre Therapie gebucht – die Firma zahlt.", geldStunden: 3 },
    { id: "p23", art: "personal", ab: 1, braucht: ["kevin"], text: "Kevin hat drei Aufgaben gleichzeitig gemacht. Zwei sind fertig, eine ist in der Waschmaschine.", laune: -1 },
    { id: "p24", art: "personal", ab: 3, braucht: ["juergen"], text: "Jürgen hatte um drei Uhr morgens eine Idee: „Was wäre, wenn wir die Preise nicht runden, sondern behaupten?“ Die Kasse testet es.", geldStunden: 1, laune: 2 },

    /* ---------------------------------- Chefsachen mit der Belegschaft */
    { id: "dP1", art: "chef", ab: 2, braucht: ["omi", "opi"], text: "Omi will die Preise erhöhen, Opi will sie senken, damit mehr Kundschaft kommt. Beide haben eine Liste. Beide Listen sind lang.",
      wahl: { frage: "Preise hoch oder runter?",
        optionen: [
          { text: "Nach Omi: erhöhen", wirkung: { ruf: 1, laune: -2, geldStunden: 3 }, folge: "Omi erhöht. Die Gäste zahlen, die Stammkundschaft meckert, die Kasse feiert. Opi sagt nichts – und schreibt mit." },
          { text: "Nach Opi: senken", wirkung: { kunden: 5, ruf: -1 }, folge: "Opi senkt. Der Laden ist voll, die Kasse trägt Wasser, Omi trägt es ihr nach." },
          { text: "Beide Listen gleichzeitig", kosten: 1200, wirkung: { laune: -4, kunden: 2, ruf: 1 }, folge: "Zwei Preise, drei Zettel, keine Ordnung. Die Kundschaft findet es spannend, das Finanzamt auch." }
        ] } },
    { id: "dP2", art: "chef", ab: 2, braucht: ["omi"], text: "Omi will einen „Senioren-Donnerstag“: halber Preis, aber nur mit Rentnerausweis und Lebensgeschichte.",
      wahl: { frage: "Senioren-Donnerstag einführen?",
        optionen: [
          { text: "Machen", wirkung: { kunden: 4, ruf: -1, laune: 2 }, folge: "Der Donnerstag ist voll, die Geschichten sind länger als die Schicht. Omi hört zu und unterbricht nur, wenn es wichtig ist – also immer." },
          { text: "Nicht machen", wirkung: { laune: -2 }, folge: "Omi sagt „gut“. Sie sagt es so, dass es drei Wochen nachwirkt." },
          { text: "Nur mit Ausweis und Geschichte", wirkung: { kunden: 3, laune: 1 }, folge: "Wer keine Geschichte hat, erzählt eine. Die Kundschaft ist älter, die Ausreden auch." }
        ] } },
    { id: "dP3", art: "chef", ab: 2, braucht: ["opi"], text: "Opi will einen Faxempfang einrichten. Er sagt, E-Mail komme „nicht an“. Die E-Mail kommt an. Sie kommt seit Jahren an.",
      wahl: { frage: "Faxgerät kaufen?",
        optionen: [
          { text: "Kaufen und aufstellen", kosten: 300, wirkung: { ruf: 1, laune: -1 }, folge: "Das Fax steht im Flur und klingelt zweimal pro Woche. Es ist immer ein Lieferant, der nicht weiß, dass es E-Mail gibt. Opi nennt es „Netzwerk“." },
          { text: "Ablehnen", wirkung: { laune: 1 }, folge: "Opi nickt. Zwei Tage später steht ein Faxgerät im Flur. Er sagt, es sei „zugelaufen“." }
        ] } },
    { id: "dP4", art: "chef", ab: 4, braucht: ["enzo"], text: "Zwei Kolleginnen streiten über Enzo. Enzo genießt es sichtbar und hat bereits einen Stuhl dazwischengestellt.",
      wahl: { frage: "Wie lösen?",
        optionen: [
          { text: "Beide auf eine Schicht", wirkung: { laune: -4, kunden: 2 }, folge: "Die Schicht war ein Erlebnis. Die Gäste haben applaudiert, das Personal hat nicht mehr gesprochen." },
          { text: "Räume tauschen", kosten: 600, wirkung: { laune: 2 }, folge: "Neue Zimmer, neue Wege, keine Begegnungen. Enzo nennt es „künstlerische Pause“." },
          { text: "Enzo reden lassen", wirkung: { laune: 1, kunden: 3 }, folge: "Enzo hat 40 Minuten geredet. Danach waren beide Damen mit ihm einverstanden und nicht mehr miteinander." }
        ] } },
    { id: "dP5", art: "chef", ab: 4, braucht: ["rico", "nele"], text: "Rico will die Hauptrolle. Nele könnte sie spielen. Der Regisseur bist du, und du hast keine Ausrede mehr.",
      wahl: { frage: "Wer spielt die Hauptrolle?",
        optionen: [
          { text: "Rico", wirkung: { filmSchub: { faktor: 1.2, minuten: 20 }, ruf: 1, laune: -3 }, folge: "Der Film heißt „Ich, ich, ich“. Die Kritik nennt es ehrlich. Rico nennt es mutig." },
          { text: "Nele", wirkung: { filmSchub: { faktor: 1.25, minuten: 20 }, kunden: 2, laune: 1 }, folge: "Nele spielt, als hätte sie es nie anders gemacht. Rico spielt den Beleidigten – und das sehr gut." },
          { text: "Beide, als Geschwister", kosten: 800, wirkung: { filmSchub: { faktor: 1.3, minuten: 20 }, laune: -2 }, folge: "Zwei Hauptrollen, ein Budget, keine Logik. Das Publikum nennt es „mutig besetzt“." }
        ] } },
    { id: "dP6", art: "chef", ab: 3, braucht: ["hilde"], text: "Bernd will Hilde für den Sexshop abwerben: „Zwei Tage, gutes Geld, keine Kundschaft, die nach dem Preis fragt.“",
      wahl: { frage: "Hilde gehen lassen?",
        optionen: [
          { text: "Ziehen lassen", wirkung: { geldStunden: 2, laune: -4 }, folge: "Hilde arbeitet zwei Tage im Laden. Der Laden läuft, das Haus nicht. Sie kommt zurück und sagt nichts – aber sie sagt es lange." },
          { text: "Nein, sie bleibt hier", wirkung: { laune: 2 }, folge: "Bernd zuckt mit den Schultern und nimmt Kevin. Kevin freut sich. Bernd nicht." },
          { text: "Bernd bestechen", kosten: 900, wirkung: { laune: 3, kunden: 1 }, folge: "Bernd nimmt das Geld und lässt Hilde in Ruhe. Er hat jetzt ein Budget und einen Plan. Der Plan ist ein Regal." }
        ] } },
    /* --------------------------------------- Karriere, Titel, Zuständigkeit */
    { id: "k01", art: "personal", ab: 4, braucht: ["omi"], brauchtRang: { id: "omi", rang: 3 },
      text: "Omi hat als Hausdirektorin ihr Büro bezogen: die Abstellkammer. Sie nennt es „Direktion“ und lässt jetzt Termine machen. Auch für dich.", laune: -1, ruf: 2 },
    { id: "k02", art: "personal", ab: 4, braucht: ["opi"], brauchtRang: { id: "opi", rang: 3 },
      text: "Opi hat als technischer Leiter die Kaffeemaschine an die Kasse angeschlossen. Wer Kaffee will, zahlt. Wer nicht zahlt, bekommt Tee und einen Vortrag.", geldStunden: 1, laune: 1 },
    { id: "k03", art: "personal", ab: 3, braucht: ["hilde"], brauchtRang: { id: "hilde", rang: 3 },
      text: "Hilde hat herausgefunden, dass ihre Beförderung hauptsächlich aus zusätzlicher Arbeit besteht. Sie hat es aufgeschrieben. Die Liste hat einen Punkt: „alles“.", laune: -2 },
    { id: "k04", art: "personal", ab: 3, braucht: ["rico"], brauchtRang: { id: "rico", rang: 3 },
      text: "Rico verlangt einen eigenen Trailer. Es gibt keinen Trailer. Er hat einen Transporter gefunden und ihn „Trailer“ genannt. Er steht jetzt vor der Tür und blockiert die Lieferung.", laune: -2, kunden: 2 },
    { id: "k05", art: "personal", ab: 3, braucht: ["rico"], brauchtRang: { id: "rico", rang: 3 }, selten: true,
      text: "Rico hat sich selbst eine Gehaltserhöhung genehmigt. Er hat das Formular selbst unterschrieben und sich selbst dafür gedankt.", geldStunden: -1, laune: -1 },
    { id: "k06", art: "personal", ab: 4, braucht: ["omi", "opi"], brauchtRang: { id: "omi", rang: 3 },
      text: "Omi und Opi streiten, wer hier das Sagen hat. Beide haben einen Titel, beide ein Büro. Eines davon ist die Abstellkammer – und das ist der bessere.", laune: -3 },
    { id: "k07", art: "personal", ab: 2, braucht: ["kevin"], brauchtRang: { id: "kevin", rang: 1 },
      text: "Kevin ist jetzt „Erfahrener Mitarbeiter“. Er hat dreimal nachgefragt, ob das stimmt, und einmal geweint. Beides hat er selbst dokumentiert.", laune: 2 },
    { id: "k08", art: "personal", ab: 3, selten: true,
      text: "Eine Führungskraft hat eine Fehlentscheidung getroffen und nennt sie „Vision“. Die Kasse nennt es „Minus“. Beide haben recht, aber nur eine schreibt die Rechnung.", geldStunden: -1, laune: -2 },
    { id: "k09", art: "personal", ab: 4, selten: true,
      text: "Die erste Legende des Hauses steht fest. Das Haus hat jetzt eine Legende und weiterhin keinen Kaffeeautomaten, der funktioniert.", ruf: 2, laune: 2 },
    { id: "k10", art: "personal", ab: 3,
      text: "Zwei Kollegen streiten, wer befördert wird. Befördert wurde keiner von beiden. Der Streit läuft weiter, jetzt mit Titel.", laune: -2 },
    { id: "k11", art: "personal", ab: 3, brauchtBernd: true,
      text: "Bernd hat als Leiter des Sexshops eine neue Verkaufsstrategie eingeführt: „Alles, was blinkt, ist ein Set.“ Niemand versteht sie. Bernd auch nicht. Verkauft wird trotzdem.", kunden: 3, laune: 1 },

    /* ----------------------------------------------- Schwarzmarkt-Vorfälle */

    /* ---------------------------------------------------- Szene und Einfluss */
    { id: "zn01", art: "szene", ab: 4, brauchtEinfluss: 20,
      text: "Ein Mann in einem zu großen Mantel sagt, er kenne jemanden, der jemanden kennt. Er will nur reden. Er redet eine Stunde.", ruf: 1, einfluss: 2, laune: -1 },
    { id: "zn02", art: "szene", ab: 4, brauchtEinfluss: 35, selten: true,
      text: "Die Presse fragt nach einem Kommentar zu deinen „Geschäftspraktiken“. Du hast keinen. Du hast Kontakte.", ruf: -1, einfluss: 2, schrecken: 1 },
    { id: "sm01", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Die Lieferung ist verschwunden. Der Lieferant schwört, sie sei im Kofferraum gewesen – bis er ihn geöffnet hat.", schwarzVerlust: 2, laune: -2 },
    { id: "sm02", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Der Lieferant verlangt plötzlich mehr Geld. Er nennt es „Inflationsausgleich“ und zeigt dabei auf deine Kasse.", geldStunden: -2 },
    { id: "sm03", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Ein Kunde beschwert sich: Das Wundermittel habe nicht gewirkt. Er sei immer noch derselbe Mensch. Sein Arzt sei ratlos, sein Spiegel auch.", ruf: -2, kunden: -2 },
    { id: "sm04", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Bernd hat das falsche Produkt verkauft. Der Kunde kam zurück – nicht wegen der Wirkung, sondern weil er jetzt einen Koffer voller Rechnungen hat.", schwarz: { "geheimkoffer": -1 }, laune: 2, kunden: -1 },
    { id: "sm05", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Omi hat das Fach entdeckt. Sie hat nichts gesagt, nur gelächelt. Das Lächeln war teurer als jede Strafe.", geldStunden: -2, laune: -2 },
    { id: "sm06", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Opi hat eine Alarmanlage gebaut. Sie hat ihn ausgesperrt, dreimal. Die Ware ist sicher, Opi steht im Hof.", geldStunden: -1, laune: 2 },
    { id: "sm07", art: "schwarz", ab: 4, brauchtSchwarz: true, selten: true,
      text: "Kontrolleure stehen im Laden. Sie finden nichts – außer Bernd, der zu viel redet.", ruf: -4, geldStunden: -3 },
    { id: "sm08", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Ein Stammkunde kauft das halbe Fach. Er sagt, es sei für „private Forschung“. Er trägt es in einem Koffer für Angelzubehör.", geldStunden: 2, laune: 1 },

    /* ------------------------------------------- Schwarzmarkt-Chefsachen */
    { id: "smD1", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Omi steht im Lager und wartet auf eine Erklärung. Sie hat sich einen Stuhl mitgebracht. Das ist kein gutes Zeichen.",
      wahl: { frage: "Was macht Omi mit dem Fach?",
        optionen: [
          { text: "Omi beteiligen", kosten: 4000, wirkung: { schwarzOmi: "dulden" }, folge: "Omi bekommt ihren Anteil und nennt es „Verwaltung“. Ab jetzt duldet sie es – und kontrolliert jede Lieferung." },
          { text: "Alles abstreiten", wirkung: { ruf: -2, laune: -2 }, folge: "Du streitest alles ab. Omi nickt und schreibt es auf. Omi schreibt alles auf." },
          { text: "Fach dichtmachen", wirkung: { schwarzVerlust: 999, laune: 1, ruf: 1 }, folge: "Das Fach ist leer, die Wand wieder Wand. Omi sagt, das sei vernünftig. Sie sagt es wie eine Drohung." }
        ] } },
    { id: "smD2", art: "schwarz", ab: 4, brauchtSchwarz: true,
      text: "Der Lieferant bietet eine Kiste „Sonderposten“ an. Er sagt, es sei „das Gute“. Er sagt es dreimal, was es nicht besser macht.",
      wahl: { frage: "Kiste nehmen?",
        optionen: [
          { text: "Kiste nehmen", kosten: 20000, wirkung: { schwarz: { "wunder-plus": 2, "geheimkoffer": 1 } }, folge: "Die Kiste steht im Lager. Auf dem Deckel steht „nicht kippen“. Sie ist gekippt." },
          { text: "Handeln", kosten: 8000, wirkung: { schwarz: { "wunder-plus": 1 }, ruf: 1 }, folge: "Du handelst ihn herunter. Er respektiert das. Er sagt, du hättest das Zeug zum Lieferanten." },
          { text: "Ablehnen", wirkung: { laune: 1 }, folge: "Du lehnst ab. Er nickt, nimmt die Kiste und trägt sie zu Bernd, der schon nickt." }
        ] } },
    { id: "ch01", art: "chef", ab: 3, brauchtChef: 2,
      text: "Ein Kunde nennt dich „Chef“. Du drehst dich um. Es war Bernd, der dich meinte. Er meint es ernst.", laune: 2 },
    { id: "ch02", art: "chef", ab: 5, brauchtChef: 4,
      text: "Die Konkurrenz von der anderen Straßenseite schickt einen Boten: Man wolle verhandeln. Der Bote ist betrunken. Das Angebot ist es auch.", ruf: 1, laune: 1 },
    { id: "ch03", art: "chef", ab: 5, brauchtChef: 5, selten: true,
      text: "Jemand hat „König der Nacht“ an die Wand gesprüht. Du weißt, wer. Du lässt es stehen – die Wand ist jetzt Immobilie.", laune: 3, ruf: 2 },
    { id: "k12", art: "personal", ab: 3, brauchtBernd: true, selten: true,
      text: "Bernd hat eine Fortbildung gemacht: „Führen lernen“. Er hat sie geleitet und ist durchgefallen. Er nennt es „Praxis“ und hat sich eine Urkunde gedruckt.", laune: 2 },

    /* --------------------------------- Chefsachen mit Titel und Zuständigkeit */
    { id: "kD1", art: "chef", ab: 4, braucht: ["omi", "opi"], brauchtRang: { id: "opi", rang: 3 },
      text: "Omi und Opi streiten, wer das Sagen hat. Omi beruft sich auf die Hausordnung, Opi auf das Stromnetz. Beide haben Unterlagen. Eine davon ist ein Kabel.",
      wahl: { frage: "Wer hat das Sagen?",
        optionen: [
          { text: "Omi – sie kennt jeden Trick", wirkung: { ruf: 1, laune: -2, geldStunden: 2 }, folge: "Omi übernimmt. Die Hausordnung hängt jetzt im Flur, laminiert, mit einem Satz, den niemand zitieren will." },
          { text: "Opi – er kennt die Leitungen", wirkung: { laune: 1, kunden: 2, ruf: -1 }, folge: "Opi übernimmt. Das Licht flackert jetzt autoritär, die Kasse summt im gleichen Takt. Es funktioniert öfter als vorher." },
          { text: "Zwei Zuständigkeiten", kosten: 900, wirkung: { laune: -1, ruf: 1 }, folge: "Zwei Schilder, zwei Zuständigkeiten, ein Flur. Die Kundschaft fragt, wer hier eigentlich arbeitet. Beide antworten gleichzeitig." }
        ] } },
    { id: "kD2", art: "chef", ab: 3, braucht: ["rico"], brauchtRang: { id: "rico", rang: 3 },
      text: "Rico will einen eigenen Trailer für ROSA Pictures. Er hat schon einen Namen dafür: „Ricos Reich“. Er hat auch schon einen Teppich.",
      wahl: { frage: "Trailer bezahlen?",
        optionen: [
          { text: "Echten Trailer mieten", kosten: 4000, wirkung: { filmSchub: { faktor: 1.2, minuten: 20 }, laune: -2, ruf: 1 }, folge: "Der Trailer steht, der Teppich liegt, Rico strahlt. Die Presse nennt es „bescheiden für seine Verhältnisse“." },
          { text: "Transporter umbauen", wirkung: { laune: -1, kunden: 2 }, folge: "Der Transporter heißt jetzt Trailer und riecht nach Lieferung. Rico nennt es „Industrie-Romantik“." },
          { text: "Ablehnen", wirkung: { laune: -3, ruf: 1 }, folge: "Rico schweigt zwei Tage. Dann hängt ein laminiertes Schild an der Abstellkammer: „Ricos Reich (Provisorium)“." }
        ] } },
    { id: "kD3", art: "chef", ab: 3, braucht: ["hilde"], brauchtRang: { id: "hilde", rang: 3 },
      text: "Hilde will Anerkennung. Nicht viel. Eine Urkunde, ein Dank und vielleicht Geld – in dieser Reihenfolge, aber alle drei.",
      wahl: { frage: "Wie belohnen?",
        optionen: [
          { text: "Urkunde und Dank", wirkung: { laune: 3 }, folge: "Hilde hängt die Urkunde hinter die Theke, wo sie jeder sieht. Sie sagt nichts. Sie braucht nicht." },
          { text: "Gehaltserhöhung", kosten: 2500, wirkung: { laune: 5 }, folge: "Hilde bekommt mehr Geld und arbeitet noch länger. Jetzt kann sie sich wenigstens leisten, es zu bereuen." },
          { text: "Nichts – Arbeit ist Lob genug", wirkung: { laune: -6 }, folge: "Hilde sagt „in Ordnung“. Sie sagt es so, dass es die nächsten drei Schichten hält." }
        ] } },
    { id: "kD4", art: "chef", ab: 3, brauchtBernd: true,
      text: "Bernd will ein Budget für seine neue Strategie. Er nennt es „Wachstum“, meint aber Regale. Drei Regale.",
      wahl: { frage: "Budget freigeben?",
        optionen: [
          { text: "Budget genehmigen", kosten: 6000, wirkung: { kunden: 5, laune: 1, ruf: -1 }, folge: "Drei Regale, ein Banner, ein Kaktus. Der Kaktus verkauft sich am besten. Bernd nennt es „Sortimentsstrategie“." },
          { text: "Kein Budget", wirkung: { laune: -2 }, folge: "Bernd nickt. Zwei Tage später stehen drei Regale im Laden. Er sagt, sie seien „gespendet“. Von wem, sagt er nicht." },
          { text: "Nur ein Regal", kosten: 800, wirkung: { kunden: 2 }, folge: "Ein Regal, ein Schild, ein Kaktus. Es ist das ehrlichste Möbelstück im ganzen Betrieb." }
        ] } }

  ];

  /* Kurze Meldungen: kein Pop-up, keine Wirkung – nur Futter für die Chronik. */
  var MELDUNGEN = [
    { id: "m01", ab: 1, text: "Die Putzfrau hat gekündigt. Sie sagt, sie habe „genug gesehen“ – und meint nicht das Inventar." },
    { id: "m02", ab: 1, text: "Der Kaffeeautomat hat den Geschmack gewechselt: von „Büro“ auf „Entschuldigung“." },
    { id: "m03", ab: 1, text: "Auf der Straße steht ein Mann mit einem Schild: „Ich war hier 1998“. Bernd gibt ihm Kaffee und Preisnachlass." },
    { id: "m04", ab: 1, text: "Die Neonröhre flackert im Takt der Kasse. Bei jeder Buchung ein Zucken." },
    { id: "m05", ab: 1, text: "Ein Nachbar hat Blumen gepflanzt. Vor eurer Tür. Es sind Rosen. Natürlich sind es Rosen." },
    { id: "m06", ab: 1, text: "Die Stadt prüft „gewerbliche Nutzung“. Der Prüfer bleibt 40 Minuten und geht mit einem Gutschein." },
    { id: "m07", ab: 1, text: "Die Werbetafel im Fenster ist neu: ein Pfeil nach unten, darunter „Sie wissen schon“." },
    { id: "m08", ab: 1, text: "Der Lieferant hat eine Karte dagelassen: „Bei Bedarf, auch nachts, auch sonntags.“ Bernd hat sie eingerahmt." },
    { id: "m09", ab: 1, text: "Zwei Kunden haben sich verlobt. Sie sagen, sie hätten sich „hier gefunden“. Die Eltern fragen, wo genau." },
    { id: "m10", ab: 1, text: "Die Kasse hat heute dreimal nicht gestimmt. Alle drei Male zu euren Gunsten. Das ist neu." },
    { id: "m11", ab: 1, text: "Ein Gast hat das Gästebuch erfunden. Es besteht aus einem Zettel an der Tür: „War okay.“" },
    { id: "m12", ab: 1, text: "Die Beleuchtung wurde auf „diskret“ gestellt. Jetzt sieht man nur noch, dass man nichts sieht." },
    { id: "m13", ab: 1, text: "Der Hausmeister hat den Flur gestrichen. In Rot. Er sagt, er habe „das Konzept verstanden“." },
    { id: "m14", ab: 1, text: "Eine Kundin hat nach einer Stempelkarte gefragt. Es gibt jetzt eine Stempelkarte." },
    { id: "m15", ab: 1, text: "Der Hund von gegenüber bellt seit zwei Jahren jeden Gast an. Heute hat ihn einer gestreichelt. Der Hund ist verwirrt." },
    { id: "m16", ab: 1, text: "Im Radio lief ein Bericht über „die Branche“. Ihr wart nicht gemeint. Ihr wart der Vergleich." },
    { id: "m17", ab: 1, text: "Bernd hat den Pausenraum umgeräumt. Jetzt findet niemand mehr die Pause." },
    { id: "m18", ab: 1, text: "Ein Kunde hat eine Bewertung abgegeben: „Sauber, diskret, der Kaffee ist eine Beleidigung.“ Vier Sterne." },
    { id: "m19", ab: 1, text: "Die Getränkeautomaten sind leer. Ein Gast schlägt vor, sie zu „thematisieren“. Bernd lehnt ab, aus Prinzip." },
    { id: "m20", ab: 1, text: "Die Polizei hat einen Zettel hinterlassen: „Bitte nachts leiser.“ Keine Unterschrift, keine Adresse, kein Name." },
    { id: "m21", ab: 2, text: "Bernd hat im Laden ein Schild aufgehängt: „Beratung kostet Zeit. Zeit kostet Geld. Geld ist verhandelbar.“" },
    { id: "m22", ab: 2, text: "Eine Lieferung Klebeband ist angekommen. Niemand hat Klebeband bestellt. Alle haben eine Vermutung." },
    { id: "m23", ab: 2, text: "Ein Kunde hat gefragt, ob es „auch Geschenkverpackung“ gibt. Es gibt jetzt Geschenkverpackung. Und Fragen." },
    { id: "m24", ab: 2, text: "Die Nachbarin von nebenan hat sich beschwert, dass es „zu ruhig“ sei. Bernd hat die Musik lauter gestellt." },
    { id: "m25", ab: 2, text: "Der Lieferant hat diesmal ohne Sonnenbrille geliefert. Bernd sagt, er habe ihn kaum erkannt." },
    { id: "m26", ab: 3, text: "Die Gemeinde hat eine Sperrstunde vorgeschlagen. Ihr habt eine eingeführt – für die Belegschaft, nicht für die Kundschaft." },
    { id: "m27", ab: 3, text: "ROSA Pictures hat Post: Ein Kino in Bielefeld will den Film zeigen. Bielefeld existiert. Das Kino auch." },
    { id: "m28", ab: 3, text: "Ein Filmkritiker hat angerufen. Er wollte „nur hallo sagen“. Er hat 40 Minuten hallo gesagt." },
    { id: "m29", ab: 3, text: "Die Belegschaft hat beschlossen, den Pausenraum „Lounge“ zu nennen. Es ist derselbe Raum mit demselben Stuhl." },
    { id: "m30", ab: 3, text: "Ein Kunde hat nach dem „Hauptdarsteller“ gefragt. Bernd hat auf sich gezeigt. Der Kunde hat gebucht." },
    { id: "m31", ab: 4, text: "Ein Investor hat gefragt, ob ihr „skalierbar“ seid. Bernd hat „sehr“ gesagt. Das war keine Antwort." },
    { id: "m32", ab: 4, text: "Die Personalabteilung hat eine Personalabteilung beantragt. Der Antrag liegt bei der Personalabteilung." },
    { id: "m33", ab: 4, text: "Ein Journalist schreibt ein Buch über „die Branche“. Ihr seid Kapitel 7. Kapitel 7 heißt „Die mit dem Licht“." },
    { id: "m34", ab: 1, selten: true, text: "Der Bürgermeister war da. Inkognito. Mit Sonnenbrille, Hut und einer Dienstwagenquittung in der Jackentasche." },
    { id: "m35", ab: 1, selten: true, text: "Ein Lehrer hat angerufen: Die Klasse hat einen Aufsatz über „das Haus mit dem roten Licht“ geschrieben. Alle haben bestanden." },
    { id: "m36", ab: 2, selten: true, text: "Ein Archäologe hat gefragt, ob das Haus „historische Bausubstanz“ habe. Bernd hat „sehr“ gesagt und die Tapete gezeigt." }
  ];

  /* Kritiken: das Archiv bekommt zu jedem Film eine ehrliche Meinung. */
  var KRITIKEN = [
    { ab: 0, texte: [
      "„Ein Film wie ein Verkehrsunfall: Man schaut hin, weil man nicht anders kann, und danach fühlt man sich schlecht.“ – Veilchen Kurier",
      "„Endlich ein Werk, das die Frage beantwortet: Wie wenig kann man für dieses Geld sagen?“ – Der Nachtkurier",
      "„Ich habe den Saal nach zwölf Minuten verlassen. Der Saal hat mich nicht vermisst.“ – Blatt 7",
      "„Die Kamera wackelt, die Darsteller wackeln, der Ton ist ein Gerücht.“ – Kinoecho",
      "„Dieser Film ist der Grund, warum es Rückgaberechte gibt.“ – Programmheft",
      "„Ein Werk von bestechender Einfachheit – es besteht ausschließlich aus Fehlern.“ – Filmfresse"
    ] },
    { ab: 36, texte: [
      "„Solide. Nicht mehr, nicht weniger. Wie ein Handtuch in einem guten Hotel.“ – Veilchen Kurier",
      "„Man kann ihn anschauen. Man kann auch weggucken. Beides ist vertretbar.“ – Blatt 7",
      "„Ein Film, der weiß, was er will – und es trotzdem nicht bekommt.“ – Kinoecho",
      "„Bemüht, bemüht, bemüht. Und in der letzten Szene plötzlich ehrlich.“ – Programmheft",
      "„Die Handlung ist dünn, die Beleuchtung ist gut, die Darsteller sind mutig.“ – Filmfresse",
      "„Ein Film für Leute, die schon alles gesehen haben – und es noch einmal kleiner wollen.“ – Der Nachtkurier"
    ] },
    { ab: 56, texte: [
      "„Ein Film mit Haltung. Die Haltung ist unbequem, aber sie sitzt.“ – Veilchen Kurier",
      "„Überraschend gut. Das liegt an der Besetzung – und daran, dass niemand das Drehbuch erklärt hat.“ – Blatt 7",
      "„Hier stimmt etwas. Man weiß nur nicht genau, ob es Absicht war.“ – Kinoecho",
      "„Ein Film, der mehr kann, als er zeigt. Und mehr zeigt, als er sollte.“ – Programmheft",
      "„Endlich ein Haus, das Filme macht, die man nicht wegsehen muss.“ – Filmfresse",
      "„Die Geschichte ist alt, die Bilder sind neu, das Ergebnis ist ärgerlich gut.“ – Der Nachtkurier"
    ] },
    { ab: 76, texte: [
      "„Ein Meisterwerk aus einem Haus, das niemand auf der Liste hatte. Ich auch nicht. Ich schäme mich.“ – Veilchen Kurier",
      "„Besser als das Haus, in dem er entstanden ist. Das ist ein Kompliment für den Film und eine Beleidigung für das Haus.“ – Blatt 7",
      "„Präzise, böse, traurig, komisch. Kurz: unverschämt gut.“ – Kinoecho",
      "„Fünf Sterne und die Frage, wie viel davon aus Versehen passiert ist.“ – Programmheft",
      "„Endlich ein Grund, das Kino wieder ernst zu nehmen. Und das Haus auch.“ – Filmfresse",
      "„Ich habe geweint. Das lag nicht am Film. Das lag daran, dass ich ihn nicht gemacht habe.“ – Der Nachtkurier"
    ] }
  ];

  /* --------------------------------------------------------------- Helfer */
  function zahl(x, ersatz) {
    return (typeof x === "number" && isFinite(x)) ? x : (ersatz || 0);
  }
  function ganz(x) {
    var n = Math.floor(zahl(x, 0));
    return n < 0 ? 0 : n;
  }
  function runde(x) { return Math.round(x * 100) / 100; }
  function begrenze(x, min, max) {
    return Math.max(min, Math.min(max, zahl(x, min)));
  }

  /* --------------------------------------------------------------- Aufträge
     Kleine Gelegenheiten aus vorhandenen Werten. Ein Auftrag ist kein neues
     Wirtschaftssystem: Er liest Umsatz, Verkäufe, Filme, Personal und Ruf und
     zahlt am Ende aus der normalen Kasse. Fristen laufen in Spielstunden
     (1 Spielstunde = 60 Sekunden); 24 Stunden sind also 24 echte Minuten. */
  var AUFTRAG_MAX_ANGEBOTE = 3;
  var AUFTRAG_MAX_AKTIV = 3;
  var AUFTRAG_STUNDE_MS = STUNDE_SEK * 1000;

  var AUFTRAG_VORLAGEN = {
    umsatz: [
      { geber: "Frau Krüger, Buchhaltung", titel: "Zeile 47 – Sonstiges",
        text: "Die Buchhaltung braucht dringend eine Zeile, die nach „Sonstiges“ aussieht. Erwirtschafte {zielText}, dann fragt hoffentlich niemand nach dem Beleg." },
      { geber: "Herr Kellers, Steuerprüfer", titel: "Betriebsausgabe mit Vibrationsschaden",
        text: "Ein Prüfer mit Aktentasche und schlechter Haltung will {zielText} sehen. Er nennt es „Nachweis der Werbewirksamkeit“. Du nennst es Arbeit." },
      { geber: "Die Nachbarschaftsinitiative", titel: "Weniger reden, mehr Umsatz",
        text: "Die Anwohner wollen endlich Zahlen sehen, damit sie über etwas anderes reden können. {zielText} sollten reichen – und sei es nur, damit der Stammtisch neue Themen hat." }
    ],
    verkauf: [
      { geber: "Bernd, Lager & Verkauf", titel: "Regal der Schande",
        text: "{produkt} liegt seit Wochen im Regal und schaut traurig. Verkaufe {zielText}, bevor Bernd ihm einen Namen gibt und es adoptiert." },
      { geber: "Eine Kundin mit Sonnenbrille", titel: "Diskrete Lieferung",
        text: "Sie will {zielText} von {produkt} – ohne Tüte, ohne Quittung, ohne dass ihr Ex es auf Facebook sieht. Der Ex steht übrigens draußen." },
      { geber: "Bernds Einkaufsberater", titel: "Mengenrabatt mit Bauchgefühl",
        text: "Der Großhandel hatte {produkt} im Sonderangebot. Bernd hat trotzdem zu viel bestellt. Verkaufe {zielText}, dann darf er wieder an die Kasse." }
    ],
    film: [
      { geber: "Ein Filmkritiker mit Rückenschmerzen", titel: "Sitzfleisch für die Kunst",
        text: "Drehe einen Film. Er muss nicht gut sein, aber lang genug, dass der Kritiker seinen Sitz nicht umsonst reserviert hat. {zielText} genügt – der Abspann darf ruhig ehrlich sein." },
      { geber: "Die Filmförderung", titel: "Gesellschaftlich relevant",
        text: "Die Förderung verlangt einen Beitrag über „die Nacht als Ort der Begegnung“. Dreh einen Film, {zielText}. Ein Bordell ist auch Gesellschaft, nur mit besserer Beleuchtung." },
      { geber: "ROSA Pictures, Rechtsabteilung", titel: "Der Verleih wartet",
        text: "Der Verleih hat schon Popcorn bestellt. Bring {zielText} ins Archiv, bevor das Popcorn kalt wird und die Anwälte warm." }
    ],
    personalLevel: [
      { geber: "Omi, Personalleitung", titel: "Nachwuchsförderung mit Kaffee",
        text: "Omi will, dass {person} {level} erreicht. Sie nennt es Fortbildung, meint aber, dass jemand ihren Kaffee nachfüllt und dabei bitte etwas lernt." },
      { geber: "Die Berufsgenossenschaft", titel: "Zertifikat mit Vibrationsschutz",
        text: "Für die Versicherung braucht {person} {level}. Der Kurs heißt „Kundenorientierte Körperarbeit“ und findet hinter dem Vorhang statt." },
      { geber: "Ein Headhunter ohne Termin", titel: "Besser qualifiziert als die Konkurrenz",
        text: "Der Headhunter hat {person} schon dreimal angerufen. Bring {person} auf {level}, dann bleibt vielleicht {person} – und der Headhunter muss sich einen anderen Stuhl suchen." }
    ],
    charLevel: [
      { geber: "Desiree, Garderobe", titel: "Die Hauptrolle ist besetzt",
        text: "Desiree will {level}. Sie hat schon das Kostüm, die Beleuchtung und eine Meinung. Zieh {char} auf {level}, dann darf sie endlich die Hauptrolle spielen – oder zumindest so tun." },
      { geber: "Ein Stammgast mit Karte", titel: "Level für die Stammkundin",
        text: "Ein Stammgast sammelt Level wie andere Briefmarken. {char} soll {level} erreichen. Er bringt auch einen Gutschein mit, den er selbst gemalt hat." },
      { geber: "Die Konkurrenz von gegenüber", titel: "Personal mit Strahlkraft",
        text: "Drüben steht jemand mit mehr Lametta. Bring {char} auf {level}, damit dein Schaufenster nicht wie ein Beichtstuhl wirkt." }
    ],
    ruf: [
      { geber: "Die Lokalzeitung", titel: "Stadtkultur mit roter Laterne",
        text: "Ein Journalist sucht eine Geschichte über „das ehrliche Gewerbe“. Erreiche {zielText}, dann nennt er dich „Stadtkultur“ und nicht „Problemviertel“." },
      { geber: "Die Nachbarschaft", titel: "Beschwerde mit Termin",
        text: "Die Nachbarschaft beschwert sich über den Lärm, den Geruch und die Tatsache, dass es bei dir besser aussieht. Erreiche {zielText}, damit sie sich über etwas anderes beschweren kann." },
      { geber: "Ein PR-Berater im Ruhestand", titel: "Ruft mal wieder an",
        text: "Der PR-Berater sagt, du brauchst {zielText}. Er sagt das zu jedem, aber diesmal hat er recht. Vielleicht." }
    ],
    ladenUmsatz: [
      { geber: "Bernd, hinter der Theke", titel: "Der Umsatz mit dem Summen",
        text: "Im Laden summt etwas, und es ist nicht der Kühlschrank. Erwirtschafte {zielText}, dann kann Bernd das Summen als „Kundenbindung“ verbuchen." },
      { geber: "Eine Lieferantin mit Klemmbrett", titel: "Regal voll, Kasse leer",
        text: "Die Lieferantin will {zielText} im Laden sehen, sonst nimmt sie die Gummihandschuhe wieder mit. Verkaufe etwas, bevor sie mit den Handschuhen spricht." }
    ],
    filmUmsatz: [
      { geber: "Der Verleih", titel: "Lizenz zum Klingeln",
        text: "Der Verleih will {zielText} aus deinen Filmrechten sehen. Er nennt es „Backend“, du nennst es „die Kasse klingelt im Abspann“." },
      { geber: "ROSA Pictures, Buchhaltung", titel: "Der Film, der weiter zahlt",
        text: "Ein Film ist fertig, aber die Buchhaltung will {zielText} aus Lizenzen. Solange das Standbild läuft, läuft auch der Zähler." }
    ]
  };

  var AUFTRAG_TROPHAEEN = {
    umsatz: ["Goldener Korken", "Buchhaltungsorden", "Schuhkarton mit Schleife"],
    verkauf: ["Bernds Ehrenurkunde", "Regalpokal", "Gummihandschuh in Bronze"],
    film: ["Goldene Klappe", "Kritiker-Sitzkissen", "Popcorneimer mit Widmung"],
    personalLevel: ["Opi-Zertifikat", "Kaffeetassen-Diplom", "Fortbildungsstern"],
    charLevel: ["Garderoben-Stern", "Laufsteg-Pin", "Stammgast-Gutschein"],
    ruf: ["Zeitungsausschnitt", "Nachbarschafts-Medaille", "Roter Teppich aus Pappe"],
    ladenUmsatz: ["Summender Kassenzettel", "Theken-Trophäe", "Bernds Lieblingskugel"],
    filmUmsatz: ["Lizenz-Klingel", "Verleih-Pokal", "Abspann-Stern"]
  };

  function auftragNeuerStand(jetzt) {
    return { nr: 0, angebote: [], aktiv: [], erledigt: [], trophaeen: [], seit: zahl(jetzt, Date.now()) };
  }

  function auftragKopie(a) {
    if (!a) return null;
    return JSON.parse(JSON.stringify(a));
  }

  function auftragIndex(liste, id) {
    for (var i = 0; i < liste.length; i++) if (liste[i].id === id) return i;
    return -1;
  }

  function auftragGeldZiel(wert, dauer, bezeichnung) {
    var ziel = Math.max(100, Math.round(zahl(wert, 0) * (2 + Math.random() * 2)));
    return { ziel: ziel, dauer: dauer, extra: {}, zielText: formatGeld(ziel) + " " + bezeichnung };
  }

  function auftragLevelZiel(kandidaten, feld, dauer) {
    if (!kandidaten.length) return null;
    var k = kandidaten[Math.floor(Math.random() * kandidaten.length)];
    var extra = { level: k.level + 1 };
    extra[feld] = k.id;
    extra[feld + "Name"] = k.name;
    return { ziel: 1, dauer: dauer, extra: extra,
      zielText: "Level " + (k.level + 1) + " für " + k.name };
  }

  function auftragBelohnungSauber(b) {
    if (!b || typeof b !== "object") return null;
    var o = {
      geld: Math.max(0, zahl(b.geld, 0)),
      ruf: begrenze(ganz(b.ruf), 0, 10),
      buff: null,
      trophae: typeof b.trophae === "string" ? b.trophae.slice(0, 60) : ""
    };
    if (b.buff && typeof b.buff === "object") {
      o.buff = {
        name: typeof b.buff.name === "string" ? b.buff.name.slice(0, 40) : "Auftragsrausch",
        minuten: begrenze(ganz(b.buff.minuten), 1, 120),
        einnahmen: begrenze(zahl(b.buff.einnahmen, 0), 0, 0.2)
      };
    }
    return o;
  }

  function auftragBelohnungText(b) {
    if (!b) return "keine Belohnung";
    var teile = [];
    if (b.geld > 0) teile.push("+" + formatGeld(b.geld));
    if (b.ruf > 0) teile.push("Ruf +" + b.ruf);
    if (b.buff) teile.push(b.buff.minuten + " min +" + Math.round(b.buff.einnahmen * 100) + " % Einnahmen");
    if (b.trophae) teile.push("Trophäe: " + b.trophae);
    return teile.join(" · ") || "keine Belohnung";
  }

  function auftragSauber(a) {
    if (!a || typeof a !== "object" ||
        !Object.prototype.hasOwnProperty.call(AUFTRAG_VORLAGEN, a.typ)) return null;
    var ziel = zahl(a.ziel, 0);
    if (!(ziel > 0)) return null;
    var roh = a.extra && typeof a.extra === "object" ? a.extra : {};
    var extra = {
      produkt: typeof roh.produkt === "string" ? roh.produkt.slice(0, 40) : "",
      produktName: typeof roh.produktName === "string" ? roh.produktName.slice(0, 80) : "",
      person: typeof roh.person === "string" ? roh.person.slice(0, 40) : "",
      personName: typeof roh.personName === "string" ? roh.personName.slice(0, 80) : "",
      char: typeof roh.char === "string" ? roh.char.slice(0, 40) : "",
      charName: typeof roh.charName === "string" ? roh.charName.slice(0, 80) : "",
      level: Math.max(1, ganz(roh.level))
    };
    if (a.typ === "verkauf" && !sortimentDef(extra.produkt)) return null;
    if (a.typ === "personalLevel" && !personalDef(extra.person)) return null;
    if (a.typ === "charLevel" && !charakterDef(extra.char)) return null;
    var belohnung = auftragBelohnungSauber(a.belohnung);
    if (!belohnung) belohnung = { geld: 0, ruf: 0, buff: null, trophae: "" };
    return {
      id: typeof a.id === "string" && a.id ? a.id.slice(0, 40) : "",
      typ: a.typ,
      titel: typeof a.titel === "string" && a.titel ? a.titel.slice(0, 100) : "Auftrag",
      geber: typeof a.geber === "string" && a.geber ? a.geber.slice(0, 100) : "Unbekannt",
      text: typeof a.text === "string" ? a.text.slice(0, 700) : "",
      zielText: typeof a.zielText === "string" && a.zielText ? a.zielText.slice(0, 140) : "",
      ziel: ziel,
      extra: extra,
      dauer: begrenze(zahl(a.dauer, 24), 1, 120),
      seit: zahl(a.seit, Date.now()),
      bis: Math.max(0, zahl(a.bis, 0)),
      baseline: Math.max(0, zahl(a.baseline, 0)),
      belohnung: belohnung,
      belohnungText: typeof a.belohnungText === "string" && a.belohnungText ? a.belohnungText.slice(0, 220) : auftragBelohnungText(belohnung)
    };
  }

  function auftragSpeicher(a) {
    if (!a) return auftragNeuerStand(Date.now());
    return {
      nr: Math.max(0, ganz(a.nr)),
      angebote: Array.isArray(a.angebote) ? a.angebote : [],
      aktiv: Array.isArray(a.aktiv) ? a.aktiv : [],
      erledigt: Array.isArray(a.erledigt) ? a.erledigt.slice(0, 12) : [],
      trophaeen: Array.isArray(a.trophaeen) ? a.trophaeen.slice(0, 12) : [],
      seit: zahl(a.seit, Date.now())
    };
  }

  function auftragStandSauber(roh, jetzt) {
    var a = auftragNeuerStand(jetzt);
    if (!roh || typeof roh !== "object") return a;
    a.nr = Math.max(0, ganz(roh.nr));
    a.seit = zahl(roh.seit, jetzt);
    function sammle(liste, max) {
      var o = [];
      if (!Array.isArray(liste)) return o;
      for (var i = 0; i < liste.length && o.length < max; i++) {
        var eintrag = auftragSauber(liste[i]);
        if (eintrag) o.push(eintrag);
      }
      return o;
    }
    a.angebote = sammle(roh.angebote, AUFTRAG_MAX_ANGEBOTE);
    a.aktiv = sammle(roh.aktiv, AUFTRAG_MAX_AKTIV);
    for (var j = 0; j < a.aktiv.length; j++) {
      if (!(a.aktiv[j].bis > 0)) a.aktiv[j].bis = jetzt + a.aktiv[j].dauer * AUFTRAG_STUNDE_MS;
    }
    a.erledigt = [];
    if (Array.isArray(roh.erledigt)) {
      for (var k = 0; k < roh.erledigt.length && a.erledigt.length < 12; k++) {
        var e = roh.erledigt[k];
        if (!e || typeof e !== "object" || typeof e.titel !== "string") continue;
        a.erledigt.push({
          titel: e.titel.slice(0, 100),
          geber: typeof e.geber === "string" ? e.geber.slice(0, 100) : "",
          fertig: zahl(e.fertig, 0),
          belohnungText: typeof e.belohnungText === "string" ? e.belohnungText.slice(0, 220) : ""
        });
      }
    }
    a.trophaeen = [];
    if (Array.isArray(roh.trophaeen)) {
      for (var l = 0; l < roh.trophaeen.length && a.trophaeen.length < 12; l++) {
        if (typeof roh.trophaeen[l] === "string") a.trophaeen.push(roh.trophaeen[l].slice(0, 60));
      }
    }
    var alle = a.angebote.concat(a.aktiv);
    for (var m = 0; m < alle.length; m++) {
      var treffer = /^a(\d+)$/.exec(alle[m].id || "");
      if (treffer) a.nr = Math.max(a.nr, parseInt(treffer[1], 10) || 0);
    }
    return a;
  }

  function auftragPersonalKandidaten(s) {
    var o = [];
    for (var i = 0; i < PERSONAL.length; i++) {
      var p = PERSONAL[i];
      if (ganz(s.personal && s.personal[p.id]) < 1) continue;
      var lvl = personalLevelWert(s, p.id);
      if (lvl >= LEVEL_MAX) continue;
      o.push({ id: p.id, name: p.name, level: lvl });
    }
    return o;
  }

  function auftragCharKandidaten(s) {
    var liste = charakterListe(s), o = [];
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].level >= CHARAKTERE_MAX) continue;
      o.push({ id: liste[i].def.id, name: liste[i].def.name, level: liste[i].level });
    }
    return o;
  }

  function auftragFilmMoeglich(s) {
    if (!charakterListe(s).length) return false;
    var genres = filmGenres(s);
    for (var i = 0; i < genres.length; i++) if (genres[i].frei) return true;
    return false;
  }

  function auftragLadenMoeglich(s) {
    if (zahl(s.ladenEinnahmen, 0) > 0) return true;
    for (var i = 0; i < SORTIMENT.length; i++) {
      if (produktBestand(s, SORTIMENT[i].id) > 0) return true;
    }
    return false;
  }

  function auftragTypen(s) {
    var typen = ["umsatz", "verkauf"];
    if (firmenRuf(s) < 100) typen.push("ruf");
    if (auftragPersonalKandidaten(s).length) typen.push("personalLevel");
    if (auftragCharKandidaten(s).length) typen.push("charLevel");
    if (auftragFilmMoeglich(s)) typen.push("film");
    if (auftragLadenMoeglich(s)) typen.push("ladenUmsatz");
    if (filmLizenzAnzahl(s) > 0) typen.push("filmUmsatz");
    return typen;
  }

  function auftragZiel(s, typ) {
    if (typ === "umsatz") return auftragGeldZiel(werte(s).proStunde, 24, "Umsatz");
    if (typ === "ladenUmsatz") return auftragGeldZiel(werte(s).ladenStunde, 24, "Ladenumsatz");
    if (typ === "filmUmsatz") return auftragGeldZiel(werte(s).filmStunde, 24, "Filmumsatz");
    if (typ === "film") return { ziel: 1, dauer: 36, extra: {}, zielText: "1 fertiger Film" };
    if (typ === "personalLevel") return auftragLevelZiel(auftragPersonalKandidaten(s), "person", 30);
    if (typ === "charLevel") return auftragLevelZiel(auftragCharKandidaten(s), "char", 30);
    if (typ === "ruf") {
      var ruf = firmenRuf(s);
      var ziel = Math.min(8, 4 + Math.floor(Math.random() * 5), 100 - ruf);
      if (ziel < 1) return null;
      return { ziel: ziel, dauer: 36, extra: {},
        zielText: "Ruf +" + ziel + " (auf " + (ruf + ziel) + ")" };
    }
    if (typ === "verkauf") {
      var kandidaten = [], alle = [], i;
      for (i = 0; i < SORTIMENT.length; i++) {
        var p = SORTIMENT[i];
        alle.push(p);
        if (produktBestand(s, p.id) > 0) kandidaten.push(p);
      }
      if (!kandidaten.length) kandidaten = alle;
      if (!kandidaten.length) return null;
      p = kandidaten[Math.floor(Math.random() * kandidaten.length)];
      var anzahl = p.selten ? 1 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 5);
      return { ziel: anzahl, dauer: 18, extra: { produkt: p.id, produktName: p.name },
        zielText: anzahl + " × " + p.name };
    }
    return null;
  }

  function auftragBelohnung(s, typ, ziel, extra) {
    extra = extra || {};
    var b = { geld: 0, ruf: 0, buff: null, trophae: "" };
    var stufe = Math.max(1, ganz(s.stufe)), level = begrenze(ganz(extra.level), 1, 50);
    if (typ === "umsatz") { b.geld = Math.max(80, Math.round(ziel * 0.3)); }
    else if (typ === "verkauf") {
      var p = sortimentDef(extra.produkt);
      b.geld = Math.max(80, Math.round(ziel * (p ? p.verkauf : 30) * 0.35));
    } else if (typ === "film") { b.geld = 800 + stufe * 100; b.ruf = 2; }
    else if (typ === "personalLevel") { b.geld = 200 + level * 100; }
    else if (typ === "charLevel") { b.geld = 250 + level * 120; }
    else if (typ === "ruf") { b.geld = 300 + stufe * 80; }
    else if (typ === "ladenUmsatz") { b.geld = Math.max(80, Math.round(ziel * 0.2)); }
    else if (typ === "filmUmsatz") { b.geld = Math.max(100, Math.round(ziel * 0.15)); }
    if (typ !== "ruf" && Math.random() < 0.45) b.ruf = 1;
    if (Math.random() < 0.3) b.buff = { name: "Auftragsrausch", minuten: 20, einnahmen: 0.03 };
    var liste = AUFTRAG_TROPHAEEN[typ];
    if (Math.random() < 0.5 && liste && liste.length) {
      b.trophae = liste[Math.floor(Math.random() * liste.length)];
    }
    return b;
  }

  function auftragNeu(s, typ, jetzt) {
    var info = auftragZiel(s, typ);
    if (!info) return null;
    var vorlagen = AUFTRAG_VORLAGEN[typ];
    if (!vorlagen || !vorlagen.length) return null;
    var v = vorlagen[Math.floor(Math.random() * vorlagen.length)];
    var extra = info.extra || {};
    var map = {
      zielText: info.zielText,
      produkt: extra.produktName || "der Artikel",
      person: extra.personName || "die Kraft",
      char: extra.charName || "die Hauptdarstellerin",
      level: "Level " + (extra.level || 1)
    };
    var text = String(v.text).replace(/\{(\w+)\}/g, function (treffer, key) {
      return map[key] !== undefined ? map[key] : treffer;
    });
    s.auftraege.nr = Math.max(0, ganz(s.auftraege.nr)) + 1;
    var belohnung = auftragBelohnung(s, typ, info.ziel, extra);
    return {
      id: "a" + s.auftraege.nr,
      typ: typ,
      titel: v.titel,
      geber: v.geber,
      text: text.slice(0, 700),
      zielText: info.zielText,
      ziel: info.ziel,
      extra: extra,
      dauer: info.dauer,
      seit: jetzt,
      bis: 0,
      baseline: 0,
      belohnung: belohnung,
      belohnungText: auftragBelohnungText(belohnung)
    };
  }

  function auftragAngeboteFuellen(s, jetzt) {
    var a = s.auftraege, typen = auftragTypen(s), versuche = 0;
    while (a.angebote.length < AUFTRAG_MAX_ANGEBOTE && versuche < 24) {
      var belegt = {};
      for (var i = 0; i < a.angebote.length; i++) belegt[a.angebote[i].typ] = true;
      var frei = [];
      for (i = 0; i < typen.length; i++) if (!belegt[typen[i]]) frei.push(typen[i]);
      var pool = frei.length ? frei : typen;
      var typ = pool[Math.floor(Math.random() * pool.length)];
      var neu = auftragNeu(s, typ, jetzt);
      if (neu) a.angebote.push(neu);
      versuche++;
    }
    /* Falls eine Produkt- oder Filmaufgabe gerade nicht möglich ist, liegt
       wenigstens noch ein zweites Umsatzangebot auf dem Tisch. */
    while (a.angebote.length < 2) {
      var ersatz = auftragNeu(s, "umsatz", jetzt);
      if (!ersatz) break;
      a.angebote.push(ersatz);
    }
  }

  function auftragSicherstellen(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    if (!s) return auftragNeuerStand(t);
    if (!s.auftraege) s.auftraege = auftragNeuerStand(t);
    auftragAngeboteFuellen(s, t);
    return s.auftraege;
  }

  function auftragBasis(s, a) {
    if (!a) return 0;
    if (a.typ === "umsatz") return Math.max(0, zahl(s.gesamtEinnahmen, 0));
    if (a.typ === "verkauf") return Math.max(0, ganz(s.verkauft && s.verkauft[a.extra.produkt]));
    if (a.typ === "film") return filmArchivAnzahl(s);
    if (a.typ === "personalLevel") return personalLevelWert(s, a.extra.person);
    if (a.typ === "charLevel") return charakterLevel(s, a.extra.char);
    if (a.typ === "ruf") return firmenRuf(s);
    if (a.typ === "ladenUmsatz") return Math.max(0, zahl(s.ladenEinnahmen, 0));
    if (a.typ === "filmUmsatz") return Math.max(0, filmGesamtEinnahmen(s));
    return 0;
  }

  function auftragWert(s, a) {
    if (!a) return 0;
    return Math.max(0, auftragBasis(s, a) - zahl(a.baseline, 0));
  }

  function auftragFortschrittText(a, wert) {
    var n = Math.round(wert);
    if (a.typ === "umsatz" || a.typ === "ladenUmsatz" || a.typ === "filmUmsatz") {
      return formatGeld(wert) + " / " + formatGeld(a.ziel);
    }
    if (a.typ === "ruf") return "Ruf +" + n + " / +" + a.ziel;
    if (a.typ === "verkauf") return n + " / " + a.ziel + " verkauft";
    if (a.typ === "film") return n + " / " + a.ziel + " Film" + (a.ziel === 1 ? "" : "e");
    if (a.typ === "personalLevel" || a.typ === "charLevel") return "Level +" + n + " / +" + a.ziel;
    return n + " / " + a.ziel;
  }

  function auftraegeInfo(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    var a = auftragSicherstellen(s, t);
    var info = {
      maxAngebote: AUFTRAG_MAX_ANGEBOTE, maxAktiv: AUFTRAG_MAX_AKTIV,
      angebote: [], aktiv: [], erledigt: [], trophaeen: a.trophaeen.slice(0, 12)
    };
    function aufbereiten(roh, istAktiv) {
      var o = auftragKopie(roh);
      o.fortschritt = istAktiv ? auftragWert(s, roh) : 0;
      o.pct = istAktiv ? Math.max(0, Math.min(100, Math.round(o.fortschritt / Math.max(1, roh.ziel) * 100))) : 0;
      o.fortschrittText = istAktiv ? auftragFortschrittText(roh, o.fortschritt) : roh.zielText;
      o.fristText = roh.dauer + " Spielstunden";
      o.restText = istAktiv && roh.bis > 0 ? formatDauer((roh.bis - t) / 1000) : "";
      return o;
    }
    for (var i = 0; i < a.angebote.length; i++) info.angebote.push(aufbereiten(a.angebote[i], false));
    for (i = 0; i < a.aktiv.length; i++) info.aktiv.push(aufbereiten(a.aktiv[i], true));
    info.erledigt = a.erledigt.slice(0, 6);
    return info;
  }

  function auftragAnnehmen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now()), a = auftragSicherstellen(s, t);
    if (a.aktiv.length >= AUFTRAG_MAX_AKTIV) return { ok: false, grund: "voll" };
    var index = auftragIndex(a.angebote, id);
    if (index < 0) return { ok: false, grund: "weg" };
    var auftrag = auftragKopie(a.angebote[index]);
    a.angebote.splice(index, 1);
    auftrag.seit = t;
    auftrag.bis = t + auftrag.dauer * AUFTRAG_STUNDE_MS;
    auftrag.baseline = auftragBasis(s, auftrag);
    a.aktiv.push(auftrag);
    auftragAngeboteFuellen(s, t);
    return { ok: true, auftrag: auftrag };
  }

  function auftragAblehnen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now()), a = auftragSicherstellen(s, t);
    var index = auftragIndex(a.angebote, id);
    if (index < 0) return { ok: false, grund: "weg" };
    var weg = a.angebote.splice(index, 1)[0];
    auftragAngeboteFuellen(s, t);
    return { ok: true, auftrag: weg };
  }

  function auftragWechseln(s, id, jetzt) {
    var t = zahl(jetzt, Date.now()), a = auftragSicherstellen(s, t);
    var index = auftragIndex(a.angebote, id);
    if (index < 0) return { ok: false, grund: "weg" };
    var alt = a.angebote.splice(index, 1)[0];
    var typen = auftragTypen(s), pool = [];
    for (var i = 0; i < typen.length; i++) if (typen[i] !== alt.typ) pool.push(typen[i]);
    if (!pool.length) pool = typen;
    var neu = auftragNeu(s, pool[Math.floor(Math.random() * pool.length)], t);
    if (neu) a.angebote.splice(index, 0, neu);
    auftragAngeboteFuellen(s, t);
    return neu ? { ok: true, auftrag: neu } : { ok: false, grund: "keiner" };
  }

  function auftragAbbrechen(s, id, jetzt) {
    var a = auftragSicherstellen(s, jetzt);
    var index = auftragIndex(a.aktiv, id);
    if (index < 0) return { ok: false, grund: "weg" };
    var weg = a.aktiv.splice(index, 1)[0];
    return { ok: true, auftrag: weg };
  }

  function auftragBelohnungAnwenden(s, a, jetzt) {
    var b = a.belohnung || {};
    if (b.geld > 0) {
      s.geld += b.geld;
      s.gesamtEinnahmen += b.geld;
    }
    if (b.ruf > 0) firmenRufAendern(s, b.ruf);
    if (b.buff) szeneBuffGeben(s, b.buff, jetzt);
    if (b.trophae) {
      if (s.auftraege.trophaeen.indexOf(b.trophae) < 0) s.auftraege.trophaeen.unshift(b.trophae);
      s.auftraege.trophaeen = s.auftraege.trophaeen.slice(0, 12);
    }
    return a.belohnungText || auftragBelohnungText(b);
  }

  function auftraegePruefen(s, jetzt) {
    var t = zahl(jetzt, Date.now()), a = auftragSicherstellen(s, t);
    var erledigt = [], verfallen = [];
    for (var i = a.aktiv.length - 1; i >= 0; i--) {
      var akt = a.aktiv[i];
      if (akt.bis > 0 && t > akt.bis) {
        a.aktiv.splice(i, 1);
        verfallen.push(akt);
        chronik(s, "Auftrag „" + akt.titel + "“ ist ohne Folgen verfallen. " +
          akt.geber + " hat es gesehen und schweigt – das ist fast schlimmer.", t);
        continue;
      }
      if (auftragWert(s, akt) >= akt.ziel) {
        var belohnungText = auftragBelohnungAnwenden(s, akt, t);
        a.aktiv.splice(i, 1);
        a.erledigt.unshift({
          titel: akt.titel, geber: akt.geber, fertig: t,
          belohnungText: belohnungText
        });
        a.erledigt = a.erledigt.slice(0, 12);
        erledigt.push({ titel: akt.titel, geber: akt.geber, belohnungText: belohnungText });
        chronik(s, "Auftrag erledigt: „" + akt.titel + "“ – " + akt.geber +
          " zahlt mit einem Grinsen, das später Ärger macht. " + belohnungText, t);
      }
    }
    auftragAngeboteFuellen(s, t);
    return { erledigt: erledigt, verfallen: verfallen };
  }

  function neuerWeltStand() {
    return { szene: "rotlichtviertel", besucht: { rotlichtviertel: true }, inventar: {}, flags: {}, debug: false,
      vermittlungBis: {}, besucher: {}, anwerbeCafe: [] };
  }

  /* Die Spielwelt hält nur Szenenwahl, Besuche, Gegenstände und Flags. Alle
     Geld-, Personal- und Fortschrittsdaten bleiben in den bestehenden Feldern. */
  function weltStandSauber(roh) {
    var w = neuerWeltStand();
    if (!roh || typeof roh !== "object") return w;
    if (typeof roh.szene === "string" && /^[a-z0-9-]{1,32}$/.test(roh.szene)) w.szene = roh.szene;
    if (roh.besucht && typeof roh.besucht === "object") {
      for (var b in roh.besucht) {
        if (roh.besucht[b] === true && /^[a-z0-9-]{1,32}$/.test(b)) w.besucht[b] = true;
      }
    }
    w.besucht.rotlichtviertel = true;
    if (roh.inventar && typeof roh.inventar === "object") {
      for (var id in roh.inventar) {
        if (!/^[a-z0-9-]{1,40}$/.test(id)) continue;
        var n = Math.floor(zahl(roh.inventar[id], 0));
        if (n > 0) w.inventar[id] = Math.min(99, n);
      }
    }
    if (roh.flags && typeof roh.flags === "object") {
      for (var f in roh.flags) {
        if (roh.flags[f] === true && /^[a-z0-9_-]{1,40}$/.test(f)) w.flags[f] = true;
      }
    }
    w.vermittlungBis = {};
    if (roh.vermittlungBis && typeof roh.vermittlungBis === "object") {
      for (var vb in roh.vermittlungBis) {
        if (!/^[a-z0-9-]{1,40}$/.test(vb)) continue;
        var bis = zahl(roh.vermittlungBis[vb], 0);
        if (bis > 0 && isFinite(bis)) w.vermittlungBis[vb] = Math.min(bis, 4102444800000);
      }
    }
    w.debug = roh.debug === true;
    /* Wechselnde Besucher je Ort und die Café-Kandidatenliste sind reine
       Anzeige-Zustände; sie werden nur als gültige Kennungen übernommen. */
    w.besucher = {};
    if (roh.besucher && typeof roh.besucher === "object") {
      for (var bo in roh.besucher) {
        if (!Object.prototype.hasOwnProperty.call(roh.besucher, bo) || !/^(cafe|rotlichtviertel|bahnhof|bahnhofsviertel|unterfuehrung|kneipe)$/.test(bo)) continue;
        var bl = roh.besucher[bo];
        if (!Array.isArray(bl)) continue;
        var blSauber = [];
        for (var bi = 0; bi < bl.length && blSauber.length < 8; bi++) {
          if (typeof bl[bi] === "string" && /^[a-z0-9-]{1,32}$/.test(bl[bi]) && blSauber.indexOf(bl[bi]) < 0) blSauber.push(bl[bi]);
        }
        if (blSauber.length) w.besucher[bo] = blSauber;
      }
    }
    w.anwerbeCafe = [];
    if (Array.isArray(roh.anwerbeCafe)) {
      for (var ac = 0; ac < roh.anwerbeCafe.length && w.anwerbeCafe.length < 3; ac++) {
        var acid = roh.anwerbeCafe[ac];
        if (typeof acid === "string" && /^[a-z0-9-]{1,32}$/.test(acid) && w.anwerbeCafe.indexOf(acid) < 0) w.anwerbeCafe.push(acid);
      }
    }
    return w;
  }

  function neuerStand(jetzt) {
    var t = zahl(jetzt, Date.now());
    var s = {
      v: VERSION,
      geld: 5,
      gesamtEinnahmen: 0,
      gesamtAusgaben: 0,
      personal: {},
      charaktere: {},
      portraits: neuePortraitZuordnung(),
      ruf: 50,
      zimmer: 0,
      gebaeude: "",
      anlagen: { buero: false, fotostudio: false, filmstudio: false, gastraum: false, hotel: false },
      hausRaeume: neueHausRaeume(),
      personalLevel: {},
      personalUpgrades: {},
      upgrades: {},
      erfolge: {},
      kondome: 0,
      kondomeGekauft: 0,
      lager: { gleit: 0, spielzeug: 0, dessous: 0, pflege: 0 },
      sortiment: {},
      fachAusbau: 0,
      verkauft: {},
      ladenEinnahmen: 0,
      neuheitBis: {},
      lieferungen: {},
      laune: 72,
      kundenzufriedenheit: 68,
      wunsch: null,
      stammkunden: [],
      stammpunkte: 0,
      abend: { runde: 0, gaeste: [], start: 0, fertig: false, perfekt: false, serie: 0 },
      abendGunst: {},
      film: filmNeuerStand(),
      studioAuftraege: [],
      filmErfahrung: {},
      stufe: 1,
      standorte: 0,
      klicks: 0,
      gespielt: 0,
      bereit: { hand: 0, extra: 0 },
      letzte: t,
      start: t,
      pausiert: false,
      berndRang: 0,
      sexshopBesitz: false,
      chefRang: 0,
      schwarzStufe: 0,
      schwarz: { bestand: {}, lieferungen: {}, rest: 0 },
      schwarzOmi: "",
      schwarzAlarm: 0,
      schwarzNaechstes: 0,
      schwarzEinnahmen: 0,
      einfluss: 0,
      schrecken: 0,
      szeneKontakte: 0,
      szeneKritiker: 0,
      szeneBiker: 0,
      szeneBuffs: [],
      szeneBis: {},
      naechstesEreignis: t + 120000,
      naechsteMeldung: t + 45000,
      naechsteEntscheidung: t + 150000,
      entscheidung: null,
      ereignisGesehen: [],
      meldungGesehen: [],
      chronikNeu: 0,
      chronik: [],
      auftraege: auftragNeuerStand(t),
      welt: neuerWeltStand(),
      bericht: null
    };
    for (var i = 0; i < PERSONAL.length; i++) {
      s.personal[PERSONAL[i].id] = 0;
      s.personalLevel[PERSONAL[i].id] = 1;
      s.personalUpgrades[PERSONAL[i].id] = {};
    }
    auftragAngeboteFuellen(s, t);
    return s;
  }

  function personalDef(id) {
    for (var i = 0; i < PERSONAL.length; i++) if (PERSONAL[i].id === id) return PERSONAL[i];
    return null;
  }
  var PERSONAL_BEREICH = {
    bea: "fotostudio", krueger: "buero", ali: "buero", bohne: "buero",
    steffi: "buero", glanz: "buero", guenther: "buero", family: "buero",
    filz: "buero", conny: "hotel", concierge: "hotel"
  };
  function personalFehlt(s, p) {
    var fehlt = [], b = PERSONAL_BEREICH[p.id] || "";
    if (b) {
      if (!anlageGebaut(s, b)) fehlt.push(anlageDef(b).name + " eingerichtet");
    } else {
      var gi = Math.max(0, (ganz(p.ab) || 1) - 2);
      if (gebaeudeIndex(s) < gi) fehlt.push("Gebäude: " + GEBAEUDE[Math.min(GEBAEUDE.length - 1, gi)].name);
    }
    return fehlt;
  }
  function upgradeDef(id) {
    for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) return UPGRADES[i];
    return null;
  }
  /* Natürliche Bedingungen einer Ausstattung: Gebäude, Bereich oder Sexshop. */
  function upgradeFehlt(s, u) {
    var fehlt = [], bed = (u && u.bed) || {};
    if (bed.sexshop && !sexshopBesitz(s)) fehlt.push("Sexshop übernommen");
    if (bed.buero && !anlageGebaut(s, "buero")) fehlt.push("Büro eingerichtet");
    if (bed.fotostudio && !anlageGebaut(s, "fotostudio")) fehlt.push("Fotostudio eingerichtet");
    if (bed.filmstudio && !anlageGebaut(s, "filmstudio")) fehlt.push("Filmstudio eingerichtet");
    if (bed.gastraum && !anlageGebaut(s, "gastraum")) fehlt.push("Gastraum eingerichtet");
    if (bed.hotel && !anlageGebaut(s, "hotel")) fehlt.push("Hotelbereich eingerichtet");
    if (bed.gebaeude) {
      var g = GEBAEUDE[Math.min(GEBAEUDE.length - 1, bed.gebaeude)];
      if (gebaeudeIndex(s) < bed.gebaeude) fehlt.push("Gebäude: " + g.name);
    }
    return fehlt;
  }
  function anzahlPersonal(s) {
    var n = 0;
    for (var i = 0; i < PERSONAL.length; i++) n += ganz(s.personal[PERSONAL[i].id]);
    return n;
  }
  function anzahlUpgrades(s) {
    var n = 0;
    for (var i = 0; i < UPGRADES.length; i++) if (s.upgrades[UPGRADES[i].id]) n++;
    return n;
  }

  /* ----------------------------------------------------- Produktboni & Sets */
  function setDef(id) {
    for (var i = 0; i < SETS.length; i++) if (SETS[i].id === id) return SETS[i];
    return null;
  }

  function produktBestand(s, id) {
    return ganz(s && s.sortiment && s.sortiment[id]);
  }

  function produktMax(p) {
    var standard = p && p.selten ? 2 : 4;
    return Math.max(1, ganz(p && p.max) || standard);
  }

  function sortimentAnzahl(s) {
    var n = 0;
    for (var i = 0; i < SORTIMENT.length; i++) n += produktBestand(s, SORTIMENT[i].id);
    return n;
  }

  function sortimentAktiv(s) {
    var n = 0;
    for (var i = 0; i < SORTIMENT.length; i++) if (produktBestand(s, SORTIMENT[i].id) > 0) n++;
    return n;
  }

  function setAktiv(s, set) {
    if (!set || !set.teile) return false;
    for (var i = 0; i < set.teile.length; i++) if (produktBestand(s, set.teile[i]) < 1) return false;
    return true;
  }

  function fachBasis() {
    return FACH_MAX * LAGER.length;
  }

  function fachMax(s) {
    var n = fachBasis();
    for (var i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      if (s && s.upgrades && s.upgrades[u.id] && u.art === "fach") n += zahl(u.plaetze, 0);
    }
    n += Math.max(0, ganz(s && s.fachAusbau)) * FACH_AUSBAU_PLAETZE;
    return n;
  }

  function fachBelegt(s) {
    return sortimentAnzahl(s);
  }

  function fachFrei(s) {
    return Math.max(0, fachMax(s) - fachBelegt(s));
  }

  function fachKosten(s) {
    var n = Math.max(0, ganz(s && s.fachAusbau));
    return runde(FACH_AUSBAU_PREIS * Math.pow(FACH_AUSBAU_FAKTOR, n));
  }

  function fachKaufen(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (!sexshopBesitz(s)) return { ok: false, grund: "kein-besitz" };
    var preis = fachKosten(s);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.fachAusbau = Math.max(0, ganz(s.fachAusbau)) + 1;
    erfolgePruefen(s, t);
    return { ok: true, preis: preis, plaetze: FACH_AUSBAU_PLAETZE,
      fachMax: fachMax(s), fachFrei: fachFrei(s), lagerbestand: fachBelegt(s) };
  }

  function produktBoni(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    var o = {
      einnahme: 0, aktion: 0, trinkgeld: 0, cooldown: 0,
      cooldownHand: 0, cooldownExtra: 0, laune: 0, kunden: 0,
      paar: 0, selten: 0, zusatz: 0, event: 0, wunsch: 0, laden: 0,
      produkte: [], sets: [], neuheiten: 0
    };
    function add(e, faktor) {
      if (!e) return;
      o.einnahme += zahl(e.einnahme, 0) * faktor;
      o.aktion += zahl(e.aktion, 0) * faktor;
      o.trinkgeld += zahl(e.trinkgeld, 0) * faktor;
      o.cooldown += zahl(e.cooldown, 0) * faktor;
      o.cooldownHand += zahl(e.cooldownHand, 0) * faktor;
      o.cooldownExtra += zahl(e.cooldownExtra, 0) * faktor;
      o.laune += zahl(e.laune, 0) * faktor;
      o.kunden += zahl(e.kunden, 0) * faktor;
      o.paar += zahl(e.paar, 0) * faktor;
      o.selten += zahl(e.selten, 0) * faktor;
      o.zusatz += zahl(e.zusatz, 0) * faktor;
      o.event += zahl(e.event, 0) * faktor;
      o.wunsch += zahl(e.wunsch, 0) * faktor;
      o.laden += zahl(e.laden, 0) * faktor;
    }
    for (var i = 0; i < SORTIMENT.length; i++) {
      var p = SORTIMENT[i];
      var bestand = produktBestand(s, p.id);
      if (bestand < 1) continue;
      var bis = zahl(s.neuheitBis && s.neuheitBis[p.id], 0);
      var faktor = bis > t ? 2 : 1;
      if (faktor > 1) o.neuheiten++;
      add(p.effekt, faktor);
      o.produkte.push({ def: p, bestand: bestand, faktor: faktor, neuheitBis: bis });
    }
    for (i = 0; i < SETS.length; i++) {
      var set = SETS[i];
      if (!setAktiv(s, set)) continue;
      add(set.effekt, 1);
      o.sets.push({ def: set });
    }
    o.einnahme = Math.min(0.15, o.einnahme);
    o.aktion = Math.min(0.30, o.aktion);
    o.trinkgeld = Math.min(0.35, o.trinkgeld);
    o.cooldown = Math.min(0.30, o.cooldown);
    o.cooldownHand = Math.min(0.35, o.cooldownHand);
    o.cooldownExtra = Math.min(0.35, o.cooldownExtra);
    o.laune = Math.min(2.5, o.laune);
    o.kunden = Math.min(2.0, o.kunden);
    o.paar = Math.min(0.30, o.paar);
    o.selten = Math.min(0.35, o.selten);
    o.zusatz = Math.min(0.12, o.zusatz);
    o.event = Math.min(0.50, o.event);
    o.wunsch = Math.min(0.35, o.wunsch);
    o.laden = Math.min(0.60, o.laden);
    o.anzahl = o.produkte.length;
    return o;
  }

  function wunschProdukte(w) {
    var liste = [], p;
    if (!w) return liste;
    p = sortimentDef(w.id);
    if (p) liste.push(p);
    if (w.partnerId && w.partnerId !== w.id) {
      p = sortimentDef(w.partnerId);
      if (p) liste.push(p);
    }
    return liste;
  }

  function wunschName(w) {
    var liste = wunschProdukte(w), namen = [];
    for (var i = 0; i < liste.length; i++) namen.push(liste[i].name);
    return namen.join(" + ");
  }

  function wunschFehlt(s, w) {
    var liste = wunschProdukte(w), fehlt = [];
    for (var i = 0; i < liste.length; i++) {
      if (produktBestand(s, liste[i].id) < 1) fehlt.push(liste[i].name);
    }
    return fehlt;
  }

  function wunschKategorien(w) {
    var liste = wunschProdukte(w), kats = [];
    for (var i = 0; i < liste.length; i++) {
      if (kats.indexOf(liste[i].kategorie) < 0) kats.push(liste[i].kategorie);
    }
    return kats;
  }

  function wunschMatch(s, w) {
    var kats = wunschKategorien(w), eintraege = [], summe = 0;
    for (var i = 0; i < PERSONAL.length; i++) {
      var p = PERSONAL[i];
      var koepfe = personalKopfZahl(s, p);
      if (koepfe < 1) continue;
      var eigene = personalMatchKategorien(p.id), passt = [];
      for (var k = 0; k < eigene.length; k++) {
        if (kats.indexOf(eigene[k]) >= 0) passt.push(eigene[k]);
      }
      if (!passt.length) continue;
      var lvl = personalLevelWert(s, p.id);
      var bonus = koepfe * personalMatchProKopf(lvl);
      summe += bonus;
      eintraege.push({ id: p.id, name: p.name, level: lvl, koepfe: koepfe,
        kategorien: passt, bonus: bonus,
        text: p.name + " ×" + koepfe + " +" + personalProzentText(bonus) });
    }
    var texte = [];
    for (i = 0; i < eintraege.length; i++) texte.push(eintraege[i].text);
    return { bonus: Math.min(WUNSCH_MATCH_MAX, summe), roh: summe,
      gekappt: summe > WUNSCH_MATCH_MAX + 1e-9, eintraege: eintraege,
      kategorien: kats, text: texte.join(" · ") };
  }

  function wunschMatchZug(s, kategorie) {
    var summe = 0;
    for (var i = 0; i < PERSONAL.length; i++) {
      var p = PERSONAL[i], koepfe = personalKopfZahl(s, p);
      if (koepfe < 1) continue;
      if (personalMatchKategorien(p.id).indexOf(kategorie) < 0) continue;
      summe += koepfe * personalMatchZugProKopf(personalLevelWert(s, p.id));
    }
    return Math.min(WUNSCH_MATCH_ZUG_MAX, summe);
  }

  /* Der Wunschbonus setzt sich aus vier Quellen zusammen. Diese Aufschlüsselung
     speist den Preis und die Anzeige in der Wunschkarte, damit die Summe
     nachvollziehbar bleibt. */
  function wunschBonusQuellen(s, w, jetzt) {
    var o = { personal: 0, produkte: 0, match: 0, stamm: 0,
      roh: 0, bonus: 0, gekappt: false };
    if (!w) return o;
    var b = produktBoni(s, jetzt);
    var pers = personalBoni(s);
    var kategorien = {};
    var liste = wunschProdukte(w);
    for (var i = 0; i < liste.length; i++) kategorien[liste[i].kategorie] = true;
    o.personal = pers.wunsch + pers.trinkgeld;
    o.produkte = b.trinkgeld;
    for (i = 0; i < b.produkte.length; i++) {
      var e = b.produkte[i].def.effekt;
      if (!e || !e.wunsch) continue;
      var passt = true;
      if (e.kategorien && e.kategorien.length) {
        passt = false;
        for (var k = 0; k < e.kategorien.length; k++) if (kategorien[e.kategorien[k]]) passt = true;
      }
      if (passt) o.produkte += e.wunsch * b.produkte[i].faktor;
    }
    if (w.set) {
      var set = setDef(w.set);
      if (set && setAktiv(s, set)) {
        o.produkte += zahl(set.wunschBonus, 0);
        o.produkte += zahl(set.effekt && set.effekt.wunsch, 0);
      }
    }
    o.match = wunschMatch(s, w).bonus;
    o.stamm = stammkundenBonus(s).wunsch;
    o.roh = o.personal + o.produkte + o.match + o.stamm;
    o.bonus = Math.min(0.85, o.roh);
    o.gekappt = o.roh > 0.85 + 1e-9;
    return o;
  }

  function wunschBonusWert(s, w, jetzt) {
    return wunschBonusQuellen(s, w, jetzt).bonus;
  }

  function wunschPreis(s, w, jetzt) {
    var liste = wunschProdukte(w), basis = 0;
    for (var i = 0; i < liste.length; i++) basis += liste[i].verkauf;
    var quellen = wunschBonusQuellen(s, w, jetzt);
    return { basis: basis, bonus: quellen.bonus, gesamt: runde(basis * (1 + quellen.bonus)),
      match: wunschMatch(s, w), stamm: stammkundenBonus(s), quellen: quellen };
  }

  function prozentText(x) { return Math.round(zahl(x, 0) * 100) + " %"; }

  function effektWorte(p) {
    var e = p && p.effekt ? p.effekt : {};
    var teile = [];
    if (e.einnahme) teile.push("+" + prozentText(e.einnahme) + " Einnahmen");
    if (e.laden) teile.push("+" + prozentText(e.laden) + " Ladenumsatz");
    if (e.aktion) teile.push("+" + prozentText(e.aktion) + " auf Handarbeit & Zusatzgeschäft");
    if (e.cooldown) teile.push("−" + prozentText(e.cooldown) + " Abklingzeit (beide)");
    if (e.cooldownHand) teile.push("−" + prozentText(e.cooldownHand) + " Abklingzeit Handarbeit");
    if (e.cooldownExtra) teile.push("−" + prozentText(e.cooldownExtra) + " Abklingzeit Zusatzgeschäft");
    if (e.trinkgeld) teile.push("+" + prozentText(e.trinkgeld) + " Trinkgeld auf Wünsche");
    if (e.laune) teile.push("+" + Math.round(e.laune * 10) / 10 + " Laune pro Aktion");
    if (e.kunden) teile.push("+" + Math.round(e.kunden * 10) / 10 + " Kundenzufriedenheit pro Wunsch");
    if (e.paar) teile.push("+" + prozentText(e.paar) + " Chance auf Paar-Wünsche");
    if (e.selten) teile.push("+" + prozentText(e.selten) + " Chance auf besondere Wünsche");
    if (e.zusatz) teile.push(prozentText(e.zusatz) + " Chance auf Zusatzverkauf");
    if (e.event) teile.push("+" + prozentText(e.event) + " Ereignisgeld");
    if (e.wunsch) teile.push("+" + prozentText(e.wunsch) + (e.kategorien && e.kategorien.length ? " auf Wünsche: " + e.kategorien.join(" & ") : " auf alle Wünsche"));
    return teile;
  }

  function effektKurz(p) {
    var teile = effektWorte(p);
    return teile.length ? teile[0].replace("Handarbeit & Zusatzgeschäft", "Aktionen") : "Sammlerstück ohne Nebenwirkung";
  }

  function setWirkungText(set) {
    if (!set) return "";
    var e = set.effekt || {}, teile = [];
    if (e.einnahme) teile.push("+" + prozentText(e.einnahme) + " Einnahmen");
    if (e.aktion) teile.push("+" + prozentText(e.aktion) + " auf Aktionen");
    if (e.cooldown) teile.push("−" + prozentText(e.cooldown) + " Abklingzeit");
    if (e.trinkgeld) teile.push("+" + prozentText(e.trinkgeld) + " Trinkgeld");
    if (e.laune) teile.push("+" + Math.round(e.laune * 10) / 10 + " Laune pro Aktion");
    if (e.kunden) teile.push("+" + Math.round(e.kunden * 10) / 10 + " Kundenlaune pro Wunsch");
    if (e.paar) teile.push("+" + prozentText(e.paar) + " Paar-Chance");
    if (e.zusatz) teile.push(prozentText(e.zusatz) + " Zusatzverkauf-Chance");
    if (e.event) teile.push("+" + prozentText(e.event) + " Ereignisgeld");
    if (e.wunsch) teile.push("+" + prozentText(e.wunsch) + " auf passende Wünsche");
    return teile.join(" · ");
  }

  /* Ein Tagesangebot ist reproduzierbar: gleicher Kalendertag, gleiche drei
     Artikel. So sieht die Kundschaft morgens dasselbe Schild wie abends. */
  function tagesAngebotIds(jetzt, stufe) {
    var dt = new Date(zahl(jetzt, Date.now()));
    var tag = dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate();
    var seed = (tag * 9301 + 49297) % 233280;
    var ids = [], idx, schutz = 0;
    /* Produkte hängen nicht mehr an einer Stufe: Alles, was im Laden
       verfügbar ist, kann auch Tagesangebot werden. */
    var kandidaten = SORTIMENT.slice();
    while (ids.length < 3 && schutz < 30) {
      seed = (seed * 9301 + 49297) % 233280;
      idx = seed % kandidaten.length;
      if (ids.indexOf(kandidaten[idx].id) < 0) ids.push(kandidaten[idx].id);
      schutz++;
    }
    return ids;
  }

  function tagesAngebotEnde(jetzt) {
    var d = new Date(zahl(jetzt, Date.now()));
    d.setHours(24, 0, 0, 0);
    return d.getTime();
  }

  function istTagesAngebot(id, jetzt, stufe) {
    return tagesAngebotIds(jetzt, stufe).indexOf(id) >= 0;
  }

  function sortimentKaufPreis(id, jetzt, stufe, s) {
    var p = sortimentDef(id);
    if (!p) return 0;
    return runde(p.einkauf * (istTagesAngebot(id, jetzt, stufe) ? 0.8 : 1) *
      (1 - chefBoni(s).einkauf));
  }

  function sortimentKaufen(s, id, anzahl, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (!sexshopBesitz(s)) return { ok: false, grund: "kein-besitz" };
    var p = sortimentDef(id);
    if (!p) return { ok: false, grund: "unbekannt" };
    var bestand = produktBestand(s, id);
    var max = produktMax(p);
    if (bestand >= max) return { ok: false, grund: "bestand-voll", bestand: bestand, max: max };
    var restLieferung = Math.ceil((zahl(s.lieferungen && s.lieferungen[id], 0) - t) / 1000);
    if (restLieferung > 0) return { ok: false, grund: "lieferung", rest: restLieferung };
    var frei = fachFrei(s);
    if (frei < 1) return { ok: false, grund: "fach", frei: 0,
      fachMax: fachMax(s), fachBelegt: fachBelegt(s) };
    anzahl = Math.max(1, Math.floor(zahl(anzahl, 1)));
    anzahl = Math.min(anzahl, max - bestand, frei);
    var preis = runde(sortimentKaufPreis(id, t, s.stufe, s) * anzahl);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    if (!s.sortiment) s.sortiment = {};
    if (!s.neuheitBis) s.neuheitBis = {};
    if (!s.lieferungen) s.lieferungen = {};
    s.sortiment[id] = bestand + anzahl;
    s.neuheitBis[id] = t + 180000;
    if (p.selten) s.lieferungen[id] = t + zahl(p.nachschub, 180) * 1000;
    s.laune = begrenze(zahl(s.laune, 72) + 0.2 * anzahl, 0, 100);
    chronik(s, "Wareneinkauf: " + p.name + " ×" + anzahl + " (−" + preis + " €)", t);
    erfolgePruefen(s, t);
    return { ok: true, preis: preis, anzahl: anzahl, bestand: s.sortiment[id], max: max,
      name: p.name, neuheit: true, fachFrei: fachFrei(s) };
  }

  /* ------------------------------------------------------------ Ladenkasse */
  /* Der Laden verkauft an Laufkundschaft: Marge × Nachfrage × Regalstand.
     Jede Sorte zählt bis drei Stück voll, darunter sinkt der Umsatz; bei null
     steht das Fach still. Die Ware ist mit dem Einkauf bezahlt, der Umsatz ist
     also Gewinn vor Gage – und hängt an Ruf und Ausbau. */
  function verkaufFaktor(s) {
    var f = 1;
    for (var i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      if (u.art === "verkauf" && s && s.upgrades && s.upgrades[u.id]) f *= u.faktor;
    }
    return f;
  }

  function ladenStundenBasis(s, pb) {
    var summe = 0;
    for (var i = 0; i < SORTIMENT.length; i++) {
      var p = SORTIMENT[i];
      var bestand = produktBestand(s, p.id);
      if (bestand < 1) continue;
      var marge = Math.max(0, zahl(p.verkauf, 0) - zahl(p.einkauf, 0));
      summe += marge * Math.max(1, zahl(p.nachfrage, 2)) * Math.min(3, bestand) / 3;
    }
    var rollen = rollenBoni(s);
    return summe * 0.6 * verkaufFaktor(s) * (1 + (pb ? zahl(pb.laden, 0) : 0)) *
      (1 + rollen.laden + chefBoni(s).laden);
  }

  function warenWert(s) {
    var summe = 0;
    for (var i = 0; i < SORTIMENT.length; i++) {
      summe += produktBestand(s, SORTIMENT[i].id) * zahl(SORTIMENT[i].einkauf, 0);
    }
    return summe;
  }

  function verkaufteStueck(s) {
    var n = 0;
    if (s && s.verkauft) for (var id in s.verkauft) n += Math.max(0, ganz(s.verkauft[id]));
    return n;
  }

  /* Nachbestellliste: ausverkaufte, freigeschaltete Artikel, beste Marge zuerst. */
  function bestellListe(s, jetzt) {
    var t = zahl(jetzt, Date.now()), liste = [];
    for (var i = 0; i < SORTIMENT.length; i++) {
      var p = SORTIMENT[i];
      if (produktBestand(s, p.id) > 0) continue;
      if (zahl(s.lieferungen && s.lieferungen[p.id], 0) > t) continue;
      liste.push({ def: p, preis: sortimentKaufPreis(p.id, t, s.stufe, s),
        marge: Math.max(0, zahl(p.verkauf, 0) - zahl(p.einkauf, 0)) });
    }
    liste.sort(function (a, b) { return (b.marge - a.marge) || (a.preis - b.preis); });
    return liste;
  }

  /* Ein Klick bestellt von jeder leeren Sorte ein Stück – solange Kasse und
     Fach es hergeben. Was nicht passt, bleibt auf der Liste stehen. */
  function nachbestellen(s, jetzt) {
    var t = zahl(jetzt, Date.now()), liste = bestellListe(s, t);
    var preis = 0, namen = [];
    for (var i = 0; i < liste.length; i++) {
      var r = sortimentKaufen(s, liste[i].def.id, 1, t);
      if (!r.ok) continue;
      preis += r.preis;
      namen.push(r.name);
    }
    return { ok: namen.length > 0, anzahl: namen.length, preis: runde(preis), namen: namen };
  }

  /* --------------------------------------------------------------- Werte */
  function werte(s, jetzt) {
    var lohn = 0, anzahl = 0, i;
    var t = zahl(jetzt, Date.now());
    for (i = 0; i < PERSONAL.length; i++) {
      var n = ganz(s.personal[PERSONAL[i].id]);
      lohn += n * personalStunde(s, PERSONAL[i]);
      anzahl += n;
    }
    /* Charaktere: Gage läuft immer, Verdienst nur außerhalb eines Drehs. */
    var charaktere = charakterListe(s), imHausAnzahl = 0, imDrehN = 0, strasseN = 0;
    var charakterLohn = 0, zimmerStunde = 0, strasseStunde = 0;
    for (i = 0; i < charaktere.length; i++) {
      anzahl += 1;
      if (charaktere[i].imHaus) imHausAnzahl++;
      if (charaktere[i].imDreh) { imDrehN++; continue; }
      if (!charaktere[i].imHaus) strasseN++;
      charakterLohn += charaktere[i].ertrag;
      if (charaktere[i].imHaus) zimmerStunde += charaktere[i].ertrag;
      else strasseStunde += charaktere[i].ertrag;
    }
    lohn += charakterLohn;
    var gehaltStunde = charakterGageSumme(s);
    var pers = personalBoni(s);
    var stamm = stammkundenBonus(s);
    var rollen = rollenBoni(s);
    var chefB = chefBoni(s);
    var szene = szeneBoni(s, t);
    var filmStunde = runde(filmEinnahmenStunde(s, t) * rollen.lizenz);
    var ein = 1, tempo = 1, offlineBonus = 1, offlineStunden = OFFLINE_GRUND_STUNDEN;
    for (i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      if (!s.upgrades[u.id]) continue;
      if (u.art === "einnahme") ein *= u.faktor;
      else if (u.art === "tempo") tempo *= u.faktor;
      else if (u.art === "offline") {
        offlineBonus *= u.faktor;
        offlineStunden += zahl(u.stunden, 0);
      }
    }
    var gebaeude = gebaeudeAktuell(s);
    var stufe = { nr: gebaeude.stufe, name: gebaeude.name, faktor: gebaeude.faktor };
    var standort = Math.pow(1.05, ganz(s.standorte));
    var erfolg = 1;
    for (var id in s.erfolge) if (s.erfolge[id] && ERFOLG_BONUS[id]) erfolg += ERFOLG_BONUS[id];
    var regalFaktor = 1;
    for (i = 0; i < LAGER.length; i++) regalFaktor += lagerBonus(s.lager && s.lager[LAGER[i].id]);
    var stimmungFaktor = 0.92 + begrenze(zahl(s.laune, 72) + rollen.laune + szene.laune, 0, 100) * 0.0016;
    var rufFaktor = firmenRufFaktor(s);
    var kundenFaktor = (0.94 + begrenze(zahl(s.kundenzufriedenheit, 68), 0, 100) * 0.0012) *
      (1 + pers.kundenFaktor) * (1 - schrecken(s) * 0.0004 + szene.kunden);
    var pb = produktBoni(s);
    var produktFaktor = 1 + pb.einnahme;
    var paar = paarBoni(s);
    var gesamt = stufe.faktor * ein * standort * erfolg * regalFaktor * stimmungFaktor * kundenFaktor *
      produktFaktor * (1 + stamm.einnahmen) * rufFaktor * (1 + rollen.einnahmen) *
      (1 + chefB.einnahmen) * (1 + einfluss(s) * 0.0008 + szene.einnahmen) * (1 + paar.einnahmen);
    /* Der Sexshop ist am Anfang Bernds Laden. Erst nach der Übernahme
       fließt sein Umsatz in die eigene Kasse. */
    var ladenBasis = sexshopBesitz(s) ? ladenStundenBasis(s, pb) : 0;
    var schwarzStunde = schwarzOffen(s) ? runde(schwarzStundenBasis(s) * gesamt) : 0;
    var proStunde = (lohn + ladenBasis) * gesamt + filmStunde + schwarzStunde;
    /* Straßenarbeit ist die aktive Frühphase: kurze Takte statt langer Pausen. */
    var basisTempo = AKTION_SEK * tempo;
    var reduktionHand = begrenze(pb.cooldown + pb.cooldownHand + pers.cooldown, 0, 0.45);
    var reduktionExtra = begrenze(pb.cooldown + pb.cooldownExtra + pers.cooldown, 0, 0.45);
    var cooldownHand = Math.max(5, basisTempo * (1 - reduktionHand));
    var cooldownExtra = Math.max(7, basisTempo * 1.5 * (1 - reduktionExtra));
    /* Was die eigene Hand theoretisch pro Stunde bringt (immer im Takt). */
    var aktionsProKlick = stufe.faktor * ein * standort * (1 + Math.min(0.55, pb.aktion + zahl(pers.aktion, 0)));
    var aktionsStunde = runde((20 / cooldownHand + 50 / cooldownExtra) * aktionsProKlick * 3600);
    /* Handarbeit und Zusatzgeschäft bleiben bei 20/50 €: nur echte
       Geschäftserweiterungen (Stufe, Upgrades, Standorte) heben sie an,
       keine versteckten Erfolgsboni. */
    return {
      personalStunde: lohn,
      personalBoni: pers,
      paare: paar,
      stammkunden: stamm,
      mitarbeiter: anzahl,
      einnahmeFaktor: ein,
      stufenFaktor: stufe.faktor,
      gebaeude: gebaeude,
      gebaeudeIndex: gebaeudeIndex(s),
      maxRaeume: maxRaeume(s),
      freieBauplaetze: freieBauplaetze(s),
      standortFaktor: standort,
      erfolgFaktor: erfolg,
      lagerFaktor: regalFaktor,
      lagerAnzahl: lagerAnzahl(s),
      stimmungFaktor: stimmungFaktor,
      kundenFaktor: kundenFaktor,
      produktFaktor: produktFaktor,
      produktBoni: pb,
      aktionsFaktor: stufe.faktor * ein * standort,
      gesamtFaktor: gesamt,
      proStunde: proStunde,
      filmStunde: filmStunde,
      filmLizenzFaktor: rollen.lizenz,
      gehaltStunde: gehaltStunde,
      charakterLohn: runde(charakterLohn * gesamt),
      zimmerStunde: runde(zimmerStunde * gesamt),
      strasseStunde: runde(strasseStunde * gesamt),
      imDreh: imDrehN,
      aktionsStunde: aktionsStunde,
      ladenStunde: runde(ladenBasis * gesamt),
      schwarzStunde: schwarzStunde,
      ladenWert: warenWert(s),
      verkauft: verkaufteStueck(s),
      verkaufFaktor: verkaufFaktor(s),
      ruf: firmenRuf(s),
      rufFaktor: rufFaktor,
      kapazitaet: personalKapazitaet(s),
      belegt: imHausAnzahl,
      strasse: strasseN,
      proSekunde: proStunde / STUNDE_SEK,
      tempoFaktor: tempo,
      cooldown: cooldownHand,
      cooldownHand: cooldownHand,
      cooldownExtra: cooldownExtra,
      cooldownBasis: basisTempo,
      cooldownErsparnisHand: basisTempo - cooldownHand,
      cooldownErsparnisExtra: basisTempo * 1.5 - cooldownExtra,
      offlineBonus: offlineBonus,
      offlineStunden: offlineStunden,
      stufe: stufe
    };
  }

  /* ------------------------------------------------------------ Fortschritt */
  function abrechnen(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    var dt = (t - zahl(s.letzte, t)) / 1000;
    if (!(dt > 0)) { s.letzte = t; return 0; }
    var w = werte(s);
    var maxSek = w.offlineStunden * 3600;
    var fern = dt > 5;
    var sek = Math.min(dt, maxSek);
    s.letzte = t;
    if (w.proSekunde <= 0) { s.gespielt += Math.min(dt, 3600); return 0; }
    var betrag = w.proSekunde * sek * (fern ? w.offlineBonus : 1);
    if (!(betrag > 0)) return 0;
    s.geld += betrag;
    s.gesamtEinnahmen += betrag;
    /* Der Schwarzmarktanteil steckt im selben Betrag – hier wird er nur
       getrennt gebucht und der Bestand entsprechend abverkauft. */
    if (w.schwarzStunde > 0 && w.proStunde > 0) {
      var schwarzBetrag = betrag * (w.schwarzStunde / w.proStunde);
      s.schwarzEinnahmen = zahl(s.schwarzEinnahmen, 0) + schwarzBetrag;
      schwarzAbverkauf(s, schwarzBetrag);
    }
    /* Der Ladenanteil wird mitgebucht, damit die Kasse im Laden stimmt. */
    if (w.ladenStunde > 0 && w.proStunde > 0) {
      s.ladenEinnahmen = zahl(s.ladenEinnahmen, 0) + betrag * (w.ladenStunde / w.proStunde);
    }
    /* Gagen laufen weiter – auch im Offline-Betrieb. */
    if (w.gehaltStunde > 0) {
      var gage = w.gehaltStunde * sek / STUNDE_SEK;
      var gageAbzug = Math.min(s.geld, gage);
      s.geld -= gageAbzug;
      s.gesamtAusgaben += gageAbzug;
    }
    /* Der Filmanteil steckt bereits in proSekunde. Hier wird er nur den
       einzelnen Filmen zugeordnet – kein zweites Geld. */
    if (s.film && Array.isArray(s.film.archiv)) {
      var filmFaktor = (fern ? w.offlineBonus : 1) * filmSchubFaktor(s, t) * sek / STUNDE_SEK * w.filmLizenzFaktor;
      for (var fi = 0; fi < s.film.archiv.length; fi++) {
        var filmEintrag = s.film.archiv[fi];
        if (!filmEintrag || filmEintrag.modus !== "lizenz") continue;
        filmEintrag.gesamt = zahl(filmEintrag.gesamt, 0) + Math.max(0, zahl(filmEintrag.stunde, 0)) * filmFaktor;
      }
    }
    s.gespielt += Math.min(dt, maxSek);
    if (fern && dt > 120) {
      s.bericht = { sek: dt, geld: betrag, gekappt: dt > maxSek, bonus: w.offlineBonus };
    }
    return betrag;
  }

  function aktionsBetrag(s, art) {
    var w = werte(s);
    var pb = w.produktBoni;
    var pers = w.personalBoni || {};
    var basis = art === "extra" ? 50 : 20;
    return runde(basis * w.aktionsFaktor *
      (1 + Math.min(0.55, pb.aktion + zahl(pers.aktion, 0))) * (1 + chefBoni(s).aktion));
  }

  function klick(s, art, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (art !== "extra") art = "hand";
    var w = werte(s);
    if (!(s.bereit && typeof s.bereit[art] === "number")) s.bereit = { hand: 0, extra: 0 };
    if (t < s.bereit[art]) {
      return { ok: false, grund: "warte", rest: Math.ceil((s.bereit[art] - t) / 1000) };
    }
    if (art === "extra" && ganz(s.kondome) < 1) {
      return { ok: false, grund: "keine-kondome", betrag: aktionsBetrag(s, art) };
    }
    var pb = produktBoni(s, t);
    var pers = w.personalBoni || {};
    var betrag = aktionsBetrag(s, art);
    var zusatz = 0;
    if (Math.random() < pb.zusatz) {
      zusatz = runde(betrag * 0.5);
      betrag += zusatz;
    }
    if (art === "extra") s.kondome = ganz(s.kondome) - 1;
    s.geld += betrag;
    s.gesamtEinnahmen += betrag;
    s.klicks = ganz(s.klicks) + 1;
    s.laune = begrenze(zahl(s.laune, 72) + pb.laune + zahl(pers.laune, 0) +
      chefBoni(s).laune, 0, 100);
    var cd = art === "extra" ? w.cooldownExtra : w.cooldownHand;
    s.bereit[art] = t + cd * 1000;
    erfolgePruefen(s, t);
    return { ok: true, betrag: betrag, zusatz: zusatz, art: art, cooldown: cd };
  }

  function kondomeKaufen(s, pakete, jetzt) {
    abrechnen(s, zahl(jetzt, Date.now()));
    var anzahl = Math.max(1, Math.floor(zahl(pakete, 1)));
    var preis = runde(KONDOM.preis * anzahl);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.kondome = ganz(s.kondome) + KONDOM.anzahl * anzahl;
    s.kondomeGekauft = ganz(s.kondomeGekauft) + KONDOM.anzahl * anzahl;
    erfolgePruefen(s, jetzt);
    return { ok: true, anzahl: KONDOM.anzahl * anzahl, preis: preis };
  }

  /* Ein Regal bringt höchstens 3 %; ab vier Einheiten ist der Bonus voll. */
  function lagerBonus(menge) {
    return Math.min(0.03, ganz(menge) * 0.0075);
  }
  function sortimentDef(id) {
    for (var i = 0; i < SORTIMENT.length; i++) if (SORTIMENT[i].id === id) return SORTIMENT[i];
    return null;
  }
  function lagerDef(id) {
    for (var i = 0; i < LAGER.length; i++) if (LAGER[i].id === id) return LAGER[i];
    return null;
  }
  function lagerAnzahl(s) {
    var n = 0;
    for (var i = 0; i < LAGER.length; i++) n += ganz(s && s.lager && s.lager[LAGER[i].id]);
    return n;
  }
  function lagerVoll(s) {
    if (!s || !s.lager) return false;
    var max = lagerMax(s);
    for (var i = 0; i < LAGER.length; i++) {
      if (ganz(s.lager[LAGER[i].id]) < Math.min(8, max)) return false;
    }
    return true;
  }
  function lagerMax(s) {
    var n = LAGER_MAX;
    for (var i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      if (s && s.upgrades && s.upgrades[u.id] && u.art === "lager") n += zahl(u.plaetze, 0);
    }
    return n;
  }
  /* Preis für das Auffüllen; bei fast vollem Regal nur der freie Rest. */
  function lagerKosten(s, id, bestand) {
    /* Alte Aufrufer nutzten lagerKosten(id, bestand). */
    if (typeof s === "string") {
      bestand = id;
      id = s;
      s = null;
    }
    var def = lagerDef(id);
    if (!def) return 0;
    var max = s ? lagerMax(s) : LAGER_MAX;
    var menge = Math.min(def.paket, max - ganz(bestand));
    return menge > 0 ? runde(def.preis * menge / def.paket) : 0;
  }
  function lagerKaufen(s, id, jetzt) {
    abrechnen(s, zahl(jetzt, Date.now()));
    var def = lagerDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (!s.lager) s.lager = {};
    var alt = ganz(s.lager[id]);
    var max = lagerMax(s);
    if (alt >= max) return { ok: false, grund: "voll", bestand: alt };
    var neu = Math.min(max, alt + def.paket);
    var menge = neu - alt;
    var preis = lagerKosten(s, id, alt);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.lager[id] = neu;
    s.laune = begrenze(zahl(s.laune, 72) + 2, 0, 100);
    erfolgePruefen(s, jetzt);
    return { ok: true, preis: preis, anzahl: menge, bestand: neu, name: def.name };
  }
  function kundenwunsch(s, jetzt) {
    if (s.wunsch) return null;
    var t = zahl(jetzt, Date.now());
    var pb = produktBoni(s, t);
    var passendeSets = [];
    for (var i = 0; i < SETS.length; i++) passendeSets.push(SETS[i]);
    var setChance = Math.min(0.65, 0.24 + pb.paar);
    if (passendeSets.length && Math.random() < setChance) {
      var set = passendeSets[Math.floor(Math.random() * passendeSets.length)];
      s.wunsch = { id: set.teile[0], partnerId: set.teile[1], set: set.id };
      var setText = "Kundenwunsch: " + set.wunschText;
      chronik(s, setText, t);
      return { text: setText, wunsch: true, set: set.name };
    }
    var kandidaten = [];
    for (i = 0; i < SORTIMENT.length; i++) {
      var p = SORTIMENT[i];
      var gewicht = Math.max(1, zahl(p.nachfrage, 2)) * (1 + wunschMatchZug(s, p.kategorie));
      if (p.selten) gewicht *= 0.6;
      kandidaten.push({ def: p, gewicht: gewicht });
    }
    if (!kandidaten.length) return null;
    var selten = [];
    for (i = 0; i < kandidaten.length; i++) if (kandidaten[i].def.selten) selten.push(kandidaten[i]);
    if (selten.length && Math.random() < 0.28 + pb.selten) {
      kandidaten = selten;
    }
    var summe = 0;
    for (i = 0; i < kandidaten.length; i++) summe += kandidaten[i].gewicht;
    var wahl = Math.random() * summe, p2 = kandidaten[0].def;
    for (i = 0; i < kandidaten.length; i++) {
      wahl -= kandidaten[i].gewicht;
      if (wahl <= 0) { p2 = kandidaten[i].def; break; }
    }
    s.wunsch = { id: p2.id };
    var text = "Kundenwunsch: " + p2.wunsch;
    chronik(s, text, t);
    return { text: text, wunsch: true };
  }

  function wunschBedienen(s, jetzt) {
    abrechnen(s, zahl(jetzt, Date.now()));
    if (!sexshopBesitz(s)) return { ok: false, grund: "kein-besitz" };
    if (!s.wunsch) return { ok: false, grund: "kein-wunsch" };
    var liste = wunschProdukte(s.wunsch);
    if (!liste.length) { s.wunsch = null; return { ok: false, grund: "unbekannt" }; }
    var fehlt = wunschFehlt(s, s.wunsch);
    if (fehlt.length) return { ok: false, grund: "ausverkauft", fehlt: fehlt, name: fehlt.join(" + ") };
    var preisInfo = wunschPreis(s, s.wunsch, jetzt);
    var set = s.wunsch.set ? setDef(s.wunsch.set) : null;
    var kats = wunschKategorien(s.wunsch);
    var hauptKat = kats[0] || "";
    var stammTreffer = stammkundenTreffer(s, hauptKat);
    if (!s.verkauft) s.verkauft = {};
    for (var i = 0; i < liste.length; i++) {
      var bestand = produktBestand(s, liste[i].id);
      s.sortiment[liste[i].id] = bestand - 1;
      s.verkauft[liste[i].id] = ganz(s.verkauft[liste[i].id]) + 1;
    }
    s.geld += preisInfo.gesamt;
    s.gesamtEinnahmen += preisInfo.gesamt;
    /* Ein Wunsch ist ein Ladenverkauf und muss in derselben Kasse landen wie
       die Laufkundschaft. Sonst bleiben Ladenumsatz-Aufträge und die
       Kassenanzeige hinter dem tatsächlichen Erlös zurück. */
    s.ladenEinnahmen = zahl(s.ladenEinnahmen, 0) + preisInfo.gesamt;
    var pb = produktBoni(s, jetzt);
    var pers = personalBoni(s);
    s.laune = begrenze(zahl(s.laune, 72) + (set ? 2 : (liste[0].selten ? 2 : 1)) + pb.laune * 0.4 + pers.laune * 0.5, 0, 100);
    s.kundenzufriedenheit = begrenze(zahl(s.kundenzufriedenheit, 68) + (set ? 5 : (liste[0].selten ? 4 : 2)) + pb.kunden + pers.kunden, 0, 100);
    for (i = 0; i < stammTreffer.length; i++) {
      stammTreffer[i].besuche = ganz(stammTreffer[i].besuche) + 1;
    }
    var besonders = !!set || liste.some(function (p) { return !!p.selten; });
    var stammGewinn = 1 + (besonders ? 1 : 0) + (stammTreffer.length ? 1 : 0);
    var stammErgebnis = stammpunkteGeben(s, stammGewinn, hauptKat, jetzt);
    s.wunsch = null;
    var name = wunschName({ id: liste[0].id, partnerId: liste.length > 1 ? liste[1].id : null });
    chronik(s, "Kundenwunsch erfüllt: " + name + (set ? " (" + set.name + ")" : "") + " (+" + preisInfo.gesamt + " €)", jetzt);
    erfolgePruefen(s, jetzt);
    return { ok: true, produkt: name, preis: preisInfo.gesamt, basis: preisInfo.basis,
      bonus: preisInfo.bonus, selten: liste.some(function (p) { return !!p.selten; }),
      set: set ? set.name : null, anzahl: liste.length,
      match: preisInfo.match, stamm: preisInfo.stamm,
      stammPunkte: stammErgebnis.punkte, stammNeu: stammErgebnis.neu };
  }

  function wunschAblehnen(s, jetzt) {
    abrechnen(s, zahl(jetzt, Date.now()));
    if (!s.wunsch) return { ok: false, grund: "kein-wunsch" };
    var liste = wunschProdukte(s.wunsch);
    if (!liste.length) { s.wunsch = null; return { ok: false, grund: "unbekannt" }; }
    var name = wunschName(s.wunsch);
    s.wunsch = null;
    s.stammpunkte = Math.max(0, ganz(s.stammpunkte) - 1);
    s.laune = begrenze(zahl(s.laune, 72) - 1, 0, 100);
    s.kundenzufriedenheit = begrenze(zahl(s.kundenzufriedenheit, 68) - 2, 0, 100);
    chronik(s, "Kundenwunsch abgelehnt: " + name, jetzt);
    return { ok: true, produkt: name, stammpunkte: s.stammpunkte };
  }

  /* ----------------------------------------------------------- Stammkunden */
  /* Jeder erfüllte Wunsch bringt Stammpunkte. Drei Punkte ergeben einen
     Stammkunden mit Lieblingskategorie; jeder Stammkunde erhöht Wunscherlös
     und Einnahmen dauerhaft. Die Lieblingskategorie gibt Extra-Punkte. */
  var STAMMKUNDEN_MAX = 12;
  var STAMM_PUNKTE_PRO_KUNDE = 3;
  var STAMM_WUNSCH_BONUS = 0.008;
  var STAMM_EINKOMMEN_BONUS = 0.0025;
  var STAMMKUNDEN_NAMEN = [
    "Herr Kessler", "Frau Brandt", "Sonnenbrillen-Siggi", "Frau Sommer",
    "Herr Winter", "Die Nachbarin", "Onkel Rudi", "Frau Krause",
    "Herr Neumann", "Die Dame mit Schal", "Herr Bauer", "Frau Vogel",
    "Der Kaffee-Typ", "Herr Lorenz", "Frau Peters", "Herr mit Hut"
  ];

  function stammkundenBonus(s) {
    var liste = s && Array.isArray(s.stammkunden) ? s.stammkunden : [];
    return { anzahl: liste.length, liste: liste,
      wunsch: liste.length * STAMM_WUNSCH_BONUS,
      einnahmen: liste.length * STAMM_EINKOMMEN_BONUS };
  }

  function stammkundeNameFrei(s) {
    var benutzt = {};
    var liste = s && Array.isArray(s.stammkunden) ? s.stammkunden : [];
    for (var i = 0; i < liste.length; i++) benutzt[liste[i].name] = true;
    for (i = 0; i < STAMMKUNDEN_NAMEN.length; i++) {
      if (!benutzt[STAMMKUNDEN_NAMEN[i]]) return STAMMKUNDEN_NAMEN[i];
    }
    return null;
  }

  function stammkundenInfo(s) {
    var b = stammkundenBonus(s);
    var punkte = begrenze(ganz(s && s.stammpunkte), 0, STAMM_PUNKTE_PRO_KUNDE - 1);
    var frei = stammkundeNameFrei(s);
    return {
      anzahl: b.anzahl, max: STAMMKUNDEN_MAX, liste: b.liste,
      punkte: punkte, bedarf: STAMM_PUNKTE_PRO_KUNDE,
      rest: frei ? STAMM_PUNKTE_PRO_KUNDE - punkte : 0,
      bonusWunsch: b.wunsch, bonusEinnahmen: b.einnahmen,
      textWunsch: personalProzentText(b.wunsch),
      textEinnahmen: personalProzentText(b.einnahmen),
      naechsterName: frei,
      voll: b.anzahl >= STAMMKUNDEN_MAX
    };
  }

  function stammkundenTreffer(s, kategorie) {
    var treffer = [];
    var liste = s && Array.isArray(s.stammkunden) ? s.stammkunden : [];
    for (var i = 0; i < liste.length; i++) {
      if (kategorie && liste[i].kategorie === kategorie) treffer.push(liste[i]);
    }
    return treffer;
  }

  function stammkundeAnlegen(s, kategorie, jetzt) {
    if (!s) return null;
    if (!Array.isArray(s.stammkunden)) s.stammkunden = [];
    if (s.stammkunden.length >= STAMMKUNDEN_MAX) return null;
    var name = stammkundeNameFrei(s);
    if (!name) return null;
    /* „besuche“ zählt erfüllte Wünsche in der Lieblingskategorie, keine
       Ladenbesuche – die Oberfläche nennt den Wert deshalb „Wünsche“. */
    var kunde = {
      name: name,
      kategorie: SORTIMENT_KATEGORIEN.indexOf(kategorie) >= 0 ? kategorie : "",
      besuche: 0,
      seit: zahl(jetzt, Date.now())
    };
    s.stammkunden.push(kunde);
    chronik(s, "Stammkunde gewonnen: " + name +
      (kunde.kategorie ? " – mag " + kunde.kategorie : "") + ".", jetzt);
    return kunde;
  }

  function stammpunkteGeben(s, anzahl, kategorie, jetzt) {
    if (!s) return { neu: [], punkte: 0 };
    if (!Array.isArray(s.stammkunden)) s.stammkunden = [];
    s.stammpunkte = begrenze(ganz(s.stammpunkte), 0, STAMM_PUNKTE_PRO_KUNDE - 1);
    s.stammpunkte += Math.max(0, Math.floor(zahl(anzahl, 0)));
    var neu = [];
    while (s.stammpunkte >= STAMM_PUNKTE_PRO_KUNDE && s.stammkunden.length < STAMMKUNDEN_MAX) {
      s.stammpunkte -= STAMM_PUNKTE_PRO_KUNDE;
      var kunde = stammkundeAnlegen(s, kategorie, jetzt);
      if (!kunde) break;
      neu.push(kunde);
    }
    if (s.stammkunden.length >= STAMMKUNDEN_MAX) s.stammpunkte = 0;
    return { neu: neu, punkte: s.stammpunkte };
  }

  /* --------------------------------------------------------- ROSA Pictures */
  /* Erste spielbare Fassung: eine Produktion, Requisiten aus dem eigenen
     Sexshop, Qualität und Firmenruf. Drehs hängen an Zeitstempeln und laufen
     bei Reiterwechsel und Neuladen weiter. Nur lizenzierte Filme zahlen
     dauerhaft über werte() und abrechnen() – ohne doppelte Gutschrift. */
  var FILM_TITEL = "Die feuchte Überraschung";
  var FILM_GENRE = "Romantische Erotikkomödie";
  var FILM_KOSTEN = 500;
  var FILM_DAUER = 420;                 /* Sekunden: rund sieben Minuten */
  var FILM_MAX_QUALITAET = 100;
  var FILM_RUF_START = 50;
  var FILM_RUF_MAX = 100;
  var FILM_STREUUNG = 8;                /* Glück beim Dreh, 0 bis 8 Punkte */

  /* Produktionsarten: klein anfangen, mit Ruf und Ausbau wachsen.
     `qualitaet` ist ein fester Zuschlag, `faktor` multipliziert die
     Lizenzeinnahmen, `kosten` und `dauer` skalieren Aufwand und Drehzeit. */
  var FILM_GENRES = [
    { id: "amateur", name: "Amateur-Clip", titel: "Handkamera, Herzklopfen", genre: "Amateur-Erotik",
      kosten: 300, dauer: 90, qualitaet: -8, faktor: 0.8, rufAb: 0, ab: 1,
      text: "Eine Kamera, ein Zimmer, kein Stativ. Dafür ehrliche Geräusche und ein Nachbar, der klopft." },
    { id: "komoedie", name: "Erotikkomödie", titel: FILM_TITEL, genre: FILM_GENRE,
      kosten: 500, dauer: 210, qualitaet: 0, faktor: 1, rufAb: 50, ab: 1,
      text: "Ein Kuss, ein Missverständnis und eine Lieferung, die niemand bestellt hat. Der Klassiker." },
    { id: "drama", name: "Softcore-Drama", titel: "Tränen im Samt", genre: "Erotisches Drama",
      kosten: 4000, dauer: 240, qualitaet: 9, faktor: 1.7, rufAb: 58, ab: 2,
      text: "Lange Blicke, kurze Dialoge, ein Klavier, das niemand gestimmt hat. Die Kritik nennt es „mutig“." },
    { id: "luxus", name: "Luxus-Produktion", titel: "Die Villa der langen Nächte", genre: "Luxus-Erotik",
      kosten: 22000, dauer: 300, qualitaet: 17, faktor: 2.8, rufAb: 70, ab: 3,
      text: "Marmor, Seide, ein Pool mit Unterwasserlicht. Das Requisitenbudget ist größer als die Miete." },
    { id: "blockbuster", name: "Rosa Cinemascope", titel: "Stadt der roten Lichter", genre: "Erotik-Blockbuster",
      kosten: 160000, dauer: 420, qualitaet: 27, faktor: 4.5, rufAb: 82, ab: 4,
      text: "Drohnenflug über die Skyline, Orchester, ein Finale im Regen. Bernd weint – angeblich wegen des Lichts." }
  ];

  /* Jede Requisite ist ein echter Artikel aus dem Laden-Sortiment. Der Bestand
     wird nicht verbraucht: Was im Regal steht, steht auch am Set. */
  var FILM_REQUISITEN = [
    { id: "dildo-nachbar", rolle: "Dildo", wert: 5,
      satz: "Der nette Nachbar darf mitspielen. Diesmal ohne Zeitungspapier." },
    { id: "vib-mini", rolle: "Vibrator", wert: 5,
      satz: "Handgepäck für die Hauptrolle – summt leiser als das Mikrofon." },
    { id: "hand-pluesch", rolle: "Handschellen", wert: 6,
      satz: "Plüsch statt Polizei. Die Versicherung war begeistert." },
    { id: "hand-leder", rolle: "Augenbinde", wert: 6,
      satz: "Niemand sieht die Kamera. Die Kamera sieht alles." },
    { id: "kostuem-buero", rolle: "Kostüm", wert: 7,
      satz: "Bürokatze auf Abwegen – das Kostümbudget beträgt einen Kaffee." },
    { id: "massage-oel", rolle: "Massageöl", wert: 6, verbrauch: true, lagerId: "pflege",
      satz: "Riecht nach Urlaub und haftet wie ein Vertrag. Kommt zuerst aus dem gemeinsamen Lager." },
    { id: "gleit-nacht", rolle: "Spezial-Gleitmittel", wert: 8, verbrauch: true, lagerId: "gleit",
      satz: "Spezialgleitgel „Nachtschicht“ – die Requisite mit dem besten Timing. Kommt zuerst aus dem gemeinsamen Lager." },
    { id: "kostuem-vorhang", rolle: "Kostüm", wert: 8,
      satz: "Roter Samt mit Schleppe – das Set sieht aus wie ein Theater, das Publikum auch." },
    { id: "kostuem-schulbank", rolle: "Kostüm", wert: 7,
      satz: "Schuluniform, diskret geschnitten. Die Kamera sitzt in der letzten Reihe." },
    { id: "requisite-samtkoffer", rolle: "Requisite", wert: 11,
      satz: "Samtkoffer mit Goldschloss. Die Requisite, die mehr Geheimnisse hat als das Drehbuch." },
    { id: "luxus-obsidian", rolle: "Luxus-Requisite", wert: 10,
      satz: "Obsidian-Set. Teuer, dunkel, und niemand fragt nach der Rechnung." }
  ];

  var FILM_SPRUECHE = {
    start: [
      "Die Kamera läuft, die Kasse hoffentlich auch!",
      "Der Regisseur verlangt mehr Leidenschaft. Der Kameramann verlangt erst einmal Überstundenbezahlung.",
      "Klappe eins. Bernd hält die Klappe, weil er am lautesten „Klappe“ sagen kann."
    ],
    fertig: [
      "Der Film ist fertig. Die Kritiker sind sprachlos. Die Putzkolonne leider auch.",
      "Ein Meisterwerk! Zumindest hat niemand während der Aufnahme die Rechnung bezahlt.",
      "Abgedreht. Der Ton ist schlecht, das Licht schlechter, die Stimmung ausgezeichnet."
    ],
    verkauft: [
      "Rechte verkauft. Der Verleih zahlt bar, diskret und ohne Blickkontakt.",
      "Filmrechte weg, Kasse voll. Die künstlerische Integrität bleibt im Regal stehen."
    ],
    lizenz: [
      "Lizenz vergeben. Ab jetzt zahlt der Film jeden Tag ein bisschen – wie ein sehr kleiner Mieter.",
      "Der Verleih nimmt ihn ins Programm. „Nachts, wenn keiner hinschaut“ hat noch Platz."
    ],
    requisiten: [
      "Requisite fehlt! Bernd behauptet, das Ding sei noch im Lager. Bernd behauptet allerdings auch, er hätte Feierabend.",
      "Ohne Requisite kein Dreh. Der Regisseur weigert sich, mit einer Gabel zu arbeiten."
    ]
  };
  function filmSpruch(art) {
    var pool = FILM_SPRUECHE[art] || FILM_SPRUECHE.fertig;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function filmNeuerStand() {
    return { ruf: FILM_RUF_START, produktionen: [], archiv: [], schub: null };
  }

  /* Eine Werbewelle aus einem Ereignis hebt die Lizenzeinnahmen zeitweise. */
  function filmSchubFaktor(s, jetzt) {
    if (!s || !s.film || !s.film.schub) return 1;
    if (!(zahl(jetzt, Date.now()) < zahl(s.film.schub.bis, 0))) return 1;
    return begrenze(zahl(s.film.schub.faktor, 1), 0.5, 3);
  }

  function filmRuf(s) {
    return firmenRuf(s);
  }

  /* Ruf 50 ist neutral, jeder volle Zehner darüber oder darunter verschiebt
     die Filmqualität um einen Punkt. */
  function filmRufBonus(s) {
    return Math.round((filmRuf(s) - 50) / 10);
  }

  function filmRufDelta(qualitaet) {
    return Math.round((ganz(qualitaet) - 55) / 8);
  }

  /* Studioausbau: Kamera, Licht, Kulisse, Schnitt und Werbung. Jede gekaufte
     Stufe zählt einmal – Qualität, Kosten, Drehzeit und Lizenzen. */
  function filmStudio(s) {
    var o = { qualitaet: 0, kosten: 1, dauer: 1, einnahme: 1 };
    for (var i = 0; i < UPGRADES.length; i++) {
      var u = UPGRADES[i];
      if (u.art !== "studio" || !s || !s.upgrades || !s.upgrades[u.id]) continue;
      o.qualitaet += zahl(u.qualitaet, 0);
      o.kosten *= zahl(u.kosten, 1);
      o.dauer *= zahl(u.dauer, 1);
      o.einnahme *= zahl(u.einnahme, 1);
    }
    var rollen = rollenBoni(s);
    o.kosten *= rollen.kosten;
    o.dauer *= rollen.dauer;
    return o;
  }

  function filmGenreDef(id) {
    for (var i = 0; i < FILM_GENRES.length; i++) if (FILM_GENRES[i].id === id) return FILM_GENRES[i];
    return null;
  }

  /* Was für einen echten Dreh fehlt: beide Studios und die gekaufte Technik. */
  function filmBereitInfo(s) {
    var fehlt = [], hinweis = "";
    var fehlendeAnlage = !anlageGebaut(s, "fotostudio") ? "fotostudio"
      : (!anlageGebaut(s, "filmstudio") ? "filmstudio" : "");
    if (fehlendeAnlage) {
      var name = anlageDef(fehlendeAnlage).name;
      if (gebaeudeBietet(s, fehlendeAnlage)) {
        hinweis = "Richte im Haus-Tab ein " + name + " ein.";
      } else {
        var naechste = gebaeudeNaechsteMit(s, fehlendeAnlage);
        if (naechste) hinweis = "Ein " + name + " ist ab dem Gebäude " + naechste.name + " möglich.";
      }
    }
    if (!anlageGebaut(s, "fotostudio")) fehlt.push("Fotostudio eingerichtet");
    if (!anlageGebaut(s, "filmstudio")) fehlt.push("Filmstudio eingerichtet");
    if (!s || !s.upgrades || !s.upgrades["studio-kamera"]) fehlt.push("Studio-Kamera „Rosa 4K“");
    if (!s || !s.upgrades || !s.upgrades["studio-licht"]) fehlt.push("Dauerlicht mit Warmton");
    return { bereit: !fehlt.length, fehlt: fehlt, hinweis: hinweis };
  }

  /* Produktionsarten mit den aktuellen Studiofaktoren. Nur der Ruf begrenzt
     sie – die Technik muss tatsächlich vorhanden sein. */
  function filmGenres(s) {
    var studio = filmStudio(s), ruf = firmenRuf(s);
    var liste = [];
    for (var i = 0; i < FILM_GENRES.length; i++) {
      var g = FILM_GENRES[i];
      var freiRuf = ruf >= zahl(g.rufAb, 0);
      liste.push({
        def: g, frei: freiRuf,
        grund: !freiRuf ? "ruf" : "",
        kosten: runde(g.kosten * studio.kosten * (1 - chefBoni(s).filmKosten)),
        dauer: Math.max(60, Math.round(g.dauer * studio.dauer))
      });
    }
    return liste;
  }

  function filmErfahrung(s, id) {
    return Math.max(0, ganz(s && s.filmErfahrung && s.filmErfahrung[id]));
  }

  function filmErfahrungGeben(s, id) {
    if (!id || !charakterHired(s, id)) return;
    if (!s.filmErfahrung) s.filmErfahrung = {};
    s.filmErfahrung[id] = Math.min(50, filmErfahrung(s, id) + 1);
  }

  function filmRequisiteDef(id) {
    for (var i = 0; i < FILM_REQUISITEN.length; i++) if (FILM_REQUISITEN[i].id === id) return FILM_REQUISITEN[i];
    return null;
  }

  function filmRequisitenListe(s, jetzt) {
    var t = zahl(jetzt, Date.now()), liste = [], i;
    for (i = 0; i < FILM_REQUISITEN.length; i++) {
      var def = FILM_REQUISITEN[i];
      var artikel = sortimentDef(def.id);
      var bestand = produktBestand(s, def.id);
      var lagerId = def.lagerId || null;
      var lagerBestand = lagerId ? ganz(s && s.lager && s.lager[lagerId]) : 0;
      liste.push({
        def: def, artikel: artikel, bestand: bestand, lagerId: lagerId, lagerBestand: lagerBestand,
        vorhanden: bestand > 0 || lagerBestand > 0,
        gesperrt: false,
        quelle: lagerBestand > 0 ? "lager" : (bestand > 0 ? "regal" : ""),
        preis: artikel ? sortimentKaufPreis(def.id, t, s.stufe, s) : 0
      });
    }
    return liste;
  }

  function filmRequisitenAnzahl(s) {
    var liste = filmRequisitenListe(s), n = 0;
    for (var i = 0; i < liste.length; i++) if (liste[i].vorhanden) n++;
    return n;
  }

  function filmRequisitenWert(s) {
    var liste = filmRequisitenListe(s), summe = 0;
    for (var i = 0; i < liste.length; i++) if (liste[i].vorhanden) summe += liste[i].def.wert;
    return summe;
  }

  /* Qualität: Ruf, Requisiten (gedämpft), Genre, Studio und Besetzung.
     Ohne Besetzung bleibt sie niedrig – schlechte Filme kosten Ruf. */
  function filmQualitaetBasis(s, genreId, castBonus) {
    var g = filmGenreDef(genreId);
    var req = Math.min(34, filmRequisitenWert(s) * 0.6);
    return 30 + req + filmRufBonus(s) + (g ? zahl(g.qualitaet, 0) : 0) +
      filmStudio(s).qualitaet + zahl(castBonus, 0) + chefBoni(s).qualitaet;
  }

  function filmQualitaetBereich(s, genreId, castBonus) {
    var basis = filmQualitaetBasis(s, genreId, castBonus);
    return {
      min: begrenze(basis, 1, FILM_MAX_QUALITAET),
      max: begrenze(basis + FILM_STREUUNG, 1, FILM_MAX_QUALITAET),
      bonus: filmRufBonus(s), requisiten: filmRequisitenAnzahl(s), wert: filmRequisitenWert(s)
    };
  }

  function filmQualitaet(s, genreId, castBonus) {
    var basis = filmQualitaetBasis(s, genreId, castBonus);
    var q = basis + Math.floor(Math.random() * (FILM_STREUUNG + 1));
    return begrenze(q, 1, FILM_MAX_QUALITAET);
  }

  function filmDauer(s, genreId) {
    var g = filmGenreDef(genreId);
    if (!g) return FILM_DAUER;
    return Math.max(60, Math.round(g.dauer * filmStudio(s).dauer));
  }

  /* Lizenzeinnahmen je Spielstunde: Produktionskosten, Qualität, Genre und
     Werbung. Teurere Filme zahlen mehr – aber nur, wenn die Qualität stimmt. */
  function filmLizenzWert(f, s) {
    var q = begrenze(ganz(f && f.qualitaet), 1, FILM_MAX_QUALITAET);
    var kosten = Math.max(1, zahl(f && f.kosten, FILM_KOSTEN));
    var g = filmGenreDef(f && f.genreId);
    return Math.max(1, runde(kosten * q / 70 / 30 * (g ? zahl(g.faktor, 1) : 1) * filmStudio(s).einnahme));
  }

  /* Rechteverkauf: Ablöse für 90 Spielstunden Lizenz. Danach gehört der Film
     dem Verleih – die wiederkehrende Einnahme endet dafür sofort. */
  function filmVerkaufswert(f, s) {
    return Math.max(1, runde(filmLizenzWert(f, s) * 90));
  }

  function filmErtrag(f, s) {
    return f && f.modus === "lizenz" ? Math.max(0, zahl(f.stunde, 0)) : 0;
  }

  function filmEinnahmenStunde(s, jetzt) {
    if (!s || !s.film || !Array.isArray(s.film.archiv)) return 0;
    var summe = 0;
    for (var i = 0; i < s.film.archiv.length; i++) {
      var f = s.film.archiv[i];
      if (f && f.modus === "lizenz") summe += Math.max(0, zahl(f.stunde, 0));
    }
    return runde(summe * filmSchubFaktor(s, jetzt));
  }

  function filmGesamtEinnahmen(s) {
    if (!s || !s.film || !Array.isArray(s.film.archiv)) return 0;
    var summe = 0;
    for (var i = 0; i < s.film.archiv.length; i++) {
      if (s.film.archiv[i]) summe += Math.max(0, zahl(s.film.archiv[i].gesamt, 0));
    }
    return summe;
  }

  function filmArchivAnzahl(s) {
    return s && s.film && Array.isArray(s.film.archiv) ? s.film.archiv.length : 0;
  }

  function filmLizenzAnzahl(s) {
    if (!s || !s.film || !Array.isArray(s.film.archiv)) return 0;
    var n = 0;
    for (var i = 0; i < s.film.archiv.length; i++) if (s.film.archiv[i] && s.film.archiv[i].modus === "lizenz") n++;
    return n;
  }

  /* Fertige Drehs ins Archiv übernehmen. Gibt die neuen Einträge zurück. */
  function filmPruefen(s, jetzt) {
    if (!s || !s.film) return [];
    if (!Array.isArray(s.film.produktionen)) s.film.produktionen = [];
    if (!Array.isArray(s.film.archiv)) s.film.archiv = [];
    var t = zahl(jetzt, Date.now()), fertig = [], i;
    for (i = s.film.produktionen.length - 1; i >= 0; i--) {
      var p = s.film.produktionen[i];
      if (!p || !(p.ende > 0) || t < p.ende) continue;
      s.film.produktionen.splice(i, 1);
      var delta = filmRufDelta(p.qualitaet);
      var eintrag = {
        id: "f" + p.ende.toString(36) + "-" + Math.floor(Math.random() * 1679616).toString(36),
        titel: p.titel || FILM_TITEL, genre: p.genre || FILM_GENRE, genreId: p.genreId || "",
        qualitaet: begrenze(ganz(p.qualitaet), 1, FILM_MAX_QUALITAET),
        ruf: delta, kosten: Math.max(0, zahl(p.kosten, 0)), fertig: p.ende,
        castName: p.castName || "", crewName: p.crewName || "",
        modus: "lizenz", stunde: 0, erloes: 0, gesamt: 0, verkauft: null, lizenziert: t,
        kritik: filmKritik(begrenze(ganz(p.qualitaet), 1, FILM_MAX_QUALITAET))
      };
      /* Jeder fertige Film läuft automatisch als Lizenz im Programm. Der
         Rechteverkauf beendet diese Einnahme bewusst gegen eine Ablöse. */
      eintrag.stunde = filmLizenzWert(eintrag, s);
      s.film.archiv.unshift(eintrag);
      firmenRufAendern(s, delta);
      filmErfahrungGeben(s, p.cast);
      filmErfahrungGeben(s, p.crew);
      chronik(s, "Film fertig: „" + eintrag.titel + "“ (" + eintrag.qualitaet + "/100, Ruf " +
        (delta >= 0 ? "+" : "") + delta + ", " + eintrag.stunde + " €/h Lizenz)", t);
      fertig.push(eintrag);
    }
    if (fertig.length) erfolgePruefen(s, t);
    return fertig;
  }

  function filmStarten(s, jetzt, castId, genreId, crewId) {
    if (!s) return { ok: false, grund: "unbekannt" };
    if (!s.film) s.film = filmNeuerStand();
    if (!Array.isArray(s.film.produktionen)) s.film.produktionen = [];
    var t = zahl(jetzt, Date.now());
    if (s.film.produktionen.length > 0) return { ok: false, grund: "laeuft" };
    var bereit = filmBereitInfo(s);
    if (!bereit.bereit) return { ok: false, grund: "studio", fehlt: bereit.fehlt };
    var studio = filmStudio(s);
    var genre = filmGenreDef(genreId) || filmGenreDef("komoedie");
    if (!genre) return { ok: false, grund: "genre" };
    if (firmenRuf(s) < zahl(genre.rufAb, 0)) {
      return { ok: false, grund: "genre", name: genre.name, rufAb: genre.rufAb };
    }
    var preis = runde(genre.kosten * studio.kosten * (1 - chefBoni(s).filmKosten));
    var dauer = filmDauer(s, genre.id);
    var liste = filmRequisitenListe(s, t), anzahl = 0, eingesetzt = [], i;
    for (i = 0; i < liste.length; i++) {
      if (!liste[i].vorhanden) continue;
      anzahl++;
      eingesetzt.push(liste[i].def.id);
    }
    if (anzahl < 1) return { ok: false, grund: "requisite", spruch: filmSpruch("requisiten") };
    /* Eine echte Person aus dem eigenen Bestand – nie eine zweite Kopie. */
    var cast = null;
    if (castId) {
      cast = charakterDef(castId);
      if (!cast || !charakterHired(s, castId) || charakterImDreh(s, castId)) {
        return { ok: false, grund: "cast",
          spruch: "Diese Besetzung ist nicht verfügbar – nicht eingestellt oder schon im Dreh." };
      }
    } else {
      var besetzung = charakterListe(s), beste = null;
      for (i = 0; i < besetzung.length; i++) {
        if (besetzung[i].imDreh) continue;
        if (!beste || besetzung[i].def.film > beste.def.film) beste = besetzung[i];
      }
      cast = beste ? beste.def : null;
    }
    if (!cast) {
      return { ok: false, grund: "cast",
        spruch: "Ohne Darsteller kein Film. Erst Personal einstellen – die Kamera allein spielt nicht." };
    }
    /* Zweite Kraft hinter der Kamera ist freiwillig – und kommt aus demselben
       Personalbestand. Wer dreht, verdient in dieser Zeit kein Bordellgeld. */
    var crew = null;
    if (crewId && crewId === cast.id) {
      return { ok: false, grund: "crew",
        spruch: "Dieselbe Person kann nicht vor und hinter der Kamera stehen. Noch nicht." };
    }
    if (crewId) {
      crew = charakterDef(crewId);
      if (!crew || !charakterHired(s, crewId) || charakterImDreh(s, crewId)) {
        return { ok: false, grund: "crew",
          spruch: "Diese Kraft ist nicht frei – eingestellt ist sie schon, nur nicht hier." };
      }
    }
    abrechnen(s, t);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    var rollen = rollenBoni(s);
    var castBonus = filmTalentWert(cast, charakterLevel(s, cast.id), filmErfahrung(s, cast.id),
      karriereRang(s, cast.id)) + rollen.film;
    var crewBonus = crew ? Math.round((filmTalentWert(crew, charakterLevel(s, crew.id),
      filmErfahrung(s, crew.id), karriereRang(s, crew.id)) + rollen.film) * 0.4) : 0;
    var qualitaet = begrenze(filmQualitaet(s, genre.id, castBonus + crewBonus), 1, FILM_MAX_QUALITAET);
    /* Verbraucht wird nur, was tatsächlich verbraucht wird: Öl und Gleitgel.
       Dildo, Handschellen und Kostüm bleiben im Regal und am Set. */
    var verbraucht = [];
    for (i = 0; i < FILM_REQUISITEN.length; i++) {
      var rq = FILM_REQUISITEN[i];
      if (!rq.verbrauch || eingesetzt.indexOf(rq.id) < 0) continue;
      /* Erst aus dem gemeinsamen Lager, dann aus dem Verkaufsregal. */
      if (rq.lagerId && ganz(s.lager && s.lager[rq.lagerId]) > 0) {
        s.lager[rq.lagerId] = ganz(s.lager[rq.lagerId]) - 1;
      } else {
        s.sortiment[rq.id] = Math.max(0, produktBestand(s, rq.id) - 1);
      }
      verbraucht.push(rq.id);
    }
    var produktion = {
      titel: genre.titel, genre: genre.genre, genreId: genre.id, kosten: preis, qualitaet: qualitaet,
      requisiten: eingesetzt, cast: cast.id, castName: cast.name,
      crew: crew ? crew.id : "", crewName: crew ? crew.name : "",
      castBonus: castBonus + crewBonus,
      verbraucht: verbraucht, start: t, ende: t + dauer * 1000, dauer: dauer
    };
    s.film.produktionen.push(produktion);
    chronik(s, "Drehstart: „" + genre.titel + "“ (" + genre.name + ") mit " + cast.name +
      (crew ? " und " + crew.name : "") + " und " + anzahl + " Requisite" + (anzahl === 1 ? "" : "n"), t);
    return {
      ok: true, produktion: produktion, preis: preis, dauer: dauer, genre: genre.name,
      qualitaet: qualitaet, requisiten: anzahl, cast: cast.name, crew: crew ? crew.name : "",
      castBonus: castBonus + crewBonus, verbraucht: verbraucht, spruch: filmSpruch("start")
    };
  }

  /* Filmrechte verkaufen: einmalige, größere Zahlung. */
  function filmVerkaufen(s, id, jetzt) {
    if (!s || !s.film || !Array.isArray(s.film.archiv)) return { ok: false, grund: "unbekannt" };
    var t = zahl(jetzt, Date.now());
    for (var i = 0; i < s.film.archiv.length; i++) {
      var f = s.film.archiv[i];
      if (!f || f.id !== id) continue;
      if (f.modus === "verkauft") return { ok: false, grund: "vergeben", film: f };
      abrechnen(s, t);
      var betrag = filmVerkaufswert(f, s);
      f.modus = "verkauft";
      f.verkauft = t;
      f.erloes = betrag;
      f.gesamt = Math.max(0, zahl(f.gesamt, 0)) + betrag;
      f.stunde = 0;
      s.geld += betrag;
      s.gesamtEinnahmen += betrag;
      chronik(s, "Filmrechte verkauft: „" + f.titel + "“ (+" + betrag + " €)", t);
      return { ok: true, film: f, betrag: betrag, spruch: filmSpruch("verkauft") };
    }
    return { ok: false, grund: "unbekannt" };
  }

  /* Film lizenzieren: kleinere, aber dauerhafte Einnahmen je Spielstunde. */
  function filmLizenzieren(s, id, jetzt) {
    if (!s || !s.film || !Array.isArray(s.film.archiv)) return { ok: false, grund: "unbekannt" };
    var t = zahl(jetzt, Date.now());
    for (var i = 0; i < s.film.archiv.length; i++) {
      var f = s.film.archiv[i];
      if (!f || f.id !== id) continue;
      if (f.modus) return { ok: false, grund: "vergeben", film: f };
      abrechnen(s, t);
      var stunde = filmLizenzWert(f, s);
      f.modus = "lizenz";
      f.lizenziert = t;
      f.stunde = stunde;
      f.erloes = 0;
      f.gesamt = 0;
      chronik(s, "Film lizenziert: „" + f.titel + "“ (" + stunde + " €/h)", t);
      return { ok: true, film: f, stunde: stunde, spruch: filmSpruch("lizenz") };
    }
    return { ok: false, grund: "unbekannt" };
  }

  /* Requisite direkt aus der Filmabteilung im eigenen Laden kaufen. */
  function filmRequisiteKaufen(s, id, jetzt) {
    var def = filmRequisiteDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    var r = sortimentKaufen(s, id, 1, jetzt);
    if (r.ok) r.rolle = def.rolle;
    return r;
  }

  function filmSpeicher(s) {
    var o = { ruf: FILM_RUF_START, produktionen: [], archiv: [], schub: null };
    if (!s || !s.film) return o;
    var i;
    o.ruf = filmRuf(s);
    if (s.film.schub && s.film.schub.bis > Date.now()) {
      o.schub = { faktor: zahl(s.film.schub.faktor, 1), bis: zahl(s.film.schub.bis, 0) };
    }
    var laufen = Array.isArray(s.film.produktionen) ? s.film.produktionen : [];
    for (i = 0; i < laufen.length && i < 4; i++) {
      var p = laufen[i];
      if (!p) continue;
      var pStart = zahl(p.start, 0), pEnde = zahl(p.ende, 0);
      if (!(pEnde > pStart)) continue;
      o.produktionen.push({
        titel: String(p.titel || FILM_TITEL), genre: String(p.genre || FILM_GENRE),
        genreId: String(p.genreId || ""),
        kosten: zahl(p.kosten, 0), qualitaet: ganz(p.qualitaet),
        requisiten: Array.isArray(p.requisiten) ? p.requisiten.slice(0, 12) : [],
        cast: String(p.cast || ""), castName: String(p.castName || ""),
        crew: String(p.crew || ""), crewName: String(p.crewName || ""),
        verbraucht: Array.isArray(p.verbraucht) ? p.verbraucht.slice(0, 12) : [],
        start: pStart, ende: pEnde, dauer: zahl(p.dauer, 0)
      });
    }
    var archiv = Array.isArray(s.film.archiv) ? s.film.archiv : [];
    for (i = 0; i < archiv.length && i < 500; i++) {
      var f = archiv[i];
      if (!f) continue;
      o.archiv.push({
        id: String(f.id || "f" + i), titel: String(f.titel || FILM_TITEL),
        genre: String(f.genre || FILM_GENRE), genreId: String(f.genreId || ""),
        castName: String(f.castName || ""), crewName: String(f.crewName || ""), qualitaet: ganz(f.qualitaet),
        ruf: begrenze(Math.floor(zahl(f.ruf, 0)), -20, 20), kosten: zahl(f.kosten, 0), fertig: zahl(f.fertig, 0),
        modus: f.modus === "verkauft" || f.modus === "lizenz" ? f.modus : null,
        stunde: zahl(f.stunde, 0), erloes: zahl(f.erloes, 0),
        gesamt: runde(Math.max(0, zahl(f.gesamt, 0))),
        verkauft: typeof f.verkauft === "number" ? f.verkauft : null,
        lizenziert: typeof f.lizenziert === "number" ? f.lizenziert : null,
        kritik: typeof f.kritik === "string" ? f.kritik.slice(0, 220) : ""
      });
    }
    return o;
  }

  /* ------------------------------------------------- Charaktere & Firmenruf */
  /* Jede Person gibt es genau einmal. Wer eingestellt ist, verschwindet aus dem
     Markt und steht dauerhaft im eigenen Bestand. Verdienst und Gage hängen an
     Level und Ausbildung; der gemeinsame Ruf schaltet Bewerber frei. */
  var CHARAKTERE = [
    { id: "mia", name: "Mia", rolle: "Praktikantin", g: "w", av: "☕", stufe: 1, ruf: 0, stunde: 27, film: 1.0,
      art: "trinkgeld", artName: "Kaffee-Kick", artWert: 0.007,
      text: "Macht den ersten Kaffee, den ersten Eindruck und den ersten Kunden so heiß, dass er freiwillig mehr zahlt." },
    { id: "robby", name: "Robby", rolle: "Hausmeister", g: "m", av: "🔧", stufe: 1, ruf: 0, stunde: 32, film: 0.6,
      art: "aktion", artName: "Handwerk mit Ansage", artWert: 0.006,
      text: "Repariert das Bett, bevor es quietscht – und das Klientel, bevor es diskutiert. Werkzeug hat er immer dabei." },
    { id: "luna", name: "Luna", rolle: "Nachtfalter", g: "w", av: "🌙", stufe: 1, ruf: 0, stunde: 38, film: 1.4,
      art: "wunsch", artName: "Gespräch in der Dämmerung", artWert: 0.010,
      text: "Arbeitet nur nach Sonnenuntergang und behauptet, das sei künstlerische Freiheit. Die Kasse glaubt ihr." },
    { id: "kalle", name: "Kalle", rolle: "Türsteher", g: "m", av: "💪", stufe: 2, ruf: 8, stunde: 120, film: 0.5,
      art: "kunden", artName: "Türsteher-Autorität", artWert: 0.020,
      text: "Lässt keinen rein, der nicht ordentlich steht – und meint damit ausdrücklich die Tür. Die Gäste stehen trotzdem." },
    { id: "roxy", name: "Roxy", rolle: "Hostess", g: "w", av: "💋", stufe: 2, ruf: 8, stunde: 150, film: 1.6,
      art: "trinkgeld", artName: "Stammkunden-Zauber", artWert: 0.009,
      text: "Kennt die Lieblingsgetränke, die Lieblingsräume und die Namen, die keiner sagen darf." },
    { id: "sina", name: "Sina", rolle: "Masseurin", g: "w", av: "🕯️", stufe: 2, ruf: 8, stunde: 180, film: 0.9,
      art: "cooldown", artName: "Öl und Geduld", artWert: 0.006,
      text: "Hat Hände wie ein Knetbares Wunder. Nach ihrer Massage geht jeder Kunde weicher raus als rein." },
    { id: "bella", name: "Bella", rolle: "Studioleitung", g: "w", av: "🎧", stufe: 3, ruf: 18, stunde: 700, film: 1.1,
      art: "kundenFaktor", artName: "Studio-Takt", artWert: 0.003,
      text: "Hört jedes Kichern im Flur und weiß sofort, welches Zimmer mehr Personal braucht. Meistens hat sie recht." },
    { id: "amir", name: "Amir", rolle: "Chauffeur", g: "m", av: "🚕", stufe: 3, ruf: 18, stunde: 900, film: 0.7,
      art: "cooldown", artName: "Nachtfahrplan", artWert: 0.005,
      text: "Kennt jede Abkürzung, jeden Hintereingang und jede Ausrede, die schneller ans Ziel kommt." },
    { id: "nina", name: "Nina", rolle: "Empfangschefin", g: "w", av: "📞", stufe: 3, ruf: 18, stunde: 1150, film: 1.0,
      art: "wunsch", artName: "Termin mit Charme", artWert: 0.008,
      text: "Bucht Doppeltermine so elegant, dass beide Gäste glauben, sie seien der Hauptgewinn." },
    { id: "kessler", name: "Frau Kessler", rolle: "Buchhaltung", g: "w", av: "🧾", stufe: 4, ruf: 28, stunde: 4200, film: 0.4,
      art: "einkommen", artName: "Quittungs-Magie", artWert: 0.006,
      text: "Findet in jeder Rechnung noch eine Zeile, die sich steuerlich lohnt. Und in jedem Gast eine Ausrede." },
    { id: "marco", name: "Marco", rolle: "Barchef", g: "m", av: "🍸", stufe: 4, ruf: 28, stunde: 5200, film: 0.8,
      art: "aktion", artName: "Letzter Drink", artWert: 0.007,
      text: "Mixt Drinks, die nach Urlaub schmecken und nach Betriebsfeier abrechnen. Die Bar ist immer voll." },
    { id: "yara", name: "Yara", rolle: "Domina", g: "w", av: "🖤", stufe: 4, ruf: 28, stunde: 6400, film: 1.9,
      art: "wunsch", artName: "Klare Ansagen", artWert: 0.011,
      text: "Sagt, wo es langgeht, und die Kundschaft zahlt für die Wegbeschreibung. Safeword inklusive." },
    { id: "stella", name: "Stella", rolle: "Marketing", g: "w", av: "📣", stufe: 5, ruf: 38, stunde: 26000, film: 0.6,
      art: "wunschChance", artName: "Reichweiten-Rausch", artWert: 0.004,
      text: "Macht aus einem Gerücht eine Kampagne und aus einer Kampagne einen neuen Stammkunden." },
    { id: "brandt", name: "Dr. Brandt", rolle: "Anwalt", g: "m", av: "⚖️", stufe: 5, ruf: 38, stunde: 31000, film: 0.5,
      art: "wunsch", artName: "Paragraphen-Charme", artWert: 0.006,
      text: "Verwandelt einen Kundenwunsch in einen Vertrag – mit Kleingedrucktem und diskretem Deckblatt." },
    { id: "lola", name: "Lola", rolle: "Showgirl", g: "w", av: "🎭", stufe: 5, ruf: 38, stunde: 39000, film: 2.1,
      art: "trinkgeld", artName: "Auftritt mit Zugabe", artWert: 0.010,
      text: "Betritt die Bühne und die Rechnungen schreiben sich von selbst. Zugabe nur gegen Aufpreis." },
    { id: "carla", name: "Carla", rolle: "Hotelmanagerin", g: "w", av: "🏨", stufe: 6, ruf: 48, stunde: 210000, film: 1.3,
      art: "kunden", artName: "Gäste-Flüsterin", artWert: 0.018,
      text: "Checkt Beschwerden aus, bevor sie einchecken – und Wünsche, bevor sie ausgesprochen sind." },
    { id: "tarik", name: "Tarik", rolle: "Sicherheitschef", g: "m", av: "🛡️", stufe: 6, ruf: 48, stunde: 270000, film: 0.9,
      art: "aktion", artName: "Ruhige Hand", artWert: 0.008,
      text: "Deeskaliert mit einem Blick und einem Satz. Beides sitzt, beides wirkt, beides wird nicht dokumentiert." },
    { id: "gloria", name: "Gloria", rolle: "PR-Agentur", g: "n", av: "✨", stufe: 7, ruf: 58, stunde: 620000, film: 1.1,
      art: "event", artName: "Skandal-Glanz", artWert: 0.008,
      text: "Macht aus jedem peinlichen Moment eine Schlagzeile und aus jeder Schlagzeile eine Zielgruppe." },
    { id: "vivien", name: "Vivien", rolle: "Edelhostess", g: "w", av: "🥂", stufe: 7, ruf: 58, stunde: 800000, film: 2.3,
      art: "trinkgeld", artName: "Champagner-Blick", artWert: 0.012,
      text: "Trinkt mit den Gästen, bis sie vergessen, warum sie eigentlich nur die Rechnung prüfen wollten." },
    { id: "gerd", name: "Gerd", rolle: "Immobilienhai", g: "m", av: "🏢", stufe: 8, ruf: 68, stunde: 2400000, film: 0.3,
      art: "einkommen", artName: "Immobilien-Druck", artWert: 0.007,
      text: "Kauft die Straße, bevor die Laterne weiß, dass sie rot leuchten soll." },
    { id: "sven", name: "Sven", rolle: "Filmproduzent", g: "m", av: "🎬", stufe: 8, ruf: 68, stunde: 3100000, film: 3.0,
      art: "wunsch", artName: "Schnitt mit Vision", artWert: 0.010,
      text: "Sieht in jedem Rohmaterial einen Film – notfalls in der Überwachungskamera. ROSA Pictures ruft schon an." },
    { id: "family", name: "Family Office", rolle: "Vermögensverwaltung", g: "n", av: "💼", stufe: 9, ruf: 78, stunde: 9000000, film: 0.4,
      art: "einkommen", artName: "Diskretions-Dividende", artWert: 0.008,
      text: "Verwaltet Geld so diskret, dass selbst die Steuererklärung rot wird – vor Neugier." },
    { id: "rouge", name: "Madame Rouge", rolle: "Grande Dame", g: "w", av: "🌹", stufe: 9, ruf: 78, stunde: 12000000, film: 2.5,
      art: "kunden", artName: "Roter Teppich", artWert: 0.020,
      text: "Empfängt Gäste wie Staatsbesuche: protokollarisch, teuer und mit einem Lächeln, das nichts verrät." },
    { id: "jeanluc", name: "Jean-Luc", rolle: "Jet-Set-Concierge", g: "m", av: "🛎️", stufe: 10, ruf: 88, stunde: 34000000, film: 1.6,
      art: "cooldown", artName: "Jetlag-Trick", artWert: 0.006,
      text: "Bucht Suite, Jet und Alibi – und ist schneller zurück als die Bettwäsche trocken." },
    { id: "winkel", name: "Dr. Winkel", rolle: "Lobbyist", g: "m", av: "🤝", stufe: 10, ruf: 88, stunde: 42000000, film: 0.6,
      art: "wunsch", artName: "Lobby-Kunst", artWert: 0.008,
      text: "Macht aus einem Kundenwunsch eine Betriebsausgabe und aus dem Finanzamt einen Stammgast." },

    /* ------------------------------------------------ Stufe 6: Legenden */
    { id: "omi", name: "Omi", rolle: "Grand Dame", g: "w", av: "👵", stufe: 2, ruf: 0, stunde: 190, film: 1.8,
      art: "kunden", artName: "Ansage mit Erfahrung", artWert: 0.012, eig: "omi", eigName: "Grand Dame",
      zitat: "Ich brauche keinen Schlaf. Ich brauche Kunden mit Geschmack – und beides ist selten.",
      text: "Führt das Haus seit vor deiner Geburt und lässt sich von niemandem sagen, wie man ein Bett macht. Außer von sich selbst. Und selbst dann ungern." },
    { id: "opi", name: "Opi", rolle: "Alter Fuchs", g: "m", av: "🧓", stufe: 2, ruf: 4, stunde: 165, film: 1.2,
      art: "einkommen", artName: "Alte Verbindungen", artWert: 0.010, eig: "opi", eigName: "Alter Fuchs",
      zitat: "Früher hat ein Handtuch gereicht. Heute braucht jeder ein Passwort und eine Lebensgeschichte.",
      text: "War früher überall dabei und erzählt es jedem. Hat für jedes Problem eine Lösung von 1978 und für jede Lösung ein neues Problem." },
    { id: "kevin", name: "Kevin", rolle: "Ewiger Azubi", g: "m", av: "🧢", stufe: 1, ruf: 0, stunde: 70, film: 0.4,
      art: "aktion", artName: "Lernender Fleiß", artWert: 0.002, eig: "azubi", eigName: "Ewiger Azubi",
      zitat: "Ich lerne noch. Ich lerne sehr lange. Aber ich lerne.",
      text: "Azubi im siebten Jahr. Kann inzwischen drei Aufgaben und fragt bei allen vieren nach. Kostet fast nichts und weiß es nicht zu schätzen." },
    { id: "paule", name: "Paule", rolle: "Springer", g: "m", av: "🍀", stufe: 2, ruf: 2, stunde: 150, film: 0.8,
      art: "event", artName: "Restglück", artWert: 0.010, eig: "pech", eigName: "Pechvogel",
      zitat: "Ich schwöre, der Kühlschrank war vorher schon offen.",
      text: "Hat einmal eine Schicht ohne Zwischenfall geschafft. Es war die, als er krank war. Zieht Katastrophen an und manchmal auch das große Los." },
    { id: "hilde", name: "Hilde", rolle: "Schichtleitung", g: "w", av: "⏰", stufe: 3, ruf: 10, stunde: 480, film: 0.9,
      art: "cooldown", artName: "Doppelschicht", artWert: 0.006, eig: "ueberstunden", eigName: "Überstundenkönigin",
      zitat: "Ich brauche kein Lob. Ich brauche nur, dass es jemand merkt.",
      text: "Macht freiwillig länger, weil sie sonst niemanden hätte, dem sie sagen kann, dass sie länger macht. Erwartet dafür Anerkennung. Lautlos, aber messbar." },
    { id: "bo", name: "Bo", rolle: "Allrounder", g: "m", av: "🔋", stufe: 3, ruf: 12, stunde: 560, film: 1.1,
      art: "aktion", artName: "Schicht ohne Ende", artWert: 0.008, eig: "workaholic", eigName: "Workaholic",
      zitat: "Pause ist, wenn die Kasse leer ist.",
      text: "Arbeitet, bis die Beine zittern, und dann noch eine Schicht, weil Zittern kein Kündigungsgrund ist. Fällt irgendwann um – meistens mitten in der Schicht." },
    { id: "desiree", name: "Desiree", rolle: "Empfangsdame", g: "w", av: "🎭", stufe: 3, ruf: 8, stunde: 400, film: 1.6,
      art: "trinkgeld", artName: "Auftritt am Empfang", artWert: 0.008, eig: "drama", eigName: "Dramaqueen",
      zitat: "Ich bin nicht empfindlich. Ich bin nur die Einzige hier, die etwas fühlt.",
      text: "Ein fehlendes Kissen ist bei ihr ein Attentat, eine falsche Bemerkung eine Staatsaffäre, ein Arbeitstag ein Dreiakter mit Pause." },
    { id: "nele", name: "Nele", rolle: "Naturtalent", g: "w", av: "🌱", stufe: 3, ruf: 6, stunde: 420, film: 2.2,
      art: "einkommen", artName: "Einfach gut", artWert: 0.008, eig: "talent", eigName: "Naturtalent",
      zitat: "Ich mach das einfach so. Weiß auch nicht, warum alle so gucken.",
      text: "Ein Naturtalent. Leider weiß sie es nicht und hält die Begeisterung der Gäste für Freundlichkeit. Alle nutzen es aus. Auch du." },
    { id: "knuth", name: "Knuth", rolle: "Einkauf", g: "m", av: "🪙", stufe: 3, ruf: 10, stunde: 280, film: 0.5,
      art: "einkommen", artName: "Cent-Jagd", artWert: 0.004, eig: "sparfuchs", eigName: "Sparfuchs",
      zitat: "Sparen ist keine Tugend. Sparen ist ein Hobby mit Rendite.",
      text: "Dreht jeden Euro zweimal um und findet beim zweiten Mal noch einen Cent, der ihm gehört. Spart auch dort, wo es keiner merkt – bis es quietscht." },
    { id: "werner", name: "Werner", rolle: "Haustechnik", g: "m", av: "📼", stufe: 3, ruf: 8, stunde: 300, film: 0.4,
      art: "cooldown", artName: "Alles selbst gemacht", artWert: 0.004, eig: "technik", eigName: "Technikverweigerer",
      zitat: "Früher gab es Strom, Handtücher und Respekt. Jetzt gibt es Apps.",
      text: "Hält WLAN für eine Verschwörung und Kartenzahlung für eine Beleidigung. Repariert dafür alles, was andere längst weggeworfen hätten." },
    { id: "juergen", name: "Jürgen", rolle: "Theke", g: "m", av: "🍺", stufe: 3, ruf: 6, stunde: 260, film: 1.3,
      art: "wunsch", artName: "Drei-Uhr-Idee", artWert: 0.008, eig: "philosoph", eigName: "Feierabendphilosoph",
      zitat: "Weißt du, was das Problem ist? Das Problem ist der Kaffee. Und die Gesellschaft. Und du.",
      text: "Arbeitet, um sich über die Arbeit zu unterhalten. Hat die besten Ideen des Hauses – meistens um drei Uhr morgens, wenn keiner zuhört." },
    { id: "enzo", name: "Enzo", rolle: "Barmann", g: "m", av: "🍷", stufe: 4, ruf: 18, stunde: 2400, film: 1.4,
      art: "kunden", artName: "Charme ohne Haftung", artWert: 0.012, eig: "schuerze", eigName: "Schürzenjäger",
      zitat: "Ich mache keine Versprechen. Ich mache Stimmung.",
      text: "Sieht jede Kollegin als potenzielles Kompliment und jedes Kompliment als Betriebsvereinbarung. Die Eifersucht ist bei ihm kein Gefühl, sondern ein Betriebsausflug." },
    { id: "rico", name: "Rico", rolle: "Hauptdarsteller", g: "m", av: "⭐", stufe: 4, ruf: 20, stunde: 2800, film: 2.4,
      art: "trinkgeld", artName: "Star-Aufschlag", artWert: 0.010, eig: "star", eigName: "Superstar",
      zitat: "Ich brauche keinen Regisseur. Ich brauche einen Spiegel mit besserem Licht.",
      text: "Nennt sich selbst Hauptdarsteller, obwohl er noch nie vor einer Kamera stand. Die Kamera hat es überlebt. Er redet noch darüber." },
    { id: "kalt", name: "Frau Kalt", rolle: "Verhandlung", g: "w", av: "🧊", stufe: 5, ruf: 34, stunde: 22000, film: 0.8,
      art: "einkommen", artName: "Kalter Preis", artWert: 0.008, eig: "kalt", eigName: "Eiskalte Geschäftsfrau",
      zitat: "Freundlichkeit ist eine Währung. Ich zahle nicht in Fremdwährung.",
      text: "Verhandelt so kalt, dass Lieferanten mit Handschuhen kommen. Hat noch nie einen Preis akzeptiert, den sie nicht selbst erfunden hat." },
    /* Neue Mitarbeiterinnen aus der Porträtübersicht. Jede hat ihr festes
       Porträt (Feld `portrait`), damit es keine Doppelungen gibt und alte
       Zufallszuordnungen der bisherigen 39 Charaktere unverändert bleiben. */
    { id: "gina", name: "Gina", rolle: "Bardame", g: "w", av: "🍹", stufe: 2, ruf: 12, stunde: 210, film: 0.8,
      art: "trinkgeld", artName: "Letzte Runde", artWert: 0.008,
      zitat: "Ein Drink aufs Haus ist ein Werkzeug. Das zweite Glas ist eine Investition.",
      text: "Hinter der Theke kennt sie jedes Stammglas und jeden, der zu viel getrunken hat. Ihr Lächeln rechnet mit.",
      portrait: "portraits/frau-schlecht-08.webp" },
    { id: "rita", name: "Rita", rolle: "Thekenkraft", g: "w", av: "🥃", stufe: 2, ruf: 14, stunde: 240, film: 1.0,
      art: "wunschChance", artName: "Rote Lippen, klare Preise", artWert: 0.003,
      zitat: "Ich verkaufe keine Getränke. Ich verkaufe den Grund, warum das nächste noch nicht reicht.",
      text: "Verkauft an der Theke nicht nur Getränke, sondern auch die Geschichte, warum das nächste noch nicht reicht.",
      portrait: "portraits/frau-schlecht-09.webp" },
    { id: "sandy", name: "Sandy", rolle: "Servicekraft", g: "w", av: "🍸", stufe: 2, ruf: 12, stunde: 190, film: 0.9,
      art: "trinkgeld", artName: "Große Frisur, große Runde", artWert: 0.006,
      zitat: "Volumen ist alles – im Haar, im Glas und auf der Rechnung.",
      text: "Bedient mit einer Frisur, die mehr Volumen hat als das Haushaltsbuch – und mit einem Lächeln, das die Rechnung schneller macht.",
      portrait: "portraits/frau-schlecht-10.webp" },
    { id: "melanie", name: "Mela", rolle: "Telefonistin", g: "w", av: "☎️", stufe: 2, ruf: 10, stunde: 170, film: 0.7,
      art: "wunsch", artName: "Termine nach Mitternacht", artWert: 0.006,
      zitat: "Ich habe einen Termin frei. Sag mir nicht, wofür – ich frage nicht.",
      text: "Nimmt Anrufe entgegen, bucht Termine und vergisst nie einen Namen – besonders nicht den, der gerade nicht genannt werden soll.",
      portrait: "portraits/frau-schlecht-11.webp" },
    { id: "helena", name: "Helena", rolle: "Fotomodell", g: "w", av: "📸", stufe: 5, ruf: 36, stunde: 14000, film: 1.7,
      art: "trinkgeld", artName: "Blitzlicht-Bonus", artWert: 0.009,
      zitat: "Die Kamera liebt mich. Zum Glück ist sie nicht die Einzige, die zahlt.",
      text: "Weiß, welche Seite der Kamera teuer aussieht, und steht immer genau auf der richtigen. Der Rest ist Licht.",
      portrait: "portraits/frau-gut-08.webp" },
    { id: "chiara", name: "Chiara", rolle: "Luxusbegleitung", g: "w", av: "🍾", stufe: 5, ruf: 36, stunde: 18000, film: 1.5,
      art: "wunsch", artName: "Gute Gesellschaft", artWert: 0.009,
      zitat: "Man merkt sich mich. Selten den Namen, immer das Lächeln.",
      text: "Begleitet Gäste zu Empfängen und sorgt dafür, dass niemand bemerkt, wer die Rechnung unterschrieben hat.",
      portrait: "portraits/frau-gut-09.webp" },
    { id: "mei", name: "Mei", rolle: "Edelmasseurin", g: "w", av: "🪷", stufe: 5, ruf: 40, stunde: 22000, film: 1.4,
      art: "cooldown", artName: "Ruhige Hände", artWert: 0.007,
      zitat: "Der Rücken lügt nicht. Der Mund verkauft nur die Geschichte dazu.",
      text: "Bringt jeden Rücken wieder in Form und jeden Gast dazu, den nächsten Termin gleich mitzubuchen.",
      portrait: "portraits/frau-gut-10.webp" },
    { id: "amara", name: "Amara", rolle: "Showtalent", g: "w", av: "🌟", stufe: 5, ruf: 42, stunde: 26000, film: 2.0,
      art: "kunden", artName: "Publikumsliebling", artWert: 0.014,
      zitat: "Ich bin nicht der Hauptgewinn. Ich bin der ganze Abend.",
      text: "Betritt den Raum und alle drehen sich um. Die Gäste kommen ihretwegen – und kommen wieder.",
      portrait: "portraits/frau-gut-11.webp" }
  ];

  /* ------------------------------------------------------- Besucher (Männer)
     Neue Männer aus der Porträtübersicht. Sie sind ausdrücklich keine
     Mitarbeiter und tauchen nicht im Personalmarkt oder in der Anwerbung
     auf. Jeder Ort zeigt eine wechselnde Auswahl; die Figuren selbst
     gehören zur Spielwelt (rotlicht-welt.js). */
  var BESUCHER = [
    { id: "rudi", name: "Rudi", rolle: "Stammgast", g: "m", qualitaet: "gut", ort: "cafe",
      portrait: "portraits/mann-gut-08.webp",
      text: "Roter Sakko, kühles Bier, feste Meinung: Im Café Lila schmeckt der Kaffee besser, wenn er nicht aus der Kaffeemaschine kommt.",
      zitat: "Setz dich, Fremder – die nächste Runde zahl ich. Irgendwann." },
    { id: "ole", name: "Ole", rolle: "Cocktail-Liebhaber", g: "m", qualitaet: "gut", ort: "cafe",
      portrait: "portraits/mann-gut-09.webp",
      text: "Trägt Leopardenmuster mit Überzeugung und bestellt jeden Abend denselben Cocktail. Die Bedienung weiß längst, dass er ihn nicht austrinkt.",
      zitat: "Ein Cocktail ist wie ein Geschäft: viel Eis, wenig Inhalt, und trotzdem will jeder einen." },
    { id: "marvin", name: "Marvin", rolle: "Kapuzenkind", g: "m", qualitaet: "schlecht", ort: "cafe",
      portrait: "portraits/mann-schlecht-08.webp",
      text: "Sitzt stundenlang mit einer Tasse Kaffee in der Ecke und nennt es Netzwerken.",
      zitat: "Ich habe da einen Plan. Der ist noch in der Kapuze." },
    { id: "dario", name: "Dario", rolle: "Mann fürs Grobe", g: "m", qualitaet: "gut", ort: "rotlichtviertel",
      portrait: "portraits/mann-gut-10.webp",
      text: "Anzug, Hut, Zigarre: Dario sieht aus, als würde die Straße ihm gehören – und als würde er die Miete dafür bar kassieren.",
      zitat: "Die Laterne leuchtet nur, weil ich sie lasse." },
    { id: "sascha", name: "Sascha", rolle: "Champagner-Pate", g: "m", qualitaet: "gut", ort: "rotlichtviertel",
      portrait: "portraits/mann-gut-11.webp",
      text: "Lila Leopard, Goldkettchen, Champagnerglas. Sascha ist nicht reich, er sieht nur aus wie eine Anzahlung.",
      zitat: "Erfolg ist Geschmackssache. Mein Geschmack ist teuer." },
    { id: "marek", name: "Marek", rolle: "Goth aus der Unterführung", g: "m", qualitaet: "schlecht", ort: "rotlichtviertel",
      portrait: "portraits/mann-schlecht-09.webp",
      text: "Weißes Make-up, schwarzer Mantel, keine Eile. Marek taucht auf, wenn die Straße leer wird und die Laterne flackert.",
      zitat: "Die Nacht ist nicht dunkel. Sie trägt nur Schwarz." },
    { id: "uwe", name: "Uwe", rolle: "Reisender", g: "m", qualitaet: "gut", ort: "bahnhof",
      portrait: "portraits/mann-gut-12.webp",
      text: "Steht mit Lederjacke am Gleis und redet mit jedem, der nicht schnell genug wegläuft.",
      zitat: "Der Zug hat Verspätung. Ich auch. Wir verstehen uns." },
    { id: "tobias", name: "Tobias", rolle: "Winterurlauber", g: "m", qualitaet: "gut", ort: "bahnhof",
      portrait: "portraits/mann-gut-13.webp",
      text: "Skibrille auf der Stirn, Winterjacke im Hochsommer: Tobias kommt gerade aus den Bergen und hat es immer noch nicht gemerkt.",
      zitat: "In den Bergen ist es kälter. Hier auch, wenn man nicht aufpasst." },
    { id: "timo", name: "Timo", rolle: "Skater", g: "m", qualitaet: "schlecht", ort: "bahnhof",
      portrait: "portraits/mann-schlecht-10.webp",
      text: "Rucksack, Hoodie, Skateboard: Timo nimmt die Rolltreppe hoch, den Aufzug runter und jede Pflanze als Rampe mit.",
      zitat: "Ich bin nicht obdachlos, ich bin flexibel." },
    { id: "ralle", name: "Ralle", rolle: "Kneipenprofi", g: "m", qualitaet: "schlecht", ort: "kneipe",
      portrait: "portraits/mann-schlecht-11.webp",
      text: "Kennt an der Eckkneipe jeden Hocker und jeden Tresen auswendig. Nach dem dritten Bier wird er ehrlich – leider.",
      zitat: "Noch eins, dann geh ich. Das sage ich seit vier Bier." },
    { id: "theo", name: "Theo", rolle: "Bandshirt-Rocker", g: "m", qualitaet: "schlecht", ort: "kneipe",
      portrait: "portraits/mann-schlecht-12.webp",
      text: "Langhaarig, bärtig, im Band-Shirt. Theo erklärt jedem, dass die Musik früher besser war, und bestellt trotzdem die Hausmarke.",
      zitat: "Früher war alles lauter. Auch die Ausreden." },
    { id: "deniz", name: "Deniz", rolle: "Stammtisch-Taktiker", g: "m", qualitaet: "schlecht", ort: "kneipe",
      portrait: "portraits/mann-schlecht-13.webp",
      text: "Sitzt am Fenster, dreht sich eine Zigarette und kommentiert jedes Fußballspiel, als würde er selbst auf dem Platz stehen.",
      zitat: "Ich sage ja nur, wie ich es machen würde. Anstoß war vor zehn Minuten." },
    { id: "alex", name: "Alex", rolle: "Queer-Punk", g: "m", qualitaet: "schlecht", ort: "unterfuehrung",
      portrait: "portraits/mann-schlecht-14.webp",
      text: "Pinkes Cheerleader-Outfit, rosa Haare, Handtasche: Alex nimmt die Unterführung als Bühne und wirft jedem, der schaut, einen Kuss zu.",
      zitat: "Wer nicht guckt, hat selber Schuld. Wer guckt, zahlt." },
    { id: "mika", name: "Mika", rolle: "Neon-Punk", g: "m", qualitaet: "schlecht", ort: "unterfuehrung",
      portrait: "portraits/mann-schlecht-15.webp",
      text: "Regenbogen-Irokeschnitt unter der Neon-Felljacke. Mika ist in der Unterführung das Bunteste zwischen den Graffitis.",
      zitat: "Farblos war gestern. Ich bin heute." },
    { id: "luca", name: "Luca", rolle: "Passant", g: "m", qualitaet: "schlecht", ort: "bahnhofsviertel",
      portrait: "portraits/mann-schlecht-16.webp",
      text: "Rosa T-Shirt, blauer Rock, weiße Strümpfe. Luca flaniert durchs Bahnhofsviertel, als hätte er persönlich für das neue Straßenbild gesorgt.",
      zitat: "Das ist kein Rock. Das ist eine Aussage." }
  ];

  /* ------------------------------------------------------- Gästeabend
     Kern der aktiven Spielschleife: Jeder Abend bringt eine kleine Runde
     vorhandener Besucher aus der Welt. Jeder Gast hat einen Wunsch, einen
     passenden Raum und manchmal einen Produktwunsch. Wer wen bedient,
     entscheidet über Erlös, Laune, Stammpunkte und Ruf. Jede Person arbeitet
     pro Runde höchstens einmal; wer im Dreh steht, fehlt. */
  var GAST_TAGS = {
    herz: { name: "Zuwendung", raum: "zimmer", text: "Sucht Nähe, ein offenes Ohr und eine ruhige Hand." },
    kraft: { name: "Kraft", raum: "zimmer", text: "Will anpacken, nicht nur reden." },
    show: { name: "Auftritt", raum: "gastraum", ersatz: "zimmer", text: "Will eine Bühne und jemanden, der sie füllt." },
    bar: { name: "Bar", raum: "gastraum", text: "Will reden, trinken und großzügig sein." },
    massage: { name: "Massage", raum: "zimmer", text: "Will Verspannung loswerden und danach gehen." },
    studio: { name: "Studio", raum: "fotostudio", text: "Will vor die Kamera – oder direkt daneben stehen." },
    hotel: { name: "Übernachtung", raum: "hotel", text: "Will ein Zimmer, Frühstück und Diskretion." },
    buero: { name: "Diskretion", raum: "buero", ersatz: "zimmer", text: "Will reden, ohne dass es jemand aufschreibt." }
  };
  var GAST_REIHENFOLGE = ["herz", "kraft", "show", "bar", "massage", "studio", "hotel", "buero"];
  var BESUCHER_WUNSCH = {
    rudi: ["herz", "buero"], ole: ["bar", "herz"], marvin: ["herz", "kraft"],
    dario: ["kraft", "buero"], sascha: ["show", "bar"], marek: ["show", "studio"],
    uwe: ["hotel", "massage"], tobias: ["massage", "hotel"], timo: ["kraft", "herz"],
    ralle: ["bar", "herz"], theo: ["show", "bar"], deniz: ["herz", "buero"],
    alex: ["show", "studio"], mika: ["studio", "show"], luca: ["studio", "herz"]
  };
  var CHARAKTER_TAGS = {
    mia: ["herz"], luna: ["herz", "buero"], robby: ["kraft"], kevin: ["kraft", "herz"],
    gina: ["bar", "show"], kalle: ["kraft"], melanie: ["herz", "buero"], omi: ["buero", "herz"],
    opi: ["kraft", "buero"], paule: ["kraft"], rita: ["bar", "show"], roxy: ["herz", "show"],
    sandy: ["herz", "bar"], sina: ["massage"], amir: ["hotel", "kraft"], bella: ["studio", "herz"],
    bo: ["kraft"], desiree: ["herz", "buero"], hilde: ["buero", "herz"], juergen: ["bar", "herz"],
    knuth: ["buero"], nele: ["studio", "show"], nina: ["herz", "buero"], werner: ["kraft"],
    enzo: ["bar", "herz"], kessler: ["buero"], marco: ["bar"], rico: ["studio", "show"],
    yara: ["show", "massage"], amara: ["show", "herz"], brandt: ["buero"], chiara: ["hotel", "herz"],
    helena: ["studio", "show"], kalt: ["buero"], lola: ["show", "herz"], mei: ["massage", "herz"],
    stella: ["show", "buero"], carla: ["hotel", "buero"], tarik: ["kraft"], gloria: ["show", "buero"],
    vivien: ["hotel", "herz"], gerd: ["buero"], sven: ["studio", "buero"], family: ["buero"],
    rouge: ["hotel", "show"], jeanluc: ["hotel", "buero"], winkel: ["buero", "bar"]
  };
  var GAST_WERT = 0.38;
  var GAST_RUNDE_MAX = 6;
  var GAST_PAUSE = 18;

  function weltFlag(s, name) {
    return !!(s && s.welt && s.welt.flags && s.welt.flags[name]);
  }
  function hausRaumAktiv(s, id) {
    return !!(s && s.hausRaeume && s.hausRaeume[id]);
  }
  function besucherDef(id) {
    for (var i = 0; i < BESUCHER.length; i++) if (BESUCHER[i].id === id) return BESUCHER[i];
    return null;
  }
  function charakterTags(def) {
    if (!def) return [];
    var roh = CHARAKTER_TAGS[def.id];
    return roh && roh.length ? roh.slice() : [];
  }
  function charakterTagName(def) {
    var t = charakterTags(def);
    return t.length && GAST_TAGS[t[0]] ? GAST_TAGS[t[0]].name : "";
  }
  function charakterTagText(def) {
    var t = charakterTags(def), namen = [];
    for (var i = 0; i < t.length; i++) if (GAST_TAGS[t[i]]) namen.push(GAST_TAGS[t[i]].name);
    return namen.join(" · ");
  }
  function gastTagName(tag) { return GAST_TAGS[tag] ? GAST_TAGS[tag].name : ""; }

  /* Welcher Raum steht für diesen Wunsch bereit? */
  function gastRaum(s, tag) {
    var def = GAST_TAGS[tag];
    if (!def) return "";
    if (def.raum === "zimmer") return Math.max(0, ganz(s.zimmer)) >= 1 ? "zimmer" : "";
    if (def.raum === "gastraum") {
      if (anlageGebaut(s, "gastraum")) return "gastraum";
      return def.ersatz === "zimmer" && Math.max(0, ganz(s.zimmer)) >= 1 ? "zimmer" : "";
    }
    if (def.raum === "buero") {
      if (anlageGebaut(s, "buero")) return "buero";
      return def.ersatz === "zimmer" && Math.max(0, ganz(s.zimmer)) >= 1 ? "zimmer" : "";
    }
    if (def.raum === "fotostudio") return anlageGebaut(s, "fotostudio") ? "fotostudio" : "";
    if (def.raum === "hotel") return anlageGebaut(s, "hotel") ? "hotel" : "";
    return "";
  }
  function gastBereit(s) {
    for (var i = 0; i < GAST_REIHENFOLGE.length; i++) {
      if (!gastRaum(s, GAST_REIHENFOLGE[i])) continue;
      for (var b = 0; b < BESUCHER.length; b++) {
        var w = BESUCHER_WUNSCH[BESUCHER[b].id] || [];
        if (w.indexOf(GAST_REIHENFOLGE[i]) >= 0) return true;
      }
    }
    return false;
  }
  function gastRaumName(raum) {
    if (raum === "zimmer") return "Zimmer";
    if (raum === "gastraum") return "Gastraum";
    if (raum === "fotostudio") return "Fotostudio";
    if (raum === "hotel") return "Hotel";
    if (raum === "buero") return "Büro";
    return raum || "";
  }
  function gastRundenGroesse(s) {
    var n = 3;
    if (anlageGebaut(s, "gastraum")) n++;
    if (anlageGebaut(s, "hotel")) n++;
    if (gebaeudeIndex(s) >= 8) n++;
    if (weltFlag(s, "nachbar")) n++;
    return Math.min(GAST_RUNDE_MAX, n);
  }
  function gastQualitaet(s, def) {
    var q = def && def.qualitaet === "gut" ? "gut" : "schlecht";
    var idx = gebaeudeIndex(s), ruf = firmenRuf(s);
    if (q === "schlecht") {
      if (idx >= 7 && ruf >= 65) q = "gut";
      if (weltFlag(s, "stammkreis") && idx >= 4 && ruf >= 55) q = "gut";
      return q;
    }
    /* Ein erfolgreicher Film (ROSA Pictures) macht die Adresse bekannt. */
    var hatFilm = false;
    if (s.film && Array.isArray(s.film.archiv)) {
      for (var fi = 0; fi < s.film.archiv.length; fi++) {
        var f = s.film.archiv[fi];
        if (f && (f.modus === "lizenz" || f.modus === "verkauft") && zahl(f.qualitaet, 0) >= 55) { hatFilm = true; break; }
      }
    }
    var vipAb = (weltFlag(s, "doku") || hatFilm) ? 5 : 6;
    var vipRuf = weltFlag(s, "doku") ? 60 : (hatFilm ? 65 : 70);
    if (idx >= vipAb && ruf >= vipRuf) q = "vip";
    if (weltFlag(s, "stammkreis") && idx >= 5) q = "vip";
    return q;
  }
  function gastQualitaetName(q) {
    return q === "vip" ? "VIP" : (q === "gut" ? "Gut" : "Laufkunde");
  }
  function gastProduktWunsch(s, qual) {
    var pool = [], i;
    if (sexshopBesitz(s)) {
      for (i = 0; i < SORTIMENT.length; i++) {
        if (produktBestand(s, SORTIMENT[i].id) > 0) pool.push({ art: "shop", id: SORTIMENT[i].id });
      }
    }
    if (s.schwarz && s.schwarz.bestand) {
      for (i = 0; i < SCHWARZ.length; i++) {
        if (schwarzBestand(s, SCHWARZ[i].id) > 0) pool.push({ art: "schwarz", id: SCHWARZ[i].id });
      }
    }
    if (!pool.length) return null;
    var chance = qual === "schlecht" ? 0.22 : (qual === "vip" ? 0.55 : 0.4);
    if (weltFlag(s, "broschuere")) chance += 0.08;
    if (Math.random() > chance) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  var ABEND_SERIE_BONUS = 0.12;
  var ABEND_SERIE_MAX = 3;
  var ABEND_TEIL_WERT = 0.85;
  var ABEND_STARGAST_WERT = 1.5;
  var FILM_KULT_AB = 60;
  var FILM_KULT_BONUS = 0.03;
  var FILM_KULT_MAX = 4;
  var ABEND_GUNST_MAX = 3;
  var ABEND_GUNST_BONUS = 0.10;
  var EIG_ABEND_TEXT = {
    talent: "Naturtalent: +0,25 Paarungsfaktor bei voller Passung, +0,08 bei teilweise",
    star: "Superstar: +0,20 Paarungsfaktor bei voller Passung, +0,08 bei teilweise",
    azubi: "Ewiger Azubi: −0,25 Paarungsfaktor bei voller Passung, −0,10 bei teilweise",
    drama: "Dramaqueen: +0,10 Paarungsfaktor bei voller Passung, −0,10 ohne Treffer",
    pech: "Pechvogel: 15 % Ausrutscher (×0,55)",
    workaholic: "Workaholic: bedient bis zu 2 Gäste pro Abend",
    ueberstunden: "Überstundenkönigin: +15 % Erlös ab der zweiten Bedienung im Abend",
    kalt: "Eiskalte Geschäftsfrau: +20 % Erlös bei VIPs, −15 % bei Laufkunden",
    sparfuchs: "Sparfuchs: +10 % Erlös bei Gästen ohne Produktverkauf",
    philosoph: "Feierabendphilosoph: +1 Stammpunkt bei voller Passung"
  };
  function eigAbendText(def) {
    return def && EIG_ABEND_TEXT[def.eig] ? EIG_ABEND_TEXT[def.eig] : "";
  }
  /* Gunst: ein Gast, der passend bedient wurde, kennt das Haus und zahlt
     beim nächsten Besuch mehr. Teil-Treffer kosten eine Stufe, Fehlgriff oder
     Vorbeigehen setzen zurück. */
  function abendGunstSauber(roh) {
    var out = {};
    if (!roh || typeof roh !== "object") return out;
    for (var i = 0; i < BESUCHER.length; i++) {
      var id = BESUCHER[i].id, n = begrenze(ganz(roh[id]), 0, ABEND_GUNST_MAX);
      if (n > 0) out[id] = n;
    }
    return out;
  }
  function abendGunstWert(s, gastId) {
    if (!s || !s.abendGunst || typeof s.abendGunst !== "object") return 0;
    return begrenze(ganz(s.abendGunst[gastId]), 0, ABEND_GUNST_MAX);
  }
  function abendGunstSetzen(s, gastId, wert) {
    if (!s) return 0;
    if (!s.abendGunst || typeof s.abendGunst !== "object") s.abendGunst = {};
    var n = begrenze(ganz(wert), 0, ABEND_GUNST_MAX);
    if (n > 0) s.abendGunst[gastId] = n; else delete s.abendGunst[gastId];
    return n;
  }

  /* Das Hausprogramm der großen Häuser wirkt direkt im Gästeabend. */
  function abendPauseFuer(s) {
    return gebaeudeIndex(s) >= 6 ? 0 : GAST_PAUSE;
  }
  function abendStimmung(s) {
    var serie = s && s.abend ? Math.max(0, ganz(s.abend.serie)) : 0;
    return 1 + Math.min(ABEND_SERIE_MAX, serie) * ABEND_SERIE_BONUS;
  }
  function filmKultAnzahl(s) {
    if (!s || !s.film || !Array.isArray(s.film.archiv)) return 0;
    var n = 0;
    for (var i = 0; i < s.film.archiv.length; i++) {
      var f = s.film.archiv[i];
      if (f && f.modus === "lizenz" && zahl(f.qualitaet, 0) >= FILM_KULT_AB) n++;
    }
    return n;
  }
  function filmKultBonus(s) {
    return Math.min(FILM_KULT_MAX, filmKultAnzahl(s)) * FILM_KULT_BONUS;
  }
  function hausProgramm(s) {
    var liste = [], idx = gebaeudeIndex(s);
    for (var i = 0; i <= idx && i < GEBAEUDE.length; i++) {
      if (GEBAEUDE[i].programm) liste.push({ name: GEBAEUDE[i].programm, text: GEBAEUDE[i].programmText || "" });
    }
    return liste;
  }
  function gastTagListe(gaste) {
    if (!gaste) return [];
    if (Array.isArray(gaste.tags) && gaste.tags.length) return gaste.tags.slice();
    return gaste.tag ? [gaste.tag] : [];
  }
  function gastTagNamen(gaste) {
    var liste = gastTagListe(gaste), namen = [];
    for (var i = 0; i < liste.length; i++) if (GAST_TAGS[liste[i]]) namen.push(GAST_TAGS[liste[i]].name);
    return namen.join(" + ");
  }
  /* Zweiter Wunsch für VIPs: nur wenn der Raum da ist und jemand im Team
     beide Wünsche erfüllen könnte. So entsteht eine echte Wahl. */
  function gastZweiterWunsch(s, tag, wunschListe) {
    var moeglich = [], i, id;
    for (i = 0; i < wunschListe.length; i++) {
      var t2 = wunschListe[i];
      if (!t2 || t2 === tag || !GAST_TAGS[t2] || !gastRaum(s, t2)) continue;
      var hat = false;
      for (id in s.charaktere) {
        if (!s.charaktere[id]) continue;
        var ct = charakterTags(charakterDef(id));
        if (ct.indexOf(tag) >= 0 && ct.indexOf(t2) >= 0) { hat = true; break; }
      }
      if (hat) moeglich.push(t2);
    }
    if (!moeglich.length) return "";
    return moeglich[Math.floor(Math.random() * moeglich.length)];
  }

  function abendAktion(s, jetzt) {
    if (!s) return null;
    var jetztMs = typeof jetzt === "number" ? jetzt : Date.now();
    if (!charakterListe(s).length) return null;
    if (s.abend && Array.isArray(s.abend.gaeste) && s.abend.gaeste.length) {
      var offen = 0, i;
      for (i = 0; i < s.abend.gaeste.length; i++) if (!s.abend.gaeste[i].erledigt) offen++;
      if (offen > 0) {
        return { modus: "offen", text: "Gästeabend · " + offen + (offen === 1 ? " Gast wartet" : " Gäste warten"),
          offen: offen, gesamt: s.abend.gaeste.length };
      }
      var rest = Math.max(0, Math.ceil((zahl(s.abend.naechste, 0) - jetztMs) / 1000));
      if (rest > 0) return { modus: "pause", rest: rest, text: "Gästeabend · kurz Pause", offen: 0, gesamt: s.abend.gaeste.length };
      return { modus: "weiter", text: "Gästeabend · nächste Runde", offen: 0, gesamt: s.abend.gaeste.length };
    }
    if (!gastBereit(s)) return null;
    return { modus: "start", text: "Gästeabend starten", offen: 0, gesamt: 0 };
  }

  function abendStarten(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (!charakterListe(s).length) {
      return { ok: false, grund: "personal", text: "Ohne Personal gibt es keinen Gästeabend. Stell zuerst jemanden ein." };
    }
    if (s.abend && Array.isArray(s.abend.gaeste) && s.abend.gaeste.length) {
      for (var q = 0; q < s.abend.gaeste.length; q++) {
        if (!s.abend.gaeste[q].erledigt) return { ok: false, grund: "offen", text: "Der laufende Abend ist noch nicht vorbei." };
      }
      var warte = Math.max(0, Math.ceil((zahl(s.abend.naechste, 0) - t) / 1000));
      if (warte > 0) return { ok: false, grund: "pause", rest: warte, text: "Die nächsten Gäste kommen in " + warte + " s." };
    }
    if (!gastBereit(s)) return { ok: false, grund: "raum", text: "Für Gäste fehlt ein Zimmer. Baue zuerst eines aus." };
    var idx = gebaeudeIndex(s);
    var kandidaten = [], i;
    for (i = 0; i < BESUCHER.length; i++) {
      var b = BESUCHER[i];
      var w = BESUCHER_WUNSCH[b.id] || [];
      var raeume = [];
      for (var k = 0; k < w.length; k++) if (gastRaum(s, w[k])) raeume.push(w[k]);
      if (!raeume.length) continue;
      var gewicht = 1;
      if (b.qualitaet === "gut") gewicht *= idx >= 4 ? 1.3 : 0.9;
      else gewicht *= idx >= 4 ? 0.75 : 1.15;
      kandidaten.push({ def: b, raeume: raeume, gewicht: gewicht });
    }
    if (!kandidaten.length) return { ok: false, grund: "raum", text: "Kein Gast findet heute einen passenden Raum." };
    var anzahl = Math.min(gastRundenGroesse(s), kandidaten.length);
    var gaeste = [], benutzt = {}, benutzteTags = {};
    while (gaeste.length < anzahl) {
      var summe = 0, liste = [];
      for (i = 0; i < kandidaten.length; i++) {
        var kd = kandidaten[i];
        if (benutzt[kd.def.id]) continue;
        var g = kd.gewicht;
        for (var ti = 0; ti < kd.raeume.length; ti++) if (benutzteTags[kd.raeume[ti]]) g *= 0.55;
        liste.push({ k: kd, g: g });
        summe += g;
      }
      if (!liste.length) break;
      var r = Math.random() * summe, treffer = liste[0].k;
      for (i = 0; i < liste.length; i++) { r -= liste[i].g; if (r <= 0) { treffer = liste[i].k; break; } }
      benutzt[treffer.def.id] = true;
      var tag = treffer.raeume[0];
      if (treffer.raeume.length > 1 && Math.random() < 0.35) tag = treffer.raeume[Math.floor(Math.random() * treffer.raeume.length)];
      benutzteTags[tag] = true;
      var qual = gastQualitaet(s, treffer.def);
      var gTags = [tag];
      if (qual === "vip") {
        var zt = gastZweiterWunsch(s, tag, w);
        if (zt) gTags.push(zt);
      }
      gaeste.push({
        id: treffer.def.id, tag: tag, tags: gTags, raum: gastRaum(s, tag), qualitaet: qual,
        produkt: gastProduktWunsch(s, qual), erledigt: false, char: "", ergebnis: null
      });
    }
    var runde = (s.abend && zahl(s.abend.runde, 0) ? ganz(s.abend.runde) : 0) + 1;
    function gastVipMachen(g) {
      if (!g || g.qualitaet === "vip") return;
      g.qualitaet = "vip";
      if (!g.produkt) g.produkt = gastProduktWunsch(s, "vip");
    }
    function gastDoppelwunsch(g) {
      if (!g || gastTagListe(g).length > 1) return;
      var wunsch = BESUCHER_WUNSCH[g.id] || [];
      var zt = gastZweiterWunsch(s, g.tag, wunsch);
      g.tags = zt ? [g.tag, zt] : [g.tag];
    }
    function gastStargastMachen(g) {
      if (!g) return;
      g.qualitaet = "vip";
      g.stargast = true;
      if (!g.produkt) g.produkt = gastProduktWunsch(s, "vip");
      gastDoppelwunsch(g);
    }
    if (weltFlag(s, "stammkreis") && gaeste.length) {
      var erster = gaeste[0];
      if (erster.qualitaet === "schlecht") erster.qualitaet = "gut";
      else if (erster.qualitaet === "gut") erster.qualitaet = "vip";
      erster.stammkreis = true;
      if (erster.qualitaet === "vip") gastDoppelwunsch(erster);
    }
    var hausIdx = gebaeudeIndex(s);
    function gastDoppelMoeglich(g) {
      if (!g) return false;
      if (gastTagListe(g).length > 1) return true;
      return !!gastZweiterWunsch(s, g.tag, BESUCHER_WUNSCH[g.id] || []);
    }
    /* Luxushotel: der Concierge sorgt jeden Abend für mindestens einen VIP.
       Bevorzugt jemanden, den das Team mit beiden Wünschen bedienen kann. */
    if (hausIdx >= 7 && gaeste.length) {
      var hatVip = false, ci;
      for (ci = 0; ci < gaeste.length; ci++) if (gaeste[ci].qualitaet === "vip") hatVip = true;
      if (!hatVip) {
        var vipZiel = null;
        for (ci = 0; ci < gaeste.length; ci++) if (gaeste[ci].qualitaet === "gut" && gastDoppelMoeglich(gaeste[ci])) { vipZiel = gaeste[ci]; break; }
        if (!vipZiel) for (ci = 0; ci < gaeste.length; ci++) if (gaeste[ci].qualitaet === "gut") { vipZiel = gaeste[ci]; break; }
        if (!vipZiel) for (ci = 0; ci < gaeste.length; ci++) if (gastDoppelMoeglich(gaeste[ci])) { vipZiel = gaeste[ci]; break; }
        if (!vipZiel) vipZiel = gaeste[0];
        gastVipMachen(vipZiel);
        vipZiel.concierge = true;
        gastDoppelwunsch(vipZiel);
      }
    }
    /* Luxusimperium: ein Stargast pro Abend, möglichst einer, den das Team
       mit beiden Wünschen voll bedienen kann. */
    if (hausIdx >= 8 && gaeste.length) {
      var starZiel = null;
      for (var si = 0; si < gaeste.length; si++) if (gastDoppelMoeglich(gaeste[si])) { starZiel = gaeste[si]; break; }
      gastStargastMachen(starZiel || gaeste[0]);
    }
    s.abend = { runde: runde, gaeste: gaeste, start: t, naechste: 0, fertig: false, perfekt: false, serie: 0 };
    return { ok: true, runde: runde, anzahl: gaeste.length };
  }

  function abendBedienen(s, gastIndex, charId, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (!s.abend || !Array.isArray(s.abend.gaeste)) return { ok: false, grund: "abend" };
    var gaste = s.abend.gaeste[ganz(gastIndex)];
    if (!gaste) return { ok: false, grund: "unbekannt" };
    if (gaste.erledigt) return { ok: false, grund: "erledigt" };
    var def = charakterDef(charId), eintrag = s.charaktere && s.charaktere[charId];
    if (!def || !eintrag) return { ok: false, grund: "personal" };
    if (charakterImDreh(s, charId)) return { ok: false, grund: "dreh", text: def.name + " ist gerade im Dreh." };
    var i, schon = 0, vorherFertig = 0;
    for (i = 0; i < s.abend.gaeste.length; i++) {
      if (s.abend.gaeste[i].erledigt) {
        vorherFertig++;
        if (s.abend.gaeste[i].char === charId) schon++;
      }
    }
    /* Workaholic darf zweimal ran, alle anderen nur einmal pro Abend. */
    var maxEinsatz = def.eig === "workaholic" ? 2 : 1;
    if (schon >= maxEinsatz) {
      return { ok: false, grund: "belegt", text: def.name + (maxEinsatz === 1 ? " hat an diesem Abend schon gearbeitet." : " hat an diesem Abend schon zwei Gäste bedient.") };
    }
    var bes = besucherDef(gaste.id);
    var tagName = gastTagNamen(gaste) || gastTagName(gaste.tag);
    var gTags = gastTagListe(gaste), charTags = charakterTags(def), trefferN = 0, ti;
    for (ti = 0; ti < gTags.length; ti++) if (charTags.indexOf(gTags[ti]) >= 0) trefferN++;
    var match = trefferN >= gTags.length;
    var teil = !match && trefferN > 0;
    var q = gaste.qualitaet === "vip" ? "vip" : (gaste.qualitaet === "gut" ? "gut" : "schlecht");
    var qF = q === "vip" ? 1.8 : (q === "gut" ? 1.35 : 0.8);
    if (gaste.stargast) qF *= ABEND_STARGAST_WERT;
    var mF = match ? 1.55 : (teil ? ABEND_TEIL_WERT : 0.6);
    var eig = def.eig;
    var hinweise = [];
    if (match) {
      if (eig === "talent") mF += 0.25;
      if (eig === "star") mF += 0.2;
      if (eig === "azubi") mF -= 0.25;
      if (eig === "drama") mF += 0.1;
    } else if (teil) {
      if (eig === "talent" || eig === "star") mF += 0.08;
      if (eig === "azubi") mF -= 0.1;
    } else if (eig === "drama") {
      mF -= 0.1;
    }
    if (weltFlag(s, "kultur") && !match && !teil) mF += 0.2;
    if (weltFlag(s, "rotlicht")) mF += 0.06;
    if (weltFlag(s, "flatrate")) mF += 0.08;
    /* Kultfilme im Archiv machen die Gäste neugierig. */
    var kultBonus = filmKultBonus(s);
    if (kultBonus > 0) mF *= 1 + kultBonus;
    /* Macken, die bisher nur Zahlen waren, wirken jetzt im Abend. */
    if (eig === "workaholic" && schon > 0) hinweise.push("Doppelschicht");
    if (eig === "ueberstunden" && match && vorherFertig > 0) { mF *= 1.15; hinweise.push("Überstunden +15 %"); }
    if (eig === "kalt") {
      if (q === "vip") { mF *= 1.20; hinweise.push("Eiskalt: VIP +20 %"); }
      else if (q === "schlecht") { mF *= 0.85; hinweise.push("Eiskalt: Laufkunde −15 %"); }
    }
    /* Eingerichtete Hausräume wirken im Gästeabend. */
    if (hausRaumAktiv(s, "sm-zimmer") && gaste.tag === "show") mF += 0.10;
    if (hausRaumAktiv(s, "darkroom") && gaste.tag === "studio") mF += 0.12;
    if (hausRaumAktiv(s, "aerztezimmer") && gaste.tag === "massage") mF += 0.15;
    if (hausRaumAktiv(s, "luxuszimmer") && q === "vip") mF += 0.15;
    if (hausRaumAktiv(s, "mitarbeiterzimmer")) mF += 0.03;
    if (hausRaumAktiv(s, "angestelltenzimmer")) mF += 0.03;
    /* Beziehungen werden erst spürbar, wenn beide im selben Abend arbeiten. */
    var streitMit = "";
    for (i = 0; i < BEZIEHUNGEN.length; i++) {
      var bz = BEZIEHUNGEN[i];
      var partner = bz.a === charId ? bz.b : (bz.b === charId ? bz.a : "");
      if (!partner) continue;
      var partnerDabei = false;
      for (var j = 0; j < s.abend.gaeste.length; j++) {
        if (s.abend.gaeste[j].erledigt && s.abend.gaeste[j].char === partner) { partnerDabei = true; break; }
      }
      if (!partnerDabei) continue;
      var pName = charakterDef(partner) ? charakterDef(partner).name : partner;
      if (bz.ton === "warm") { mF += 0.12; hinweise.push("eingespielt mit " + pName); }
      else { mF -= 0.28; streitMit = pName; hinweise.push("Reiberei mit " + pName); }
    }
    var pech = false;
    if (eig === "pech" && Math.random() < 0.15) { mF *= 0.55; pech = true; }
    /* Produktwunsch aus Laden oder Schwarzmarkt. */
    var produktText = "", produktName = "", produktKat = "", produktFaktor = 1;
    if (gaste.produkt && gaste.produkt.id) {
      if (gaste.produkt.art === "schwarz") {
        var sw = schwarzDef(gaste.produkt.id);
        if (sw) {
          if (schwarzBestand(s, sw.id) > 0) {
            s.schwarz.bestand[sw.id] = schwarzBestand(s, sw.id) - 1;
            produktFaktor = 1.65; produktName = sw.name; produktText = sw.name + " (Schwarzmarkt)";
          } else produktText = sw.name + " nicht vorrätig";
        }
      } else {
        var pd = sortimentDef(gaste.produkt.id);
        if (pd) {
          if (produktBestand(s, pd.id) > 0) {
            s.sortiment[pd.id] = produktBestand(s, pd.id) - 1;
            if (!s.verkauft) s.verkauft = {};
            s.verkauft[pd.id] = ganz(s.verkauft[pd.id]) + 1;
            produktFaktor = 1.4; produktName = pd.name; produktKat = pd.kategorie || "";
            produktText = pd.name + " verkauft";
          } else produktText = pd.name + " nicht vorrätig";
        }
      }
    }
    var w = werte(s);
    var stunde = charakterStunde(s, def);
    var serie = Math.max(0, ganz(s.abend.serie));
    var stimmungF = match ? 1 + Math.min(ABEND_SERIE_MAX, serie) * ABEND_SERIE_BONUS : 1;
    /* Gunst: Wer passend bedient wurde, zahlt beim nächsten Mal mehr. */
    var gunst = abendGunstWert(s, gaste.id);
    var gunstF = match ? 1 + gunst * ABEND_GUNST_BONUS : 1;
    if (eig === "sparfuchs" && match && !produktName) { mF *= 1.10; hinweise.push("Sparfuchs: ohne Produkt +10 %"); }
    var betrag = runde(stunde * w.gesamtFaktor * GAST_WERT * qF * mF * produktFaktor * stimmungF * gunstF);
    if (!(betrag > 0)) betrag = 0;
    s.geld += betrag;
    s.gesamtEinnahmen += betrag;
    var dLaune = match ? 0.5 : (teil ? 0.1 : (weltFlag(s, "kultur") ? 0 : -0.5));
    if (hausRaumAktiv(s, "angestelltenzimmer")) dLaune += 0.25;
    if (streitMit) dLaune -= 1;
    s.laune = begrenze(zahl(s.laune, 72) + dLaune, 0, 100);
    s.kundenzufriedenheit = begrenze(zahl(s.kundenzufriedenheit, 68) + (match ? 1 : (teil ? 0.3 : -0.5)) * (q === "schlecht" ? 1 : 1.5), 0, 100);
    var punkte = 0;
    if (match) punkte += 1;
    if (weltFlag(s, "stiftung") && match) punkte += 1;
    if (eig === "philosoph" && match) { punkte += 1; hinweise.push("Philosoph: +1 Stammpunkt"); }
    if (produktName) punkte += 1;
    var stammErg = punkte ? stammpunkteGeben(s, punkte, produktKat, t) : { neu: [], punkte: zahl(s.stammpunkte, 0) };
    if (match && q === "vip") firmenRufAendern(s, gaste.stargast ? 2 : 1);
    if (!match && !teil && q === "vip") firmenRufAendern(s, -1);
    s.abend.serie = match ? serie + 1 : 0;
    var gunstNeu = match ? abendGunstSetzen(s, gaste.id, gunst + 1) : (teil ? abendGunstSetzen(s, gaste.id, gunst - 1) : abendGunstSetzen(s, gaste.id, 0));
    var teile = [];
    teile.push(gaste.stargast ? "Stargast" : gastQualitaetName(q));
    teile.push(match ? "passt" : (teil ? "passt teilweise" : "passt nicht"));
    if (stimmungF > 1) teile.push("Stimmung ×" + String(runde(stimmungF)).replace(".", ","));
    if (gunstF > 1) teile.push("Gunst +" + Math.round(gunst * 10) + " %");
    if (produktText) teile.push(produktText);
    if (hinweise.length) teile.push(hinweise.join(", "));
    if (pech) teile.push("Ausrutscher");
    var text = def.name + " bedient " + (bes ? bes.name : gaste.id) + " (" + tagName + "): +" + formatGeld(betrag) +
      " · " + teile.join(" · ");
    if (stammErg.neu && stammErg.neu.length) {
      text += " · Stammkunde: " + stammErg.neu[0].name;
      hinweise.push("Stammkunde " + stammErg.neu[0].name);
    }
    gaste.erledigt = true;
    gaste.char = charId;
    gaste.ergebnis = { text: text, betrag: betrag, match: match, teil: teil, qualitaet: q, produkt: produktText,
      stimmung: runde(stimmungF), gunst: gunstNeu, gunstAlt: gunst, hinweis: hinweise.join(" · "), charName: def.name, gastName: bes ? bes.name : gaste.id };
    var offen = 0, perfekt = true;
    for (i = 0; i < s.abend.gaeste.length; i++) {
      var gg = s.abend.gaeste[i];
      if (!gg.erledigt) offen++;
      if (!gg.erledigt || !gg.ergebnis || !gg.ergebnis.match) perfekt = false;
    }
    if (offen === 0) {
      s.abend.fertig = true;
      s.abend.naechste = t + abendPauseFuer(s) * 1000;
      if (perfekt && s.abend.gaeste.length >= 2) {
        s.abend.perfekt = true;
        firmenRufAendern(s, 1);
        gaste.ergebnis.text += " · Perfekter Abend (Ruf +1)";
        gaste.ergebnis.hinweis = (gaste.ergebnis.hinweis ? gaste.ergebnis.hinweis + " · " : "") + "Perfekter Abend";
      }
    }
    erfolgePruefen(s, t);
    return { ok: true, text: gaste.ergebnis.text, betrag: betrag, match: match, teil: teil, qualitaet: q,
      produkt: produktText, hinweis: gaste.ergebnis.hinweis, stammNeu: stammErg.neu || [], perfekt: !!s.abend.perfekt, gunst: gunstNeu };
  }

  function abendVerstreichen(s, gastIndex, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (!s.abend || !Array.isArray(s.abend.gaeste)) return { ok: false, grund: "abend" };
    var gaste = s.abend.gaeste[ganz(gastIndex)];
    if (!gaste || gaste.erledigt) return { ok: false, grund: "erledigt" };
    var bes = besucherDef(gaste.id);
    gaste.erledigt = true;
    gaste.char = "";
    gaste.ergebnis = { text: (bes ? bes.name : gaste.id) + " zieht weiter. Nichts verdient.", betrag: 0,
      match: false, teil: false, qualitaet: gaste.qualitaet, produkt: "", hinweis: "", charName: "", gastName: bes ? bes.name : gaste.id };
    s.abend.serie = 0;
    abendGunstSetzen(s, gaste.id, 0);
    var offen = 0;
    for (var i = 0; i < s.abend.gaeste.length; i++) if (!s.abend.gaeste[i].erledigt) offen++;
    if (offen === 0) { s.abend.fertig = true; s.abend.naechste = t + abendPauseFuer(s) * 1000; }
    return { ok: true, text: gaste.ergebnis.text };
  }

  function abendInfo(s, jetzt) {
    var liste = charakterListe(s), personal = [], i;
    var gaste = s.abend && Array.isArray(s.abend.gaeste) ? s.abend.gaeste : [];
    var benutzt = {};
    for (i = 0; i < gaste.length; i++) if (gaste[i].erledigt && gaste[i].char) benutzt[gaste[i].char] = (benutzt[gaste[i].char] || 0) + 1;
    for (i = 0; i < liste.length; i++) {
      var e = liste[i], def = e.def, grund = "";
      var maxEinsatz = def.eig === "workaholic" ? 2 : 1;
      if (e.imDreh) grund = "im Dreh";
      else if ((benutzt[e.def.id] || 0) >= maxEinsatz) grund = "schon dran";
      personal.push({ id: def.id, name: def.name, rolle: def.rolle, portrait: charakterPortrait(s, def.id),
        tags: charakterTags(def), tagName: charakterTagName(def), tagText: charakterTagText(def),
        eig: def.eig || "", eigName: def.eigName || "", eigAbend: eigAbendText(def), maxEinsatz: maxEinsatz,
        verfuegbar: !grund, grund: grund, imHaus: !!e.imHaus, stunde: e.stunde });
    }
    var outG = [];
    for (i = 0; i < gaste.length; i++) {
      var g = gaste[i], bd = besucherDef(g.id);
      if (!bd) continue;
      var pname = "", part = "";
      if (g.produkt && g.produkt.id) {
        if (g.produkt.art === "schwarz") { var sd = schwarzDef(g.produkt.id); if (sd) { pname = sd.name; part = "schwarz"; } }
        else { var pdd = sortimentDef(g.produkt.id); if (pdd) { pname = pdd.name; part = "shop"; } }
      }
      var da = false;
      if (part === "schwarz" && g.produkt) da = schwarzBestand(s, g.produkt.id) > 0;
      else if (part === "shop" && g.produkt) da = produktBestand(s, g.produkt.id) > 0;
      outG.push({ index: i, id: g.id, name: bd.name, rolle: bd.rolle, text: bd.text, zitat: bd.zitat,
        portrait: bd.portrait, qualitaet: g.qualitaet, qualitaetName: g.stargast ? "Stargast" : gastQualitaetName(g.qualitaet),
        tag: g.tag, tags: gastTagListe(g), tagNamen: gastTagNamen(g), tagName: gastTagName(g.tag),
        raum: g.raum, raumName: gastRaumName(g.raum),
        produktName: pname, produktArt: part, produktDa: da, erledigt: !!g.erledigt,
        ergebnis: g.ergebnis || null, stammkreis: !!g.stammkreis, stargast: !!g.stargast, concierge: !!g.concierge,
        gunst: abendGunstWert(s, g.id) });
    }
    var offen = 0;
    for (i = 0; i < outG.length; i++) if (!outG[i].erledigt) offen++;
    var paare = beziehungen(s).map(function (b) { return { name: b.name, ton: b.ton }; });
    var warte = s.abend ? Math.max(0, Math.ceil((zahl(s.abend.naechste, 0) - zahl(jetzt, Date.now())) / 1000)) : 0;
    return { runde: s.abend ? zahl(s.abend.runde, 0) : 0, groesse: gastRundenGroesse(s), warte: warte,
      gastBereit: gastBereit(s), gaeste: outG, offen: offen, fertig: outG.length > 0 && offen === 0,
      perfekt: !!(s.abend && s.abend.perfekt), personal: personal, paare: paare,
      serie: s.abend ? Math.max(0, ganz(s.abend.serie)) : 0, stimmung: runde(abendStimmung(s)),
      pause: abendPauseFuer(s), programm: hausProgramm(s),
      kultBonus: runde(filmKultBonus(s)), kultFilme: filmKultAnzahl(s), raeume: {
        gastraum: anlageGebaut(s, "gastraum"), hotel: anlageGebaut(s, "hotel"),
        fotostudio: anlageGebaut(s, "fotostudio"), buero: anlageGebaut(s, "buero"),
        zimmer: Math.max(0, ganz(s.zimmer)) } };
  }

  function abendSauber(roh, s) {
    var out = { runde: 0, gaeste: [], start: 0, fertig: false, perfekt: false, serie: 0 };
    if (!roh || typeof roh !== "object") return out;
    out.runde = begrenze(ganz(roh.runde), 0, 1e9);
    out.start = zahl(roh.start, 0);
    out.naechste = zahl(roh.naechste, 0);
    out.serie = begrenze(ganz(roh.serie), 0, 12);
    if (!Array.isArray(roh.gaeste)) return out;
    var namen = {};
    for (var i = 0; i < roh.gaeste.length && out.gaeste.length < GAST_RUNDE_MAX; i++) {
      var g = roh.gaeste[i];
      if (!g || typeof g !== "object") continue;
      var bd = typeof g.id === "string" ? besucherDef(g.id) : null;
      if (!bd || namen[bd.id]) continue;
      if (!GAST_TAGS[g.tag]) continue;
      var raum = typeof g.raum === "string" && g.raum ? g.raum : gastRaum(s, g.tag);
      if (!raum) continue;
      var q = g.qualitaet === "vip" || g.qualitaet === "gut" || g.qualitaet === "schlecht" ? g.qualitaet : (bd.qualitaet === "gut" ? "gut" : "schlecht");
      var tags = [g.tag];
      if (q === "vip" && Array.isArray(g.tags)) {
        for (var gt = 0; gt < g.tags.length && tags.length < 2; gt++) {
          if (GAST_TAGS[g.tags[gt]] && tags.indexOf(g.tags[gt]) < 0) tags.push(g.tags[gt]);
        }
      }
      var prod = null;
      if (g.produkt && typeof g.produkt === "object" && typeof g.produkt.id === "string") {
        var art = g.produkt.art === "schwarz" ? "schwarz" : "shop";
        if ((art === "shop" && sortimentDef(g.produkt.id)) || (art === "schwarz" && schwarzDef(g.produkt.id))) {
          prod = { art: art, id: g.produkt.id };
        }
      }
      var erledigt = g.erledigt === true, erg = null;
      if (erledigt) {
        var re = g.ergebnis && typeof g.ergebnis === "object" ? g.ergebnis : {};
        erg = {
          text: typeof re.text === "string" ? re.text.slice(0, 300) : (bd.name + " erledigt."),
          betrag: Math.max(0, zahl(re.betrag, 0)),
          match: re.match === true,
          teil: re.teil === true,
          stimmung: Math.max(1, zahl(re.stimmung, 1)),
          qualitaet: re.qualitaet === "vip" || re.qualitaet === "gut" || re.qualitaet === "schlecht" ? re.qualitaet : q,
          produkt: typeof re.produkt === "string" ? re.produkt.slice(0, 80) : "",
          hinweis: typeof re.hinweis === "string" ? re.hinweis.slice(0, 160) : "",
          charName: typeof re.charName === "string" ? re.charName.slice(0, 60) : "",
          gastName: typeof re.gastName === "string" ? re.gastName.slice(0, 60) : bd.name
        };
      }
      namen[bd.id] = true;
      out.gaeste.push({ id: bd.id, tag: g.tag, tags: tags, raum: raum, qualitaet: q, produkt: prod, erledigt: erledigt,
        char: erledigt && typeof g.char === "string" && charakterDef(g.char) ? g.char : "",
        ergebnis: erg, stammkreis: g.stammkreis === true, stargast: g.stargast === true && q === "vip", concierge: g.concierge === true });
    }
    var offen = 0;
    for (var k = 0; k < out.gaeste.length; k++) if (!out.gaeste[k].erledigt) offen++;
    out.fertig = out.gaeste.length > 0 && offen === 0;
    out.perfekt = out.fertig && roh.perfekt === true;
    return out;
  }

  /* ------------------------------------------------------ Eigenschaften
     Jede Figur hat genau eine Macke. Sie wirkt auf Verdienst, Gage,
     Filmtalent, Laune oder Kunden – und hat immer auch einen Nachteil. */
  var EIGENSCHAFTEN = {
    omi: { name: "Grand Dame", stunde: 1.30, gage: 1.10, film: 2, laune: 2, kunden: 0.004,
      nachteil: "Lässt sich nichts sagen – und sagt es jedem. Auch dir." },
    opi: { name: "Alter Fuchs", stunde: 1.15, gage: 0.90, film: 1, kunden: 0.002,
      nachteil: "Hält Technik für Zauberei und jede Neuerung für Verrat." },
    ueberstunden: { name: "Überstundenkönigin", stunde: 1.12, film: 0.5, laune: 3,
      nachteil: "Erwartet Dankbarkeit. Ohne Dank wird sie still und gefährlich." },
    workaholic: { name: "Workaholic", stunde: 1.20, film: 1, laune: -1,
      nachteil: "Fällt irgendwann um. Meistens mitten in der Schicht." },
    drama: { name: "Dramaqueen", stunde: 1.05, film: 1.5, kunden: 0.003,
      nachteil: "Macht aus einer fehlenden Kanne Kaffee einen Betriebsrat." },
    star: { name: "Superstar", stunde: 1.08, gage: 1.25, film: 2.5, laune: -2,
      nachteil: "Will eine Garderobe, einen Fahrer und eine Erklärung, warum nicht mehr." },
    talent: { name: "Naturtalent", stunde: 1.10, film: 3, kunden: 0.002,
      nachteil: "Merkt nicht, dass alle es ausnutzen. Auch du." },
    sparfuchs: { name: "Sparfuchs", gage: 0.80, film: 0.5,
      nachteil: "Sparen gilt auch für Gleitgel, Kaffee und Klopapier." },
    pech: { name: "Pechvogel", stunde: 1.08, film: 1,
      nachteil: "Zieht Katastrophen an wie Neonlicht die Motten." },
    technik: { name: "Technikverweigerer", stunde: 0.95, gage: 0.90, film: 0.5,
      nachteil: "Hält WLAN für eine Verschwörung und Rechnungen für Gerüchte." },
    schuerze: { name: "Schürzenjäger", stunde: 1.15, film: 1.5, kunden: 0.004,
      nachteil: "Eifersucht ist bei ihm kein Gefühl, sondern ein Betriebsausflug." },
    kalt: { name: "Eiskalte Geschäftsfrau", stunde: 1.20, gage: 1.05, film: 0.5, kunden: 0.002,
      nachteil: "Nett ist bei ihr ein Verhandlungstrick. Zweimal." },
    azubi: { name: "Ewiger Azubi", stunde: 0.90, gage: 0.70, film: 0.5, levelKosten: 1.5,
      nachteil: "Lernt langsam. Sehr langsam. Und fragt trotzdem." },
    philosoph: { name: "Feierabendphilosoph", gage: 0.95, film: 1.2, laune: 2,
      nachteil: "Redet. Über alles. Auch wenn gerade jemand arbeitet." }
  };

  /* Beziehungen: nur Text und Gelegenheit für Ereignisse, keine Simulation. */
  var BEZIEHUNGEN = [
    { a: "omi", b: "opi", name: "Omi & Opi", ton: "streit",
      text: "Krieg seit 1978. Sie streiten über Rezepte, Preise, Filme und die Frage, wer von beiden die Straße erfunden hat. Das Personal wettet mit." },
    { a: "omi", b: "enzo", name: "Omi & Enzo", ton: "streit",
      text: "Omi hat Enzo dreimal gefeuert. Er arbeitet trotzdem weiter und nennt es „Praxis“." },
    { a: "omi", b: "kevin", name: "Omi & Kevin", ton: "warm",
      text: "Omi hält Kevin für den Enkel, den sie nie wollte. Kevin hält Omi für die Chefin. Beide haben recht." },
    { a: "desiree", b: "rico", name: "Desiree & Rico", ton: "streit",
      text: "Zwei, die beide die Hauptrolle wollen und beide nicht verstehen, warum es nur eine gibt." },
    { a: "bo", b: "paule", name: "Bo & Paule", ton: "streit",
      text: "Bo arbeitet, Paule räumt auf. Beide nennen es Teamwork, keiner nennt es fair." },
    { a: "knuth", b: "werner", name: "Knuth & Werner", ton: "streit",
      text: "Knuth will sparen, Werner will nichts Neues kaufen. Die Rechnung ist meistens leer – aber pünktlich." },
    { a: "nele", b: "rico", name: "Nele & Rico", ton: "streit",
      text: "Rico erklärt Nele, wie man ein Star wird. Nele hört höflich zu und ist einfach besser." },
    { a: "hilde", b: "kalt", name: "Hilde & Frau Kalt", ton: "streit",
      text: "Hilde bleibt länger, Frau Kalt rechnet es ab. Beide nennen es „Einsatz“." },
    { a: "juergen", b: "bo", name: "Jürgen & Bo", ton: "warm",
      text: "Jürgen redet, Bo arbeitet. Es funktioniert, weil Bo nicht zuhört." }
  ];

  function eigenschaftDef(def) {
    if (!def || !def.eig) return null;
    return EIGENSCHAFTEN[def.eig] || null;
  }

  function eigenschaftWert(def, feld, ersatz) {
    var e = eigenschaftDef(def);
    if (!e || typeof e[feld] !== "number") return typeof ersatz === "number" ? ersatz : 0;
    return e[feld];
  }

  /* Was die Macke bringt – als kurze Zeile für die Karte am Markt. */
  function eigenschaftText(def) {
    var e = eigenschaftDef(def);
    if (!e) return "";
    var teile = [];
    if (e.stunde && e.stunde !== 1) teile.push((e.stunde > 1 ? "+" : "−") +
      Math.round(Math.abs(e.stunde - 1) * 100) + " % Verdienst");
    if (e.gage && e.gage !== 1) teile.push("Gage " + (e.gage > 1 ? "+" : "−") +
      Math.round(Math.abs(e.gage - 1) * 100) + " %");
    if (e.film) teile.push("Filmtalent " + (e.film > 0 ? "+" : "−") + Math.abs(e.film));
    if (e.laune) teile.push("Laune " + (e.laune > 0 ? "+" : "−") + Math.abs(e.laune));
    if (e.kunden) teile.push("Kunden +" + (Math.round(e.kunden * 1000) / 10) + " %");
    if (e.levelKosten) teile.push("Level teurer");
    return teile.join(" · ");
  }

  function filmTalentWert(def, lvl, erfahrung, rang) {
    if (!def) return 0;
    var level = Math.max(1, zahl(lvl, 1));
    return Math.round(zahl(def.film, 0) + level * 2 +
      Math.min(12, Math.max(0, zahl(erfahrung, 0)) * 2) + eigenschaftWert(def, "film", 0) +
      karriereDef(rang).film);
  }

  /* Welche Paare gerade zusammenarbeiten – ohne versteckte Werte. */
  function beziehungen(s) {
    var liste = [];
    for (var i = 0; i < BEZIEHUNGEN.length; i++) {
      var b = BEZIEHUNGEN[i];
      if (!charakterHired(s, b.a) || !charakterHired(s, b.b)) continue;
      liste.push(b);
    }
    return liste;
  }

  /* Jede aktive Paarung wirkt: warme Paare stützen das Haus, streitende
     Paare bringen Unruhe und Umsatz. Im Gästeabend zählt zusätzlich, wer
     gemeinsam arbeitet – siehe abendBedienen. */
  function paarBoni(s) {
    var liste = beziehungen(s), o = { anzahl: liste.length, warm: 0, streit: 0, einnahmen: 0 };
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].ton === "warm") { o.warm++; o.einnahmen += 0.01; }
      else { o.streit++; o.einnahmen += 0.015; }
    }
    return o;
  }

  /* ---------------------------------------------------------- Karriere
     Vier Stufen über dem normalen Mitarbeiter. Aufstieg kostet Geld, Zeit
     und Level – und wer führen will, braucht die passende Persönlichkeit.
     Ein Superstar führt nicht, ein Pechvogel auch nicht. */
  var KARRIERE = [
    { nr: 0, name: "Mitarbeiter", level: 0, minuten: 0, preis: 0, verdienst: 1, gage: 1, film: 0 },
    { nr: 1, name: "Erfahrener Mitarbeiter", level: 3, minuten: 8, preis: 0.5, verdienst: 1.06, gage: 1, film: 1 },
    { nr: 2, name: "Spezialist", level: 5, minuten: 25, preis: 1.2, verdienst: 1.14, gage: 1.05, film: 2 },
    { nr: 3, name: "Führungskraft", level: 7, minuten: 50, preis: 3, verdienst: 1.25, gage: 1.15, film: 3 },
    { nr: 4, name: "Legende des Hauses", level: 10, minuten: 90, preis: 6, verdienst: 1.40, gage: 1.30, film: 4 }
  ];
  /* Macken, die keine Führungsebene vertragen. Sie bleiben Spezialisten. */
  var KARRIERE_NICHT_FUEHRUNG = {
    star: true, drama: true, schuerze: true, pech: true, azubi: true, technik: true
  };

  /* Einzigartige Rollen. Der Schlüssel ist die Personen-Kennung. */
  var ROLLEN = {
    omi: { name: "Hausdirektorin", rang: 3, level: 8, stufe: 4, kosten: 12,
      verdienst: 1.20, gage: 1.10, einnahmen: 0.06, laune: -1,
      text: "Führt das Haus mit eiserner Hand. Kennt jeden Trick, jede Ausrede und jede Rechnung – auch die von Bernd.",
      effekt: "+6 % Einnahmen · Laune −1 · Gage ×1,10",
      spruch: "Ich bin jetzt Direktorin. Das ändert nichts. Ich hatte vorher auch recht." },
    opi: { name: "Technischer Leiter", rang: 3, level: 8, stufe: 4, kosten: 10,
      verdienst: 1.15, gage: 1.05, kostenFaktor: 0.92, dauerFaktor: 0.95,
      text: "Zuständig für alles, was Strom hat oder haben sollte. Seine Methoden sind fragwürdig, seine Erklärungen noch fragwürdiger.",
      effekt: "Filmkosten −8 % · Drehzeit −5 %",
      spruch: "Technischer Leiter. Endlich darf ich offiziell improvisieren." },
    hilde: { name: "Schichtleiterin", rang: 3, level: 7, stufe: 3, kosten: 6,
      verdienst: 1.15, gage: 1.10, laune: 3, einnahmen: 0.03,
      text: "Hält den Laden zusammen und arbeitet dafür länger als alle. Verlangt Anerkennung – schriftlich, aber leise.",
      effekt: "Laune +3 · Einnahmen +3 %",
      spruch: "Schichtleiterin. Das heißt, ich darf die Schichten machen, die keiner will." },
    rico: { name: "Aushängeschild ROSA Pictures", rang: 2, level: 7, stufe: 3, kosten: 8,
      verdienst: 1.20, gage: 1.25, film: 4, lizenz: 0.08,
      text: "Das Gesicht von ROSA Pictures. Sein Ego wächst mit jeder Premiere – die Gage hält Schritt.",
      effekt: "Filmtalent +4 · Lizenzen +8 %",
      spruch: "Aushängeschild. Endlich sieht es jeder. Ich sehe es schon lange." }
  };

  function karriereDef(nr) {
    return KARRIERE[begrenze(ganz(nr), 0, KARRIERE.length - 1)];
  }

  function karriereRang(s, id) {
    var c = s && s.charaktere ? s.charaktere[id] : null;
    return c ? begrenze(ganz(c.rang), 0, KARRIERE.length - 1) : 0;
  }

  function karriereFuehrungErlaubt(def) {
    return !(def && KARRIERE_NICHT_FUEHRUNG[def.eig]);
  }

  function rolleAktiv(s, id) {
    var c = s && s.charaktere ? s.charaktere[id] : null, r = ROLLEN[id];
    if (!c || !r || typeof c.rolle !== "string" || c.rolle !== id) return false;
    return karriereRang(s, id) >= zahl(r.rang, 3);
  }

  function berndLeiter(s) {
    return !!(s && ganz(s.berndRang) >= 1);
  }

  function sexshopBesitz(s) {
    return !!(s && (s.sexshopBesitz === true || berndLeiter(s)));
  }

  /* Alles, was eine Rolle an Vorteilen bringt – an einer Stelle gebündelt. */
  function rollenBoni(s) {
    var o = { einnahmen: 0, laune: 0, film: 0, laden: 0, kosten: 1, dauer: 1, lizenz: 1 };
    for (var id in ROLLEN) {
      if (!Object.prototype.hasOwnProperty.call(ROLLEN, id)) continue;
      if (!rolleAktiv(s, id)) continue;
      var r = ROLLEN[id];
      o.einnahmen += zahl(r.einnahmen, 0);
      o.laune += zahl(r.laune, 0);
      o.film += zahl(r.film, 0);
      o.kosten *= zahl(r.kostenFaktor, 1);
      o.dauer *= zahl(r.dauerFaktor, 1);
      o.lizenz *= 1 + zahl(r.lizenz, 0);
    }
    if (berndLeiter(s)) o.laden += 0.10;
    return o;
  }

  function karriereInfo(s, id) {
    var def = charakterDef(id);
    if (!def || !charakterHired(s, id)) return null;
    var rang = karriereRang(s, id);
    var lvl = charakterLevel(s, id);
    var c = s.charaktere[id];
    var minuten = Math.max(0, Math.floor((Date.now() - zahl(c.seit, Date.now())) / 60000));
    var jetzt = KARRIERE[rang];
    var naechste = rang < KARRIERE.length - 1 ? KARRIERE[rang + 1] : null;
    var kosten = naechste ? runde(def.preis * naechste.preis) : 0;
    var erlaubt = naechste ? karriereFuehrungErlaubt(def) || naechste.nr < 3 : false;
    var fehlt = [];
    if (naechste) {
      if (!erlaubt) fehlt.push("keine Führungspersönlichkeit");
      if (lvl < naechste.level) fehlt.push("Level " + naechste.level);
      if (minuten < naechste.minuten) fehlt.push(naechste.minuten + " min Betriebszugehörigkeit");
    }
    return {
      rang: rang, name: jetzt.name, verdienst: jetzt.verdienst, gage: jetzt.gage, film: jetzt.film,
      naechste: naechste ? {
        nr: naechste.nr, name: naechste.name, level: naechste.level, minuten: naechste.minuten,
        kosten: kosten, erlaubt: erlaubt, fehlt: fehlt, frei: !fehlt.length
      } : null
    };
  }

  function karriereBefoerdern(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = charakterDef(id), info = karriereInfo(s, id);
    if (!def || !info) return { ok: false, grund: "kein-personal" };
    if (!info.naechste) return { ok: false, grund: "max" };
    if (!info.naechste.erlaubt) return { ok: false, grund: "fuehrung", name: def.name };
    if (!info.naechste.frei) return { ok: false, grund: "bedingung", fehlt: info.naechste.fehlt, name: def.name };
    var preis = info.naechste.kosten;
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.charaktere[id].rang = info.naechste.nr;
    if (info.naechste.nr === 4) firmenRufAendern(s, 1);
    chronik(s, "Beförderung: " + def.name + " ist jetzt " + info.naechste.name +
      " (−" + preis + " €)", t, "personal");
    return {
      ok: true, name: def.name, rang: info.naechste.nr, rangName: info.naechste.name,
      preis: preis, stunde: charakterStunde(s, def), gage: charakterGage(s, def)
    };
  }

  function rolleInfo(s, id) {
    var def = charakterDef(id), r = ROLLEN[id];
    if (!def || !r || !charakterHired(s, id)) return null;
    if (rolleAktiv(s, id)) return { aktiv: true, name: r.name, text: r.text, effekt: r.effekt, spruch: r.spruch };
    var lvl = charakterLevel(s, id), rang = karriereRang(s, id);
    var kosten = runde(def.preis * zahl(r.kosten, 1));
    var fehlt = [];
    if (rang < r.rang) fehlt.push("Rang " + KARRIERE[r.rang].name);
    if (lvl < r.level) fehlt.push("Level " + r.level);
    if (id === "rico") {
      if (!anlageGebaut(s, "fotostudio")) fehlt.push("Fotostudio eingerichtet");
    } else if (id === "hilde") {
      if (!anlageGebaut(s, "buero")) fehlt.push("Büro eingerichtet");
    } else if (gebaeudeIndex(s) < Math.max(0, (ganz(r.stufe) || 1) - 2)) {
      fehlt.push("Gebäude: " + GEBAEUDE[Math.min(GEBAEUDE.length - 1, Math.max(0, (ganz(r.stufe) || 1) - 2))].name);
    }
    return {
      aktiv: false, name: r.name, text: r.text, effekt: r.effekt, spruch: r.spruch, kosten: kosten,
      fehlt: fehlt, frei: !fehlt.length
    };
  }

  function rolleUebernehmen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = charakterDef(id), r = ROLLEN[id], info = rolleInfo(s, id);
    if (!def || !r || !info) return { ok: false, grund: "unbekannt" };
    if (info.aktiv) return { ok: false, grund: "aktiv", name: r.name };
    if (!info.frei) return { ok: false, grund: "bedingung", fehlt: info.fehlt, name: def.name };
    if (s.geld + 1e-9 < info.kosten) return { ok: false, grund: "geld", preis: info.kosten };
    s.geld -= info.kosten;
    s.gesamtAusgaben += info.kosten;
    s.charaktere[id].rolle = id;
    firmenRufAendern(s, 2);
    chronik(s, "Neue Rolle: " + def.name + " ist jetzt " + r.name + " (−" +
      info.kosten + " €). " + r.spruch, t, "chef");
    return { ok: true, name: def.name, rolle: r.name, kosten: info.kosten, spruch: r.spruch };
  }

  function berndInfo(s) {
    if (!s) return null;
    if (berndLeiter(s)) {
      return { aktiv: true, name: "Leiter des Sexshops",
        text: "+10 % Umsatz im Sexshop · eigene Sprüche bleiben." };
    }
    var kosten = 15000;
    var fehlt = [];
    if (!anlageGebaut(s, "buero")) fehlt.push("Büro eingerichtet");
    if (firmenRuf(s) < 30) fehlt.push("Ruf 30");
    return { aktiv: false, name: "Leiter des Sexshops", kosten: kosten, fehlt: fehlt, frei: !fehlt.length };
  }

  function berndBefoerdern(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var info = berndInfo(s);
    if (!info) return { ok: false, grund: "unbekannt" };
    if (info.aktiv) return { ok: false, grund: "aktiv" };
    if (!info.frei) return { ok: false, grund: "bedingung", fehlt: info.fehlt };
    if (s.geld + 1e-9 < info.kosten) return { ok: false, grund: "geld", preis: info.kosten };
    s.geld -= info.kosten;
    s.gesamtAusgaben += info.kosten;
    s.berndRang = 1;
    s.sexshopBesitz = true;
    if (!s.anlagen) s.anlagen = {};
    s.anlagen.buero = true;
    firmenRufAendern(s, 1);
    chronik(s, "Der Sexshop gehört jetzt dir, Bernd führt die Kasse (−" + info.kosten +
      " €). Er hat eine Strategie. Er versteht sie nicht.", t, "chef");
    erfolgePruefen(s, t);
    return { ok: true, name: "Bernd", rolle: info.name, kosten: info.kosten };
  }

  /* ------------------------------------------------- Unternehmensstatus
     Kein XP-Konto und kein Aufstiegsknopf: Der Status ergibt sich aus dem,
     was tatsächlich aufgebaut ist – Zimmer, Büro, Filme, Ruf und Gebäude.
     Die Fähigkeiten und ihre Effekte bleiben unverändert. */
  var CHEF = [
    { nr: 0, name: "Straßenneuling", bed: {},
      faehig: "Noch nichts", effekt: "Eine Ecke, eine Decke, ein Plan",
      spruch: "Noch kein Name, nur eine Ecke. Aber es ist deine Ecke." },
    { nr: 1, name: "Geschäftemacher", bed: { zimmerBelegt: 1, klicks: 10 },
      aktion: 0.10,
      faehig: "Handgeld", effekt: "+10 % auf „Hand anlegen“ und „Extra“",
      spruch: "Geschäftemacher. Klingt nach Anzug, ist dieselbe Ecke – nur teurer." },
    { nr: 2, name: "Etablierter Betreiber", bed: { buero: true, zimmer: 4, ruf: 55, einnahmen: 1000 },
      aktion: 0.05, einkauf: 0.05, filmKosten: 0.03,
      faehig: "Einkaufskonditionen", effekt: "+5 % Aktionen · Ware −5 % · Filmkosten −3 %",
      spruch: "Etabliert. Die Nachbarn grüßen jetzt, statt die Polizei zu rufen. Meistens." },
    { nr: 3, name: "Rotlicht-Unternehmer", bed: { filmstudio: true, filme: 1, ruf: 65, zimmer: 8 },
      aktion: 0.10, laune: 1,
      faehig: "Mitarbeitermotivation", effekt: "+10 % Aktionen · +1 Laune je eigener Aktion",
      spruch: "Unternehmer. Du zahlst jetzt Steuern auf Dinge, die du früher nicht benannt hast." },
    { nr: 4, name: "Branchenlegende", bed: { gebaeude: 5, filme: 3, ruf: 75, zimmer: 12 },
      laden: 0.08, qualitaet: 2,
      faehig: "Ladenchef", effekt: "Sexshop +8 % · Filmqualität +2",
      spruch: "Branchenlegende. Die Konkurrenz nennt dich Vorbild, die Steuerfahndung ein Projekt." },
    { nr: 5, name: "König der Nacht", bed: { gebaeude: 8, filme: 6, ruf: 85, zimmer: 20, hotel: true },
      aktion: 0.20, einnahmen: 0.05, entscheidung: 0.10,
      faehig: "König der Nacht", effekt: "+20 % Aktionen · +5 % Einnahmen · Chefsachen −10 % Kosten",
      spruch: "König der Nacht. Die Stadt schläft, du kassierst. Bernd nennt dich jetzt „Chef“ – mit Verbeugung." }
  ];

  function filmArchivAnzahl(s) {
    return s && s.film && s.film.archiv && s.film.archiv.length ? s.film.archiv.length : 0;
  }

  function erfolgAnzahl(s) {
    var n = 0;
    if (s && s.erfolge) for (var id in s.erfolge) if (s.erfolge[id]) n++;
    return n;
  }

  function rolleAnzahl(s) {
    var n = 0;
    for (var id in ROLLEN) if (Object.prototype.hasOwnProperty.call(ROLLEN, id) && rolleAktiv(s, id)) n++;
    return n;
  }

  function legendenAnzahl(s) {
    var n = 0;
    if (!s || !s.charaktere) return 0;
    for (var id in s.charaktere) if (karriereRang(s, id) >= 4) n++;
    return n;
  }

  function chefRang(s) {
    return begrenze(ganz(s && s.chefRang), 0, CHEF.length - 1);
  }

  /* Alle Fähigkeiten bis zum erreichten Rang – einmal an einer Stelle. */
  function chefBoni(s) {
    var o = { aktion: 0, laune: 0, einkauf: 0, filmKosten: 0, qualitaet: 0,
      laden: 0, einnahmen: 0, entscheidung: 0 };
    var rang = chefRang(s);
    for (var i = 0; i <= rang && i < CHEF.length; i++) {
      var d = CHEF[i];
      for (var k in o) {
        if (!Object.prototype.hasOwnProperty.call(o, k)) continue;
        if (typeof d[k] === "number") o[k] += d[k];
      }
    }
    return o;
  }

  function chefBedingungen(s, bed) {
    bed = bed || {};
    var liste = [];
    if (bed.zimmerBelegt) liste.push({ text: bed.zimmerBelegt + (bed.zimmerBelegt === 1 ? " Zimmer belegt" : " Zimmer belegt"),
      ok: personalImHaus(s) >= bed.zimmerBelegt });
    if (bed.klicks) liste.push({ text: bed.klicks + " eigene Aktionen", ok: ganz(s.klicks) >= bed.klicks });
    if (bed.buero) liste.push({ text: "Büro eingerichtet", ok: anlageGebaut(s, "buero") });
    if (bed.filmstudio) liste.push({ text: "Filmstudio eingerichtet", ok: anlageGebaut(s, "filmstudio") });
    if (bed.hotel) liste.push({ text: "Hotelbereich eingerichtet", ok: anlageGebaut(s, "hotel") });
    if (bed.gebaeude) {
      var g = GEBAEUDE[Math.min(GEBAEUDE.length - 1, bed.gebaeude)];
      liste.push({ text: g.name, ok: gebaeudeIndex(s) >= bed.gebaeude });
    }
    if (bed.zimmer) liste.push({ text: bed.zimmer + " Zimmer", ok: ganz(s.zimmer) >= bed.zimmer });
    if (bed.ruf) liste.push({ text: "Ruf " + bed.ruf, ok: firmenRuf(s) >= bed.ruf });
    if (bed.einnahmen) liste.push({ text: formatGeld(bed.einnahmen) + " Einnahmen", ok: zahl(s.gesamtEinnahmen, 0) >= bed.einnahmen });
    if (bed.filme) liste.push({ text: bed.filme + (bed.filme === 1 ? " Film" : " Filme"), ok: filmArchivAnzahl(s) >= bed.filme });
    return liste;
  }

  function chefInfo(s) {
    var rang = chefRang(s), def = CHEF[rang];
    var naechste = CHEF[rang + 1] || null;
    var bedingungen = naechste ? chefBedingungen(s, naechste.bed) : [];
    var fehlt = [];
    for (var i = 0; i < bedingungen.length; i++) if (!bedingungen[i].ok) fehlt.push(bedingungen[i].text);
    var erfuellt = bedingungen.length - fehlt.length;
    return {
      rang: rang, name: def.name, faehig: def.faehig, effekt: def.effekt,
      spruch: def.spruch, boni: chefBoni(s),
      naechste: naechste ? {
        name: naechste.name, faehig: naechste.faehig, effekt: naechste.effekt,
        bedingungen: bedingungen, fehlt: fehlt, frei: !fehlt.length,
        anteil: bedingungen.length ? erfuellt / bedingungen.length : 1
      } : null
    };
  }

  /* Prüft nach jeder echten Veränderung, ob der Betrieb einen neuen Status
     erreicht hat. Das geschieht automatisch, ohne Knopf und ohne XP. */
  function chefFortschrittPruefen(s, jetzt) {
    if (!s) return [];
    var t = zahl(jetzt, Date.now()), neu = [], schutz = 0;
    while (schutz++ < CHEF.length) {
      var rang = chefRang(s), naechste = CHEF[rang + 1];
      if (!naechste) break;
      var bedingungen = chefBedingungen(s, naechste.bed), frei = true;
      for (var i = 0; i < bedingungen.length; i++) if (!bedingungen[i].ok) { frei = false; break; }
      if (!frei) break;
      s.chefRang = rang + 1;
      chronik(s, "Unternehmensstatus: " + naechste.name + " – " + naechste.faehig + ": " +
        naechste.effekt + ". " + naechste.spruch, t, "chef");
      neu.push(naechste);
    }
    return neu;
  }

  /* -------------------------------------------------------- Schwarzmarkt
     Ein Fach unter der Theke, später ein Lager hinter der Wand. Hohe Spannen,
     echtes Risiko: Kontrollen, Lieferausfälle, Omi. Alles fiktiv. */
  var SCHWARZ_STUFEN = [
    { nr: 0, name: "Kein Fach", plaetze: 0, lager: 0, kosten: 0,
      text: "Unter der Theke liegt Staub, ein alter Katalog und ein Kaugummi von 2019." },
    { nr: 1, name: "Geheimes Fach unter der Theke", plaetze: 3, lager: 4, kosten: 12000,
      text: "Drei Sorten, vier Einheiten, ein Vorhang, der nichts verdeckt, aber alle beruhigt." },
    { nr: 2, name: "Verstecktes Lager hinter der Wand", plaetze: 6, lager: 8, kosten: 150000,
      text: "Eine Wand, die aufgeht, wenn man weiß wo. Bernd weiß es nicht und klopft trotzdem." },
    { nr: 3, name: "Ausgebauter Keller unter dem Sexshop", plaetze: 9, lager: 12, kosten: 900000,
      text: "Keller, Regale, ein Stuhl. Der Stuhl ist für Omi, falls sie doch vorbeikommt." }
  ];

  var SCHWARZ = [
    { id: "wunder-plus", name: "„Wunderstange Plus“ (fiktiv)", kategorie: "Potenzmittel",
      einkauf: 18, verkauf: 55, nachfrage: 3, risiko: 0.10, nachschub: 90,
      text: "Die Packung verspricht alles. Der Beipackzettel ist ein leeres Blatt mit einem Zwinkern.",
      kommentar: "Der Kunde war zufrieden. Ob es gewirkt hat, weiß nur sein Spiegel." },
    { id: "viagra-leer", name: "Viagra-Schachtel, leer, original", kategorie: "Sammlerstück",
      einkauf: 3, verkauf: 12, nachfrage: 1, risiko: 0.02, nachschub: 120,
      text: "Nur die Schachtel, kein Inhalt. Viagra selbst gibt es in der Apotheke auf Rezept – hier gibt es Pappe mit Geschichte.",
      kommentar: "Ein Sammler hat sie gekauft. Er sammelt Ehrlichkeit, sagt er. Er hat lange gesucht." },
    { id: "wach-dritte", name: "Wachmacher „Dritte Schicht“ (fiktiv)", kategorie: "Wachmacher",
      einkauf: 9, verkauf: 32, nachfrage: 3, risiko: 0.12, nachschub: 75,
      text: "Für Leute, die nachts arbeiten und morgens reden müssen. Enthält angeblich „Energie“.",
      kommentar: "Zwei Kunden haben es genommen und die ganze Nacht Regale umgestellt. Ohne Plan." },
    { id: "fuchs-kopf", name: "Konzentrat „Fuchs im Kopf“ (fiktiv)", kategorie: "Konzentration",
      einkauf: 14, verkauf: 44, nachfrage: 2, risiko: 0.08, nachschub: 100,
      text: "Verspricht Fokus wie ein Fuchs. Der Fuchs ist auf dem Etikett, nicht in der Kapsel.",
      kommentar: "Ein Kunde konnte sich danach an alles erinnern – außer an den Kauf." },
    { id: "blitz-zeugen", name: "Energieampulle „Blitz ohne Zeugen“ (fiktiv)", kategorie: "Wachmacher",
      einkauf: 11, verkauf: 38, nachfrage: 2, risiko: 0.10, nachschub: 85,
      text: "Ein Schluck und die Nacht ist noch nicht vorbei. Steht drauf. Steht nicht mehr drauf, wenn man es trinkt.",
      kommentar: "Der Kunde lief dreimal um den Block. Er wohnt im dritten Stock." },
    { id: "wer-war-ich", name: "Gedächtnispille „Wer war ich?“ (fiktiv)", kategorie: "Konzentration",
      einkauf: 16, verkauf: 49, nachfrage: 2, risiko: 0.09, nachschub: 110,
      text: "Hilft angeblich beim Erinnern. Der Name der Pille ist ehrlicher als die Werbung.",
      kommentar: "Er hat sie zweimal gekauft. Beim zweiten Mal wusste er nicht mehr, dass er sie schon hat." },
    { id: "sieben-jahre", name: "Wundertee „Sieben Jahre jünger“ (fiktiv)", kategorie: "Wunderpillen",
      einkauf: 6, verkauf: 26, nachfrage: 3, risiko: 0.06, nachschub: 70,
      text: "Riecht nach Kamille und Versprechen. Schmeckt nach Kamille. Verspricht sieben Jahre.",
      kommentar: "Eine Kundin trinkt ihn täglich. Sie sieht nicht jünger aus, aber sie geht aufrechter." },
    { id: "geheimkoffer", name: "Geheimkoffer „Nicht fragen“ (Inhalt unbekannt, fiktiv)", kategorie: "Geheimware",
      einkauf: 40, verkauf: 140, nachfrage: 1, risiko: 0.25, nachschub: 180, ab: 2,
      text: "Ein Koffer, ein Schloss, ein Zettel: „Nicht fragen.“ Der Zettel ist das Beste daran.",
      kommentar: "Der Kunde hat gefragt. Er hat eine Antwort bekommen, die er nicht verstanden hat. Er war zufrieden." },
    { id: "letzte-chance", name: "Liebesöl „Letzte Chance“ (fiktiv)", kategorie: "Potenzmittel",
      einkauf: 12, verkauf: 40, nachfrage: 2, risiko: 0.07, nachschub: 95,
      text: "Diskret, angeblich wirkungsvoll, angeblich diskret. Die Flasche ist durchsichtig.",
      kommentar: "Es hat funktioniert, sagt er. Sie sagt, es habe gereicht, dass er zugehört hat." },
    { id: "alles-gut", name: "Wunschpille „Alles wird gut“ (fiktiv)", kategorie: "Wunderpillen",
      einkauf: 20, verkauf: 70, nachfrage: 2, risiko: 0.15, nachschub: 150, ab: 2,
      text: "Verspricht nichts Genaues und hält das erstaunlich gut. Die Erfolgsquote ist ein Gefühl.",
      kommentar: "Ein Kunde sagte, es habe gewirkt. Er hat in derselben Woche geheiratet und gekündigt." }
  ];

  function schwarzDef(id) {
    for (var i = 0; i < SCHWARZ.length; i++) if (SCHWARZ[i].id === id) return SCHWARZ[i];
    return null;
  }

  function schwarzStufe(s) {
    return begrenze(ganz(s && s.schwarzStufe), 0, SCHWARZ_STUFEN.length - 1);
  }

  function schwarzStufeDef(nr) {
    return SCHWARZ_STUFEN[begrenze(ganz(nr), 0, SCHWARZ_STUFEN.length - 1)];
  }

  function schwarzOffen(s) {
    return schwarzStufe(s) >= 1;
  }

  function schwarzLagerMax(s) {
    return schwarzStufeDef(schwarzStufe(s)).lager;
  }

  function schwarzFachPlaetze(s) {
    return schwarzStufeDef(schwarzStufe(s)).plaetze;
  }

  function schwarzBestand(s, id) {
    if (!s || !s.schwarz || !s.schwarz.bestand) return 0;
    return Math.max(0, ganz(s.schwarz.bestand[id]));
  }

  function schwarzBelegt(s) {
    var n = 0;
    for (var i = 0; i < SCHWARZ.length; i++) if (schwarzBestand(s, SCHWARZ[i].id) > 0) n++;
    return n;
  }

  function schwarzAktiv(s) {
    var n = 0;
    for (var i = 0; i < SCHWARZ.length; i++) n += schwarzBestand(s, SCHWARZ[i].id);
    return n;
  }

  function schwarzWert(s) {
    var summe = 0;
    for (var i = 0; i < SCHWARZ.length; i++) {
      summe += schwarzBestand(s, SCHWARZ[i].id) * zahl(SCHWARZ[i].einkauf, 0);
    }
    return summe;
  }

  function schwarzAlarm(s) {
    return begrenze(ganz(s && s.schwarzAlarm), 0, 2);
  }

  /* Bernd verkauft, Hilde deckt, Rico zieht Kundschaft an – Omi duldet
     gegen Beteiligung oder verbietet. Alles über die Rollen aus Stufe 7. */
  function schwarzFaktor(s) {
    var f = 1;
    if (berndLeiter(s)) f *= 1.15;
    if (rolleAktiv(s, "hilde")) f *= 1.06;
    if (rolleAktiv(s, "rico")) f *= 1.05;
    if (rolleAktiv(s, "omi")) f *= (s && s.schwarzOmi === "verbieten") ? 0.85 : 1.10;
    if (schwarzAlarm(s) >= 2) f *= 0.92;
    f *= 1 + schrecken(s) * 0.002;
    return f;
  }

  function schwarzRisiko(s) {
    if (!schwarzAktiv(s)) return 0;
    var summe = 0, stueck = 0;
    for (var i = 0; i < SCHWARZ.length; i++) {
      var p = SCHWARZ[i], b = schwarzBestand(s, p.id);
      if (b < 1) continue;
      summe += zahl(p.risiko, 0.1) * b;
      stueck += b;
    }
    var r = stueck > 0 ? summe / stueck : 0.1;
    r += Math.min(0.08, schwarzWert(s) / 400000);
    if (schwarzAlarm(s) >= 1) r *= 0.82;
    if (schwarzAlarm(s) >= 2) r *= 0.72;
    if (rolleAktiv(s, "opi")) r *= 0.80;
    if (rolleAktiv(s, "hilde")) r *= 0.85;
    /* Opis Sicherheitslösung und ähnliche Vorteile senken das Risiko, solange
       der Buff läuft. Der Schutz wird bei 60 % gedeckelt. */
    var szeneSchutz = szeneBoni(s).schutz;
    if (szeneSchutz > 0) r *= Math.max(0, 1 - szeneSchutz);
    if (rolleAktiv(s, "omi")) r *= (s && s.schwarzOmi === "verbieten") ? 0.70 : 1.15;
    if (rolleAktiv(s, "rico")) r *= 1.10;
    r *= 1 - schrecken(s) * 0.0015;
    return begrenze(r, 0, 0.75);
  }

  function schwarzStundenBasis(s) {
    if (!schwarzOffen(s)) return 0;
    var summe = 0;
    for (var i = 0; i < SCHWARZ.length; i++) {
      var p = SCHWARZ[i], bestand = schwarzBestand(s, p.id);
      if (bestand < 1) continue;
      var marge = Math.max(0, zahl(p.verkauf, 0) - zahl(p.einkauf, 0));
      summe += marge * Math.max(1, zahl(p.nachfrage, 1)) * Math.min(3, bestand) / 3;
    }
    return runde(summe * 0.45 * schwarzFaktor(s) * (1 + chefBoni(s).laden * 0.5));
  }

  function schwarzEinkaufPreis(s, id) {
    var def = schwarzDef(id);
    if (!def) return 0;
    return runde(zahl(def.einkauf, 0) * (1 - chefBoni(s).einkauf * 0.5) *
      (1 - Math.min(0.10, szeneKontakte(s) * 0.02)));
  }

  function schwarzLieferRest(s, id, jetzt) {
    var bis = zahl(s && s.schwarz && s.schwarz.lieferungen && s.schwarz.lieferungen[id], 0);
    return Math.max(0, Math.ceil((bis - zahl(jetzt, Date.now())) / 1000));
  }

  function schwarzInfo(s) {
    var stufe = schwarzStufe(s), def = schwarzStufeDef(stufe);
    var fehlt = [];
    if (!schwarzOffen(s)) {
      if (!sexshopBesitz(s)) fehlt.push("Sexshop übernommen");
      if (!anlageGebaut(s, "buero")) fehlt.push("Büro eingerichtet");
      if (firmenRuf(s) < 45) fehlt.push("Ruf 45");
      if (sortimentAktiv(s) < 1) fehlt.push("mindestens ein Produkt im Laden");
    }
    var naechste = SCHWARZ_STUFEN[stufe + 1] || null;
    return {
      offen: schwarzOffen(s), stufe: stufe, name: def.name, text: def.text,
      plaetze: def.plaetze, belegt: schwarzBelegt(s), lager: def.lager,
      einrichtung: stufe === 0 ? SCHWARZ_STUFEN[1].kosten : 0,
      fehlt: fehlt, frei: !fehlt.length,
      naechste: naechste ? { nr: naechste.nr, name: naechste.name, plaetze: naechste.plaetze,
        lager: naechste.lager, kosten: naechste.kosten } : null,
      umsatz: runde(schwarzStundenBasis(s) * werte(s).gesamtFaktor),
      risiko: schwarzRisiko(s),
      alarm: schwarzAlarm(s),
      alarmKosten: schwarzAlarm(s) >= 2 ? 0
        : runde(8000 * (schwarzAlarm(s) + 1) * (rolleAktiv(s, "opi") ? 0.6 : 1)),
      alarmGratis: schwarzAlarm(s) === 0 && rolleAktiv(s, "opi"),
      einnahmen: runde(zahl(s.schwarzEinnahmen, 0)),
      omi: s.schwarzOmi === "dulden" ? "Omi duldet es – gegen Beteiligung."
        : (s.schwarzOmi === "verbieten" ? "Omi hat es verboten. Es läuft trotzdem, leiser."
        : "Omi weiß noch nichts.")
    };
  }

  function schwarzFreischalten(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var info = schwarzInfo(s);
    if (info.offen) return { ok: false, grund: "offen" };
    if (!info.frei) return { ok: false, grund: "bedingung", fehlt: info.fehlt };
    var preis = info.einrichtung;
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.schwarzStufe = 1;
    if (!s.schwarz) s.schwarz = { bestand: {}, lieferungen: {}, rest: 0 };
    chronik(s, "Schwarzmarkt: Geheimes Fach unter der Theke eingerichtet (−" + preis +
      " €). Es ist klein, es ist schief, und niemand hat es gesehen.", t, "schwarz");
    return { ok: true, preis: preis, name: SCHWARZ_STUFEN[1].name };
  }

  function schwarzAusbauen(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var info = schwarzInfo(s);
    if (!info.offen) return { ok: false, grund: "zu" };
    if (!info.naechste) return { ok: false, grund: "max" };
    if (s.geld + 1e-9 < info.naechste.kosten) return { ok: false, grund: "geld", preis: info.naechste.kosten };
    s.geld -= info.naechste.kosten;
    s.gesamtAusgaben += info.naechste.kosten;
    s.schwarzStufe = info.stufe + 1;
    chronik(s, "Schwarzmarkt ausgebaut: " + info.naechste.name + " (−" +
      info.naechste.kosten + " €). Bernd hat beim Bohren geholfen und zwei Wände getroffen.", t, "schwarz");
    return { ok: true, preis: info.naechste.kosten, name: info.naechste.name,
      plaetze: info.naechste.plaetze, lager: info.naechste.lager };
  }

  function schwarzAlarmKaufen(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (!schwarzOffen(s)) return { ok: false, grund: "zu" };
    var stufe = schwarzAlarm(s);
    if (stufe >= 2) return { ok: false, grund: "max" };
    /* Opi baut die erste Anlage selbst – als technischer Leiter kostenlos. */
    var gratis = stufe === 0 && rolleAktiv(s, "opi");
    var preis = gratis ? 0 : runde(8000 * (stufe + 1) * (rolleAktiv(s, "opi") ? 0.6 : 1));
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    if (preis) s.gesamtAusgaben += preis;
    s.schwarzAlarm = stufe + 1;
    chronik(s, "Sicherheitstechnik ausgebaut auf " + s.schwarzAlarm +
      (gratis ? " – Opi hat sie gebaut und sich dabei zweimal selbst ausgesperrt." :
        " (−" + preis + " €). Sie piept bei jedem, nur nicht bei Opi."), t, "schwarz");
    return { ok: true, stufe: s.schwarzAlarm, preis: preis, gratis: gratis };
  }

  /* --------------------------------------------------------------- Szene
     Firmenruf gibt es schon (s.ruf). Einfluss und Schrecken sind neu und
     wirken auf ihn ein: Kontakte öffnen Türen, Schrecken öffnet Kassen –
     und kostet Kunden. Jede Aktion kann auch schiefgehen. */
  var SZENE_AKTIONEN = [
    { id: "strassenkontakt", gruppe: "Kontakte", name: "Namen auf der Straße sammeln", kosten: 500,
      ab: {}, dauer: 90,
      text: "Ein Bier hier, ein Handschlag dort, ein Name, den man sich merkt. Je bekannter du bist, desto weniger bringt das.",
      ausgaenge: [
        { p: 0.6, text: "Zwei Namen, ein Termin, ein Gefallen offen. So fängt Einfluss an.", einfluss: 4 },
        { p: 0.25, text: "Ein Türsteher merkt sich dein Gesicht. Das ist mehr, als die meisten haben.", einfluss: 3, ruf: 1 },
        { p: 0.15, text: "Es wurde lauter als geplant. Die Polizei hat nur die Straße geräumt, nicht dein Konto.", einfluss: 2, schrecken: 1 }
      ] },
    { id: "biker", gruppe: "Biker-Gang", name: "Biker-Gang unterstützen", kosten: 25000,
      ab: { gebaeude: 2, einfluss: 15 }, dauer: 600,
      text: "Sprit, Werkstatt, ein Wort beim Vorstand. Die Gang nennt es „Patenschaft“, die Stadt nennt es anders.",
      ausgaenge: [
        { p: 0.5, text: "Die Gang steht jetzt vor deiner Tür. Sie sagt „Schutz“, meint „Präsenz“ und bleibt.", einfluss: 8, schrecken: 10, ruf: 2 },
        { p: 0.3, text: "Sie kommen, sie trinken, sie gehen. Ein Foto gibt es trotzdem.", einfluss: 4, schrecken: 5, ruf: -1 },
        { p: 0.2, text: "Die Polizei hat das Foto. Die Gang hat einen Anwalt. Du hast eine Akte.", ruf: -7, schrecken: 6, geld: -6000 }
      ] },
    { id: "biker-auftritt", gruppe: "Biker-Gang", name: "Auftritt bei einer Eröffnung", kosten: 8000,
      ab: { biker: 1 }, dauer: 300,
      text: "Ein Dutzend Maschinen vor der Tür, drei Fässer Bier, ein Nachbar mit Telefon.",
      ausgaenge: [
        { p: 0.6, text: "Die Eröffnung war laut, voll und erfolgreich. Der Nachbar hat nur ein Foto gemacht.", einfluss: 4, schrecken: 4, ruf: 1, buff: { name: "Auftritt", minuten: 12, kunden: 0.02 } },
        { p: 0.4, text: "Es kam zu einem Wortgefecht. Mit einem Blumenkübel. Die Polizei kam wegen des Kübels.", ruf: -3, schrecken: 3, geld: -2000 }
      ] },
    { id: "presse-bloß", gruppe: "Presse", name: "Kritiker öffentlich bloßstellen", kosten: 12000,
      ab: { einfluss: 20 }, dauer: 480,
      text: "Ein Inserat, ein Zitat aus dem Zusammenhang, ein Foto mit ungünstigem Winkel. Klassische Pressearbeit.",
      ausgaenge: [
        { p: 0.4, text: "Der Kritiker zieht seinen Artikel zurück. Er nennt es „redaktionelle Neuordnung“.", ruf: 4, einfluss: 5, kritiker: 1 },
        { p: 0.35, text: "Der Skandal wird größer. Drei Zeitungen drucken die Bloßstellung – und deinen Namen daneben.", ruf: -7, schrecken: 5 },
        { p: 0.25, text: "Die Presse berichtet erst jetzt richtig. Über dich. Ausführlich. Mit Hintergrund.", ruf: -3, einfluss: 2, schrecken: 2 }
      ] },
    { id: "gegenkampagne", gruppe: "Presse", name: "Satirische Gegenkampagne", kosten: 15000,
      ab: { einfluss: 10, ruf: 40 }, dauer: 600,
      text: "Plakate, die den Kritiker zitieren, aber falsch. Er kann klagen oder lachen. Beides hilft dir.",
      ausgaenge: [
        { p: 0.55, text: "Die Kampagne läuft. Die Leute lachen, der Kritiker nicht. Genau so war es geplant.", ruf: 5, einfluss: 3 },
        { p: 0.25, text: "Der Witz war zu gut. Jetzt lachen alle über dich, aber mit Sympathie.", ruf: 1, kunden: 2 },
        { p: 0.2, text: "Der Kritiker verklagt dich. Die Anwaltskosten zahlt die Kasse, die Pointe die Presse.", ruf: -4, geld: -5000 }
      ] },
    { id: "gegendarstellung", gruppe: "Presse", name: "Gegendarstellung veröffentlichen", kosten: 6000,
      ab: {}, dauer: 360,
      text: "Sachlich, kurz, teuer. Eine Anzeige, die sagt: „So war es nicht.“ Mehr nicht. Leider.",
      ausgaenge: [
        { p: 0.6, text: "Die Gegendarstellung steht. Sie liest kaum jemand, aber sie steht.", ruf: 4, schrecken: -2 },
        { p: 0.4, text: "Die Zeitung druckt sie – kleiner als vorgeschrieben. Der Anwalt schreibt schon.", ruf: 2, geld: -1500 }
      ] },
    { id: "lieferant", gruppe: "Kontakte", name: "Zwielichtigen Lieferanten kennenlernen", kosten: 10000,
      ab: { schwarz: 1 }, dauer: 720,
      text: "Ein Mann, ein Koffer, drei Visitenkarten mit demselben Namen. Er sagt, das sei normal.",
      ausgaenge: [
        { p: 0.65, text: "Der Lieferant kennt jetzt deinen Namen. Er nennt ihn „Partner“. Rabatt inklusive.", einfluss: 3, kontakt: 1 },
        { p: 0.2, text: "Er kennt deinen Namen, will aber Vorkasse. Die Ware kommt später. Angeblich.", geld: -4000, kontakt: 1 },
        { p: 0.15, text: "Es war ein Bekannter von Bernd. Er wollte nur reden. Über Bernd.", ruf: -1, geld: -1000 }
      ] },
    { id: "tuersteher", gruppe: "Kontakte", name: "Türsteher und Veranstalter treffen", kosten: 9000,
      ab: { einfluss: 10 }, dauer: 480,
      text: "Ein Hinterzimmer, drei Handys auf dem Tisch, keiner redet über den Inhalt. Alle wissen es.",
      ausgaenge: [
        { p: 0.6, text: "Die Türsteher nennen dich jetzt beim Namen. Das ist mehr wert als ein Handschlag.", einfluss: 4, kontakt: 1, buff: { name: "Türsteher", minuten: 15, laune: 2 } },
        { p: 0.4, text: "Sie nehmen das Geld und erzählen, wie es früher war. Zweimal. Sehr lange.", einfluss: 2, laune: 1 }
      ] },
    { id: "bernd-kontakt", gruppe: "Kontakte", name: "Bernd nach Kontakten fragen", kosten: 12000,
      ab: { bernd: 1 }, dauer: 600,
      text: "Bernd kennt angeblich jeden. Er zählt sie auf. Es sind viele. Manche existieren.",
      ausgaenge: [
        { p: 0.6, text: "Bernd kannte wirklich jemanden. Der Jemand kannte jemanden. Es läuft.", einfluss: 5, kontakt: 1 },
        { p: 0.4, text: "Bernd kannte einen Mann, der einen Mann kannte. Der Mann war Bernd.", einfluss: 1, laune: 1 }
      ] },
    { id: "party", gruppe: "Öffentlichkeit", name: "Große Eröffnungsfeier", kosten: 40000,
      ab: { gebaeude: 3 }, dauer: 900,
      text: "Sekt, Schilder, ein Bürgermeister, der nicht weiß, wo er ist, aber gern fotografiert wird.",
      ausgaenge: [
        { p: 0.6, text: "Die Feier läuft. Die Nachbarschaft redet, die Kasse auch.", ruf: 4, laune: 3,
          buff: { name: "Eröffnung", minuten: 20, einnahmen: 0.05, kunden: 0.03 } },
        { p: 0.25, text: "Es regnet. Alle stehen drinnen. Die Feier ist trotzdem gut, nur teurer.", ruf: 2, geld: -4000,
          buff: { name: "Eröffnung", minuten: 12, einnahmen: 0.03 } },
        { p: 0.15, text: "Ein Gast hat die Rede gehalten. Sie war nicht seine. Die Presse hat sie mitgeschrieben.", ruf: -4, schrecken: 2 }
      ] },
    { id: "promi", gruppe: "Öffentlichkeit", name: "Prominente Gäste einladen", kosten: 90000,
      ab: { einfluss: 40, ruf: 55 }, dauer: 1200,
      text: "Ein Fernsehgesicht, ein Ex-Sportler und jemand, der mal „bekannt“ war. Alle drei wollen ein Foto.",
      ausgaenge: [
        { p: 0.55, text: "Die Fotos laufen durch die Stadt. Der Promi nennt dein Haus „ein Projekt“.", ruf: 6, einfluss: 6,
          buff: { name: "Prominenz", minuten: 25, einnahmen: 0.06, kunden: 0.04 },
          filmSchub: { faktor: 1.15, minuten: 20 } },
        { p: 0.3, text: "Der Promi ist gekommen, hat nichts gesagt und ist gegangen. Die Rechnung bleibt.", ruf: 2, einfluss: 2, geld: -10000 },
        { p: 0.15, text: "Der Promi wurde von der Presse erkannt – wegen etwas anderem. Deine Feier steht daneben.", ruf: -3, schrecken: 3 }
      ] },
    { id: "werbung", gruppe: "Öffentlichkeit", name: "Provokante Werbekampagne", kosten: 30000,
      ab: { gebaeude: 2, ruf: 35 }, dauer: 720,
      text: "Groß, frech, schlecht zu übersehen. Rico will unbedingt im Mittelpunkt stehen – er droht mit Gesang.",
      ausgaenge: [
        { p: 0.55, text: "Die Kampagne hängt überall. Die Leute regen sich auf. Sie kommen trotzdem.", ruf: 4, schrecken: 4, kunden: 3,
          buff: { name: "Kampagne", minuten: 18, einnahmen: 0.04, kunden: 0.05 } },
        { p: 0.25, text: "Die Kampagne wurde abgehängt. Von der Stadt. Wegen Rico. Er nennt es Zensur.", ruf: -2, geld: -5000 },
        { p: 0.2, text: "Die Kampagne läuft besser als geplant – nur mit Ricos Gesicht statt deinem Logo.", ruf: 2, einfluss: 3, laune: -2 }
      ] },
    { id: "opi-sicherheit", gruppe: "Personal", name: "Opis Sicherheitslösung", kosten: 14000,
      ab: { opi: 1 }, dauer: 600,
      text: "Opi baut etwas mit Kabeln, Klebeband und einer Idee. Es summt. Es soll summen.",
      ausgaenge: [
        { p: 0.6, text: "Es funktioniert. Niemand weiß wie. Opi weiß es auch nicht, sagt aber nichts.", schrecken: 4, buff: { name: "Sicherheit", minuten: 15, schutz: 0.2 } },
        { p: 0.25, text: "Es piept. Seit drei Stunden. Auch wenn niemand da ist.", schrecken: 2, laune: -1 },
        { p: 0.15, text: "Es hat die Kasse lahmgelegt. Opi sagt, das sei ein „Sicherheitsmerkmal“.", geld: -3000, laune: -1 }
      ] },
    { id: "omi-deckung", gruppe: "Personal", name: "Omi um Deckung bitten", kosten: 5000,
      ab: { omi: 1 }, dauer: 480,
      text: "Omi hört zu, trinkt Tee und sagt am Ende einen Satz. Der Satz regelt mehr als drei Anwälte.",
      ausgaenge: [
        { p: 0.7, text: "Omi sagt, sie habe nichts gesehen. Sie sagt es so, dass es stimmt.", ruf: 3, schrecken: -3, laune: 1 },
        { p: 0.3, text: "Omi sagt, sie habe sehr wohl etwas gesehen – aber sie sei nicht zuständig. Noch nicht.", ruf: 1, einfluss: 1 }
      ] }
  ];

  function szeneAktionDef(id) {
    for (var i = 0; i < SZENE_AKTIONEN.length; i++) if (SZENE_AKTIONEN[i].id === id) return SZENE_AKTIONEN[i];
    return null;
  }

  function einfluss(s) {
    return begrenze(ganz(s && s.einfluss), 0, 100);
  }

  function schrecken(s) {
    return begrenze(ganz(s && s.schrecken), 0, 100);
  }

  function szeneKontakte(s) {
    return begrenze(ganz(s && s.szeneKontakte), 0, 5);
  }

  function szeneKritiker(s) {
    var k = Math.floor(zahl(s && s.szeneKritiker, 0));
    return k === 1 ? 1 : (k === -1 ? -1 : 0);
  }

  function szeneBiker(s) {
    return begrenze(ganz(s && s.szeneBiker), 0, 3);
  }

  /* Laufende Vorteile: abgelaufene fallen still weg, nichts ist dauerhaft. */
  function szeneBoni(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    var o = { einnahmen: 0, kunden: 0, laune: 0, schutz: 0, aktiv: [] };
    var liste = s && Array.isArray(s.szeneBuffs) ? s.szeneBuffs : [];
    for (var i = 0; i < liste.length; i++) {
      var b = liste[i];
      if (!b || !(zahl(b.bis, 0) > t)) continue;
      o.einnahmen += zahl(b.einnahmen, 0);
      o.kunden += zahl(b.kunden, 0);
      o.laune += zahl(b.laune, 0);
      o.schutz += zahl(b.schutz, 0);
      o.aktiv.push(b);
    }
    o.einnahmen = Math.min(0.12, o.einnahmen);
    o.kunden = Math.min(0.10, o.kunden);
    o.laune = Math.max(0, Math.min(10, o.laune));
    o.schutz = Math.max(0, Math.min(0.6, o.schutz));
    return o;
  }

  function szeneBuffsPutzen(s, jetzt) {
    if (!s || !Array.isArray(s.szeneBuffs)) { if (s) s.szeneBuffs = []; return; }
    var t = zahl(jetzt, Date.now()), rest = [];
    for (var i = 0; i < s.szeneBuffs.length; i++) {
      if (s.szeneBuffs[i] && zahl(s.szeneBuffs[i].bis, 0) > t) rest.push(s.szeneBuffs[i]);
    }
    s.szeneBuffs = rest;
  }

  function szeneBuffGeben(s, buff, jetzt) {
    if (!buff) return;
    var t = zahl(jetzt, Date.now());
    if (!Array.isArray(s.szeneBuffs)) s.szeneBuffs = [];
    szeneBuffsPutzen(s, t);
    if (s.szeneBuffs.length > 5) s.szeneBuffs.shift();
    s.szeneBuffs.push({
      id: String(buff.name || "Vorteil"), name: String(buff.name || "Vorteil"),
      bis: t + Math.max(1, zahl(buff.minuten, 10)) * 60000,
      einnahmen: zahl(buff.einnahmen, 0), kunden: zahl(buff.kunden, 0),
      laune: zahl(buff.laune, 0), schutz: zahl(buff.schutz, 0)
    });
  }

  function szeneAnforderungen(s, def, jetzt) {
    var fehlt = [], ab = def.ab || {}, t = zahl(jetzt, Date.now());
    if (ab.gebaeude && gebaeudeIndex(s) < ab.gebaeude) {
      fehlt.push("Gebäude: " + GEBAEUDE[Math.min(GEBAEUDE.length - 1, ab.gebaeude)].name);
    }
    if (ab.einfluss && einfluss(s) < ab.einfluss) fehlt.push("Einfluss " + ab.einfluss);
    if (ab.ruf && firmenRuf(s) < ab.ruf) fehlt.push("Ruf " + ab.ruf);
    if (ab.biker && szeneBiker(s) < ab.biker) fehlt.push("Biker-Gang");
    if (ab.schwarz && !schwarzOffen(s)) fehlt.push("Schwarzmarkt");
    if (ab.opi && !rolleAktiv(s, "opi")) fehlt.push("Opi");
    if (ab.omi && !rolleAktiv(s, "omi")) fehlt.push("Omi");
    if (ab.bernd && !berndLeiter(s)) fehlt.push("Bernd als Leiter");
    /* Omi hat bei hohem Schrecken ein Wort mitzureden. */
    if (rolleAktiv(s, "omi") && schrecken(s) >= 60 &&
      (def.id === "biker" || def.id === "biker-auftritt" || def.id === "presse-bloß")) {
      fehlt.push("Omi verbietet das");
    }
    return fehlt;
  }

  function szeneKosten(s, def) {
    var preis = zahl(def.kosten, 0);
    /* Rico will bei Werbung im Mittelpunkt stehen – und kostet. */
    if (def.id === "werbung" && rolleAktiv(s, "rico")) preis = runde(preis * 1.15);
    return runde(preis);
  }

  function szeneInfo(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    if (!s.szeneBis || typeof s.szeneBis !== "object" || Array.isArray(s.szeneBis)) s.szeneBis = {};
    var liste = [];
    for (var i = 0; i < SZENE_AKTIONEN.length; i++) {
      var def = SZENE_AKTIONEN[i];
      var rest = Math.max(0, Math.ceil((zahl(s.szeneBis[def.id], 0) - t) / 1000));
      var fehlt = szeneAnforderungen(s, def, t);
      liste.push({
        def: def, kosten: szeneKosten(s, def), rest: rest,
        fehlt: fehlt, frei: !fehlt.length && rest <= 0
      });
    }
    return {
      einfluss: einfluss(s), schrecken: schrecken(s), ruf: firmenRuf(s),
      kontakte: szeneKontakte(s), kritiker: szeneKritiker(s), biker: szeneBiker(s),
      buffs: szeneBoni(s, t).aktiv, liste: liste
    };
  }

  function szeneAktion(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (!s.szeneBis || typeof s.szeneBis !== "object" || Array.isArray(s.szeneBis)) s.szeneBis = {};
    var def = szeneAktionDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    var rest = Math.ceil((zahl(s.szeneBis[id], 0) - t) / 1000);
    if (rest > 0) return { ok: false, grund: "warte", rest: rest };
    var fehlt = szeneAnforderungen(s, def, t);
    if (fehlt.length) return { ok: false, grund: "bedingung", fehlt: fehlt };
    var preis = szeneKosten(s, def);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    /* Ausgang würfeln. */
    var wahl = Math.random(), summe = 0, aus = def.ausgaenge[def.ausgaenge.length - 1];
    for (var i = 0; i < def.ausgaenge.length; i++) {
      summe += zahl(def.ausgaenge[i].p, 0);
      if (wahl <= summe) { aus = def.ausgaenge[i]; break; }
    }
    var teile = ["−" + formatGeld(preis)];
    if (aus.ruf) {
      var rAlt = firmenRuf(s);
      firmenRufAendern(s, aus.ruf);
      var rd = firmenRuf(s) - rAlt;
      if (rd) teile.push("Ruf " + (rd > 0 ? "+" : "−") + Math.abs(rd));
    }
    /* Der Straßen-Einstieg verliert mit wachsendem Einfluss an Wirkung:
       +4 bis 10, +2 bis 20, ab 20 nichts mehr. Die höheren Schwellen
       gehören den richtigen Aktionen, nicht dem Keller. */
    var einflussGewinn = Math.floor(zahl(aus.einfluss, 0));
    if (def.id === "strassenkontakt" && einflussGewinn > 0) {
      var eJetzt = einfluss(s);
      einflussGewinn = eJetzt >= 20 ? 0 : (eJetzt >= 10 ? 2 : Math.min(4, einflussGewinn));
    }
    if (einflussGewinn) {
      var eAlt = einfluss(s);
      s.einfluss = begrenze(eAlt + einflussGewinn, 0, 100);
      teile.push("Einfluss " + (s.einfluss > eAlt ? "+" : "−") + Math.abs(s.einfluss - eAlt));
    } else if (def.id === "strassenkontakt") {
      teile.push("kein neuer Einfluss – man kennt dich hier schon");
    }
    if (aus.schrecken) {
      var sAlt = schrecken(s);
      s.schrecken = begrenze(sAlt + Math.floor(zahl(aus.schrecken, 0)), 0, 100);
      teile.push("Schrecken " + (s.schrecken >= sAlt ? "+" : "−") + Math.abs(s.schrecken - sAlt));
    }
    if (aus.kunden) {
      var kAlt = begrenze(zahl(s.kundenzufriedenheit, 68), 0, 100);
      s.kundenzufriedenheit = begrenze(kAlt + zahl(aus.kunden, 0), 0, 100);
      if (s.kundenzufriedenheit !== kAlt) teile.push("Kunden " + (s.kundenzufriedenheit > kAlt ? "+" : "−") + Math.abs(Math.round(s.kundenzufriedenheit - kAlt)));
    }
    if (aus.geld) {
      var g = runde(zahl(aus.geld, 0));
      if (g < 0) g = -Math.min(-g, Math.max(0, zahl(s.geld, 0)));
      s.geld = Math.max(0, zahl(s.geld, 0) + g);
      if (g) {
        if (g > 0) s.gesamtEinnahmen += g; else s.gesamtAusgaben += -g;
        teile.push((g > 0 ? "+" : "−") + formatGeld(Math.abs(g)));
      }
    }
    if (aus.kontakt) {
      var kNeu = begrenze(szeneKontakte(s) + Math.floor(zahl(aus.kontakt, 0)), 0, 5);
      if (kNeu !== szeneKontakte(s)) {
        s.szeneKontakte = kNeu;
        teile.push("Kontakt " + kNeu + " / 5");
      }
    }
    if (aus.kritiker) {
      s.szeneKritiker = aus.kritiker > 0 ? 1 : -1;
      teile.push(aus.kritiker > 0 ? "Kritiker ist Verbündeter" : "Kritiker ist Gegner");
    }
    if (def.id === "biker" && !aus.ruf) s.szeneBiker = Math.min(3, szeneBiker(s) + 1);
    if (def.id === "biker" && (aus.einfluss || 0) >= 8) s.szeneBiker = Math.max(szeneBiker(s), 1);
    if (def.id === "biker-auftritt" && szeneBiker(s) < 1) s.szeneBiker = 1;
    if (aus.buff) {
      szeneBuffGeben(s, aus.buff, t);
      teile.push(aus.buff.name + " " + Math.max(1, zahl(aus.buff.minuten, 10)) + " min");
    }
    if (aus.filmSchub && s.film) {
      s.film.schub = { faktor: begrenze(zahl(aus.filmSchub.faktor, 1), 1, 3), bis: t + zahl(aus.filmSchub.minuten, 10) * 60000 };
      teile.push("Werbewelle");
    }
    s.szeneBis[id] = t + Math.max(30, zahl(def.dauer, 300)) * 1000;
    szeneBuffsPutzen(s, t);
    var text = aus.text + (teile.length ? " (" + teile.join(" · ") + ")" : "");
    chronik(s, text, t, "szene");
    erfolgePruefen(s, t);
    return { ok: true, text: text, teile: teile, preis: preis, name: def.name, ausgang: aus };
  }


  function schwarzKaufen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = schwarzDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (!schwarzOffen(s)) return { ok: false, grund: "zu" };
    if (def.ab && schwarzStufe(s) < def.ab) return { ok: false, grund: "gesperrt", ab: def.ab };
    var max = schwarzLagerMax(s);
    var bestand = schwarzBestand(s, id);
    if (bestand >= max) return { ok: false, grund: "voll", max: max };
    if (bestand < 1 && schwarzBelegt(s) >= schwarzFachPlaetze(s)) {
      return { ok: false, grund: "platz", plaetze: schwarzFachPlaetze(s) };
    }
    var rest = Math.ceil((zahl(s.schwarz && s.schwarz.lieferungen && s.schwarz.lieferungen[id], 0) - t) / 1000);
    if (rest > 0) return { ok: false, grund: "lieferung", rest: rest };
    var preis = schwarzEinkaufPreis(s, id);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    if (!s.schwarz) s.schwarz = { bestand: {}, lieferungen: {}, rest: 0 };
    if (!s.schwarz.bestand) s.schwarz.bestand = {};
    if (!s.schwarz.lieferungen) s.schwarz.lieferungen = {};
    s.schwarz.bestand[id] = bestand + 1;
    s.schwarz.lieferungen[id] = t + zahl(def.nachschub, 90) * 1000;
    chronik(s, "Schwarzmarkt: " + def.name + " eingekauft (−" + preis + " €).", t, "schwarz");
    erfolgePruefen(s, t);
    return { ok: true, preis: preis, name: def.name, bestand: s.schwarz.bestand[id], max: max };
  }

  /* Der Abverkauf frisst den Bestand: je nach Umsatz verschwindet Ware. */
  function schwarzAbverkauf(s, einnahmen) {
    if (!s.schwarz || !s.schwarz.bestand || !(einnahmen > 0)) return;
    var schnitt = 0, n = 0;
    for (var i = 0; i < SCHWARZ.length; i++) {
      var p = SCHWARZ[i];
      if (schwarzBestand(s, p.id) < 1) continue;
      schnitt += Math.max(1, zahl(p.verkauf, 0) - zahl(p.einkauf, 0));
      n++;
    }
    if (n < 1) return;
    schnitt = schnitt / n;
    s.schwarz.rest = zahl(s.schwarz.rest, 0) + einnahmen;
    var stueck = Math.floor(s.schwarz.rest / schnitt);
    if (stueck < 1) return;
    s.schwarz.rest -= stueck * schnitt;
    while (stueck > 0) {
      var ziel = null, bester = 0;
      for (i = 0; i < SCHWARZ.length; i++) {
        var q = SCHWARZ[i], b = schwarzBestand(s, q.id);
        if (b < 1) continue;
        var score = b * Math.max(1, zahl(q.nachfrage, 1));
        if (score > bester) { bester = score; ziel = q; }
      }
      if (!ziel) break;
      s.schwarz.bestand[ziel.id] = schwarzBestand(s, ziel.id) - 1;
      stueck--;
    }
  }




  var CHARAKTERE_MAX = 10;
  var CHARAKTER_GAGE_ANTEIL = 0.25;
  /* Ohne eigenes Zimmer arbeitet jemand auf der Straße – weniger Laufkundschaft,
     weniger Umsatz, aber die Gage läuft trotzdem. */
  var STRASSE_ANTEIL = 0.35;
  var CHARAKTER_PREIS_FAKTOR = 8;
  for (var ci = 0; ci < CHARAKTERE.length; ci++) {
    CHARAKTERE[ci].preis = runde(CHARAKTERE[ci].stunde * CHARAKTER_PREIS_FAKTOR);
    CHARAKTERE[ci].gage = Math.max(1, runde(CHARAKTERE[ci].stunde * CHARAKTER_GAGE_ANTEIL));
  }

  function charakterDef(id) {
    for (var i = 0; i < CHARAKTERE.length; i++) if (CHARAKTERE[i].id === id) return CHARAKTERE[i];
    return null;
  }

  /* Natürliche Arbeitsbereiche: Wer im Büro, Studio, Gastraum oder Hotel
     arbeitet, braucht genau diesen eingerichteten Raum. Alle anderen brauchen
     ein Gebäude, das ihren Aufgaben gewachsen ist. */
  var CHARAKTER_BEREICH = {
    nina: "buero", desiree: "buero", knuth: "buero", kessler: "buero",
    stella: "buero", brandt: "buero", gloria: "buero", gerd: "buero",
    family: "buero", winkel: "buero", kalt: "buero", amir: "buero",
    bella: "fotostudio", rico: "filmstudio", sven: "filmstudio",
    marco: "gastraum", enzo: "gastraum", lola: "gastraum", vivien: "gastraum",
    carla: "hotel", conny: "hotel", rouge: "hotel", jeanluc: "hotel"
  };
  function charakterBereich(id) {
    return CHARAKTER_BEREICH[id] || "";
  }
  function charakterGebaeudeIndex(def) {
    if (!def) return 0;
    if (charakterBereich(def.id)) return 0;
    return Math.max(0, (ganz(def.stufe) || 1) - 2);
  }
  function charakterLevel(s, id) {
    var c = s && s.charaktere ? s.charaktere[id] : null;
    return c ? begrenze(Math.floor(zahl(c.lvl, 1)), 1, CHARAKTERE_MAX) : 0;
  }

  function charakterHired(s, id) {
    return !!(s && s.charaktere && s.charaktere[id]);
  }

  /* Wer wo arbeiten kann: Die Stufe der Person muss zum Gebäude passen, und
     wer einen festen Bereich hat (Büro, Fotostudio, Filmstudio, Gastraum,
     Hotel), braucht genau diesen eingerichteten Raum. Bereits eingestellte
     Personen aus alten Spielständen bleiben davon unberührt. */
  function charakterHireFehlt(s, def) {
    var fehlt = [], idx = gebaeudeIndex(s);
    if (!def) return ["Unbekannt"];
    var needIdx = Math.max(0, (ganz(def.stufe) || 1) - 2);
    if (idx < needIdx) {
      var g = GEBAEUDE[needIdx];
      fehlt.push((g ? g.kurz : "Gebäude") + " nötig");
    }
    var area = charakterBereich(def.id);
    if (area) {
      var a = anlageDef(area);
      if (!gebaeudeBietet(s, area)) {
        var nb = gebaeudeNaechsteMit(s, area);
        fehlt.push((a ? a.name : area) + (nb ? " ab " + nb.kurz : " nicht verfügbar"));
      } else if (!anlageGebaut(s, area)) {
        fehlt.push((a ? a.name : area) + " einrichten");
      }
    }
    return fehlt;
  }

  /* ------------------------------------------- Studioauftraege (Fotoshooting & Filmstudio)
     Zwei eigenstaendige Arbeitsmoeglichkeiten fuer Mitarbeiterinnen, von
     Spielbeginn an. Ein Auftrag bindet die Frau ueber die bestehende
     Dreh-Sperre (charakterImDreh). Die Dauer laeuft in der bestehenden
     Zeiteinheit (1 Spielstunde = 60 Sekunden Echtzeit), der Ertrag kommt aus
     dem vorhandenen Aktionssatz und wird aus der bestehenden Kasse gezahlt. */
  var STUDIO_AUFTRAEGE = {
    fotoshooting: { id: "fotoshooting", name: "Fotoshooting", ort: "Fotostudio",
      stunden: 5, dauer: 5 * STUNDE_SEK, satz: "hand",
      text: "Rote Wand, weiches Licht: Die Mitarbeiterin steht fuer die Aufnahmen vor der Kamera." },
    filmstudio: { id: "filmstudio", name: "Filmstudio-Auftrag", ort: "Filmstudio",
      stunden: 7, dauer: 7 * STUNDE_SEK, satz: "extra",
      text: "Groessere Produktion mit Kamera, Licht und Regie: ein laengerer Dreh mit hoeherer Einnahme." }
  };

  function studioAuftragDef(id) {
    return typeof id === "string" && Object.prototype.hasOwnProperty.call(STUDIO_AUFTRAEGE, id)
      ? STUDIO_AUFTRAEGE[id] : null;
  }
  function studioAuftragErtrag(s, art) {
    var def = studioAuftragDef(art);
    if (!def) return 0;
    return runde(aktionsBetrag(s, def.satz) * def.stunden);
  }
  function studioAuftraegeListe(s) {
    if (!s || !Array.isArray(s.studioAuftraege)) return [];
    var out = [];
    for (var i = 0; i < s.studioAuftraege.length; i++) {
      var a = s.studioAuftraege[i];
      if (a && studioAuftragDef(a.art) && typeof a.cast === "string" && a.cast) out.push(a);
    }
    return out;
  }
  function charakterStudioAuftrag(s, id) {
    var liste = studioAuftraegeListe(s);
    for (var i = 0; i < liste.length; i++) if (liste[i].cast === id) return liste[i];
    return null;
  }
  function studioAuftragStarten(s, jetzt, castId, art) {
    if (!s) return { ok: false, grund: "unbekannt" };
    var def = studioAuftragDef(art);
    if (!def) return { ok: false, grund: "art" };
    var t = zahl(jetzt, Date.now());
    var cdef = charakterDef(castId);
    if (!cdef || !charakterHired(s, castId)) {
      return { ok: false, grund: "cast", spruch: "Diese Mitarbeiterin ist nicht eingestellt." };
    }
    if (cdef.g !== "w") {
      return { ok: false, grund: "cast", spruch: "Fuer den Studioauftrag wird eine Mitarbeiterin eingesetzt." };
    }
    if (charakterImDreh(s, castId)) {
      return { ok: false, grund: "besetzt",
        spruch: cdef.name + " ist bereits beschaeftigt und kann nicht gleichzeitig etwas anderes machen." };
    }
    if (!Array.isArray(s.studioAuftraege)) s.studioAuftraege = [];
    abrechnen(s, t);
    var dauer = Math.max(1, zahl(def.dauer, 300));
    var auftrag = {
      id: "s" + t.toString(36) + "-" + Math.floor(Math.random() * 1679616).toString(36),
      art: def.id, name: def.name, ort: def.ort, cast: castId, castName: cdef.name,
      start: t, ende: t + dauer * 1000, dauer: dauer, ertrag: studioAuftragErtrag(s, def.id)
    };
    s.studioAuftraege.push(auftrag);
    chronik(s, def.name + " gestartet: " + cdef.name + " (" + formatDauer(dauer) + ", +" +
      formatGeld(auftrag.ertrag) + " nach Abschluss)", t);
    return { ok: true, auftrag: auftrag, text: def.name + " gestartet: " + cdef.name + " · " +
      formatDauer(dauer) + " · +" + formatGeld(auftrag.ertrag) + " nach Abschluss." };
  }
  /* Abgelaufene Studioauftraege auszahlen: Der Betrag landet direkt in der
     bestehenden Kasse (s.geld und s.gesamtEinnahmen), kein zweiter Geldtopf. */
  function studioPruefen(s, jetzt) {
    if (!s || !Array.isArray(s.studioAuftraege) || !s.studioAuftraege.length) return [];
    var t = zahl(jetzt, Date.now()), fertig = [], offen = [];
    for (var i = 0; i < s.studioAuftraege.length; i++) {
      var a = s.studioAuftraege[i];
      if (!a || !studioAuftragDef(a.art) || !(a.ende > 0)) continue;
      if (t < a.ende) offen.push(a);
      else fertig.push(a);
    }
    if (!fertig.length) return [];
    abrechnen(s, t);
    for (var k = 0; k < fertig.length; k++) {
      var f = fertig[k];
      var betrag = Math.max(0, zahl(f.ertrag, 0));
      s.geld += betrag;
      s.gesamtEinnahmen += betrag;
      if (f.art === "filmstudio") filmErfahrungGeben(s, f.cast);
      chronik(s, f.name + " abgeschlossen: " + (f.castName || "Mitarbeiterin") + " · +" +
        formatGeld(betrag), t);
    }
    s.studioAuftraege = offen;
    erfolgePruefen(s, t);
    return fertig;
  }
  function studioSpeicher(s) {
    var o = [], liste = s && Array.isArray(s.studioAuftraege) ? s.studioAuftraege : [];
    for (var i = 0; i < liste.length && o.length < 12; i++) {
      var a = liste[i];
      if (!a || !studioAuftragDef(a.art)) continue;
      o.push({ id: String(a.id || "s" + i), art: a.art, name: String(a.name || ""), ort: String(a.ort || ""),
        cast: String(a.cast || ""), castName: String(a.castName || ""), start: zahl(a.start, 0),
        ende: zahl(a.ende, 0), dauer: zahl(a.dauer, 0), ertrag: Math.max(0, zahl(a.ertrag, 0)) });
    }
    return o;
  }

  function charakterImDreh(s, id) {
    if (s && s.film && Array.isArray(s.film.produktionen)) {
      for (var i = 0; i < s.film.produktionen.length; i++) {
        var p = s.film.produktionen[i];
        if (p && (p.cast === id || p.crew === id)) return true;
      }
    }
    return !!charakterStudioAuftrag(s, id);
  }

  function firmenRuf(s) {
    var r = s && typeof s.ruf === "number" ? s.ruf : (s && s.film ? s.film.ruf : 50);
    return begrenze(ganz(r), 0, 100);
  }

  function firmenRufAendern(s, delta) {
    s.ruf = begrenze(firmenRuf(s) + Math.round(zahl(delta, 0)), 0, 100);
    if (s.film) s.film.ruf = s.ruf;
    return s.ruf;
  }

  /* Ruf 50 ist neutral: 0,85 bei ruiniertem Ruf, 1,15 bei Kultstatus. */
  function firmenRufFaktor(s) {
    return 0.85 + firmenRuf(s) / 100 * 0.30;
  }

  /* Betten gibt es nur, wenn welche gebaut wurden: Start = 0 (Straßenstrich). */
  function personalKapazitaet(s) {
    return Math.max(0, ganz(s && s.zimmer) + Math.max(0, ganz(s && s.standorte)));
  }

  /* Räume als sichtbare Einheiten. Jedes Zimmer und jeder Zusatzstandort ist
     ein Bett mit eigener Kennung (zimmer-1, standort-1 …). Die Wirtschaft
     rechnet unverändert nur mit s.zimmer, s.standorte und dem haus-Flag;
     die Raumnummer ordnet eine Person einem konkreten Raum zu und bleibt
     im Spielstand erhalten. Alte Stände ohne Raumnummer werden beim Laden
     automatisch den freien Räumen zugeordnet. */
  function raumName(id) {
    if (typeof id !== "string") return "";
    if (id.indexOf("zimmer-") === 0) return "Zimmer " + id.slice(7);
    if (id.indexOf("standort-") === 0) return "Zusatzstandort " + id.slice(9);
    return "";
  }

  function raumListe(s) {
    var liste = [], z = Math.max(0, ganz(s && s.zimmer)), st = Math.max(0, ganz(s && s.standorte)), i;
    for (i = 1; i <= z; i++) liste.push({ id: "zimmer-" + i, nr: i, art: "zimmer", name: "Zimmer " + i });
    for (i = 1; i <= st; i++) liste.push({ id: "standort-" + i, nr: i, art: "standort", name: "Zusatzstandort " + i });
    return liste;
  }

  function raumBelegt(s, raumId) {
    if (!s || !s.charaktere || !raumId) return "";
    for (var id in s.charaktere) {
      var c = s.charaktere[id];
      if (c && c.haus && c.raum === raumId) return id;
    }
    return "";
  }

  function raumVonCharakter(s, id) {
    var c = s && s.charaktere ? s.charaktere[id] : null;
    return c && c.haus && typeof c.raum === "string" ? c.raum : "";
  }

  function freierRaum(s) {
    var raeume = raumListe(s);
    for (var i = 0; i < raeume.length; i++) {
      if (!raumBelegt(s, raeume[i].id)) return raeume[i].id;
    }
    return "";
  }

  function raumNormalisieren(s) {
    if (!s || !s.charaktere) return;
    var raeume = raumListe(s), gueltig = {}, belegt = {}, i, id, c;
    for (i = 0; i < raeume.length; i++) gueltig[raeume[i].id] = true;
    for (id in s.charaktere) {
      c = s.charaktere[id];
      if (!c) continue;
      if (!c.haus) { c.raum = ""; continue; }
      var r = typeof c.raum === "string" ? c.raum : "";
      if (!gueltig[r] || belegt[r]) c.raum = "";
      else belegt[r] = id;
    }
    for (id in s.charaktere) {
      c = s.charaktere[id];
      if (!c || !c.haus || c.raum) continue;
      var frei = freierRaum(s);
      if (frei) c.raum = frei;
    }
  }

  function zimmerKosten(s) {
    var z = Math.max(0, ganz(s && s.zimmer));
    /* Die ersten zehn Betten wachsen spürbar, danach flacher: Ein Bett darf
       im Luxussegment nicht teurer werden als das Gebäude, das es trägt. */
    if (z <= 10) return runde(450 * Math.pow(1.75, z));
    return runde(450 * Math.pow(1.75, 10) * Math.pow(1.22, z - 10));
  }

  function zimmerKaufen(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (freieBauplaetze(s) < 1) {
      var g = gebaeudeAktuell(s);
      return { ok: false, grund: "max-raeume", max: maxRaeume(s), gebaeude: g.name,
        naechste: gebaeudeNaechste(s) ? gebaeudeNaechste(s).name : "" };
    }
    var preis = zimmerKosten(s);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.zimmer = Math.max(0, ganz(s.zimmer)) + 1;
    var aufgefuellt = bettenAuffuellen(s);
    chronik(s, "Neues Zimmer eröffnet (" + s.zimmer + ". Bett) −" + preis + " €", t);
    return { ok: true, preis: preis, zimmer: s.zimmer, plaetze: personalKapazitaet(s),
      aufgefuellt: aufgefuellt, freieBauplaetze: freieBauplaetze(s) };
  }

  /* --------------------------------------------------- Hausansicht (Bild)
     Die acht Räume im Querschnitt sind rein optische Freischaltungen.
     Sie ändern weder Betten noch Einnahmen oder Bauplätze. Die Bereiche
     sind Angaben in Prozent des Bildes (1672 × 941). */
  var HAUS_RAEUME = [
    { id: "luxuszimmer", name: "Luxuszimmer im Dachgeschoss", start: false,
      bereich: { x: 31.4, y: 9.6, w: 39.2, h: 21.8 },
      bedingung: { gebaeude: 5, zimmer: 8 }, kosten: 250000,
      effekt: "VIP-Gäste zahlen 15 % mehr.",
      text: "Das große Bett unter dem Dach – der teuerste Raum im ganzen Haus." },
    { id: "sm-zimmer", name: "SM-Zimmer", start: false,
      bereich: { x: 9.0, y: 31.9, w: 30.2, h: 28.7 },
      bedingung: { zimmer: 2 }, kosten: 1500,
      effekt: "Gäste mit Wunsch „Auftritt“ zahlen 10 % mehr.",
      text: "Käfig, Ketten und Kreuz: ein Raum für klare Ansagen." },
    { id: "darkroom", name: "Darkroom", start: false,
      bereich: { x: 39.5, y: 31.9, w: 26.0, h: 28.7 },
      bedingung: { anlage: "fotostudio" }, kosten: 8000,
      effekt: "Gäste mit Wunsch „Studio“ zahlen 12 % mehr.",
      text: "Rotlicht, Bilder und Kamera – hier entstehen die Aufnahmen." },
    { id: "aerztezimmer", name: "Ärztezimmer", start: false,
      bereich: { x: 65.8, y: 31.9, w: 23.0, h: 28.7 },
      bedingung: { anlage: "hotel" }, kosten: 25000,
      effekt: "Gäste mit Wunsch „Massage“ zahlen 15 % mehr.",
      text: "Liege, Lampe und Verbandszeug: ein Praxisraum mit Nebeneffekt." },
    { id: "mitarbeiterzimmer", name: "Mitarbeiterzimmer", start: false,
      bereich: { x: 9.0, y: 63.8, w: 14.9, h: 26.6 },
      bedingung: { zimmer: 3 }, kosten: 4500,
      effekt: "+3 % Gästeerlös.",
      text: "Ein schmales Bett, ein Fernseher und ein eigener Schrank." },
    { id: "angestelltenzimmer", name: "Angestelltenzimmer", start: false,
      bereich: { x: 23.9, y: 63.8, w: 15.0, h: 26.6 },
      bedingung: { zimmer: 4 }, kosten: 9000,
      effekt: "+3 % Gästeerlös und +0,25 Laune pro Bedienung.",
      text: "Fenster, Schrank und ein Platz für die Pause zwischen den Schichten." },
    { id: "zimmer-1", name: "Zimmer 1", start: true,
      bereich: { x: 39.2, y: 63.8, w: 26.3, h: 26.6 },
      bedingung: null, kosten: 0,
      text: "Der Arbeitsraum unten Mitte: Schreibtisch, Computer und die erste Adresse für Gäste." },
    { id: "buero", name: "Büro", start: true,
      bereich: { x: 65.8, y: 63.8, w: 23.0, h: 26.6 },
      bedingung: null, kosten: 0,
      text: "Der rote Salon unten rechts: Sofa, Bild und Kapital, das sitzen bleibt." }
  ];

  function neueHausRaeume() {
    return { "zimmer-1": true, buero: true };
  }
  function hausRaeumeSauber(s) {
    var out = neueHausRaeume();
    if (s && s.hausRaeume && typeof s.hausRaeume === "object") {
      for (var i = 0; i < HAUS_RAEUME.length; i++) {
        var id = HAUS_RAEUME[i].id;
        if (s.hausRaeume[id] === true) out[id] = true;
      }
    }
    return out;
  }
  function hausRaumDef(id) {
    for (var i = 0; i < HAUS_RAEUME.length; i++) if (HAUS_RAEUME[i].id === id) return HAUS_RAEUME[i];
    return null;
  }
  function hausRaumFrei(s, id) {
    var def = hausRaumDef(id);
    if (!def) return false;
    if (def.start) return true;
    return !!(s && s.hausRaeume && s.hausRaeume[id] === true);
  }
  function hausRaumFehlt(s, id) {
    var def = hausRaumDef(id), fehlt = [];
    if (!def) return ["Unbekannter Raum"];
    if (hausRaumFrei(s, id)) return fehlt;
    var b = def.bedingung || {};
    if (typeof b.gebaeude === "number" && gebaeudeIndex(s) < b.gebaeude) {
      var g = GEBAEUDE[b.gebaeude];
      fehlt.push("Gebäude ab " + (g ? g.name : "Stufe " + b.gebaeude));
    }
    if (b.anlage && !anlageGebaut(s, b.anlage)) {
      var a = anlageDef(b.anlage);
      fehlt.push((a ? a.name : b.anlage) + " eingerichtet");
    }
    if (typeof b.zimmer === "number" && Math.max(0, ganz(s && s.zimmer)) < b.zimmer) {
      fehlt.push("mindestens " + b.zimmer + " Zimmer");
    }
    return fehlt;
  }
  function hausRaumKaufen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = hausRaumDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (hausRaumFrei(s, id)) return { ok: false, grund: "frei", name: def.name };
    var fehlt = hausRaumFehlt(s, id);
    if (fehlt.length) return { ok: false, grund: "bedingung", fehlt: fehlt, name: def.name };
    if (s.geld + 1e-9 < def.kosten) return { ok: false, grund: "geld", preis: def.kosten, name: def.name };
    s.geld -= def.kosten;
    s.gesamtAusgaben += def.kosten;
    if (!s.hausRaeume) s.hausRaeume = neueHausRaeume();
    s.hausRaeume[id] = true;
    chronik(s, "Raum freigeschaltet: " + def.name + " (−" + def.kosten + " €).", t);
    /* Rein optisch: keine Erfolgsboni, keine Wirtschaftsänderung. */
    return { ok: true, id: id, name: def.name, preis: def.kosten };
  }

  function charakterBoniFuer(s, def) {
    var b = leerePersonalBoni();
    if (!def) return b;
    var lvl = charakterLevel(s, def.id);
    if (lvl > 1) b[def.art] += zahl(def.artWert, 0) * (lvl - 1);
    var ups = s.charaktere[def.id] && s.charaktere[def.id].ups ? s.charaktere[def.id].ups : {};
    if (ups.ausbildung) b.einkommen += 0.08;
    if (ups.verkauf) b.wunsch += 0.03;
    if (ups.styling) b.trinkgeld += 0.03;
    /* Die Macke zählt zusätzlich, sie ersetzt keinen Level- oder Upgradbonus. */
    b.laune += eigenschaftWert(def, "laune", 0);
    b.kunden += eigenschaftWert(def, "kunden", 0);
    b.einkommen = Math.min(0.40, b.einkommen);
    return b;
  }

  function charakterStunde(s, def) {
    if (!def) return 0;
    var lvl = charakterLevel(s, def.id);
    if (!lvl) return 0;
    var b = charakterBoniFuer(s, def);
    var eig = eigenschaftWert(def, "stunde", 1);
    var rolle = rolleAktiv(s, def.id) ? zahl(ROLLEN[def.id].verdienst, 1) : 1;
    var karriere = karriereDef(karriereRang(s, def.id)).verdienst;
    return runde(def.stunde * (1 + LEVEL_PROZENT * (lvl - 1)) * (1 + b.einkommen) * eig * karriere * rolle);
  }

  function charakterGage(s, def) {
    if (!def) return 0;
    var lvl = Math.max(1, charakterLevel(s, def.id));
    var rolle = rolleAktiv(s, def.id) ? zahl(ROLLEN[def.id].gage, 1) : 1;
    var karriere = karriereDef(karriereRang(s, def.id)).gage;
    return runde(def.gage * (1 + 0.06 * (lvl - 1)) * eigenschaftWert(def, "gage", 1) * karriere * rolle);
  }

  /* ------------------------------------------------------- Portraits */
  /* 28 ausgewählte Portraits (7 je Qualität und Geschlecht). Die Qualität
     folgt dem bestehenden Stufen-/Preissystem: Stufen 1–4 sind die günstigen
     Anwerbungen, Stufen 5–10 die teuren. Die Zuordnung wird je Spielstand
     einmal zufällig gewürfelt und mitgespeichert. */
  function portraitReihe(art) {
    var liste = [];
    for (var i = 1; i <= 7; i++) liste.push("portraits/" + art + "-0" + i + ".webp");
    return liste;
  }

  var PORTRAITS = {
    schlecht: { w: portraitReihe("frau-schlecht"), m: portraitReihe("mann-schlecht") },
    gut: { w: portraitReihe("frau-gut"), m: portraitReihe("mann-gut") }
  };

  function portraitQualitaet(def) {
    return def && zahl(def.stufe, 1) >= 5 ? "gut" : "schlecht";
  }

  function portraitPool(def) {
    var q = PORTRAITS[portraitQualitaet(def)];
    if (def && def.g === "m") return q.m;
    if (def && def.g === "w") return q.w;
    return q.w.concat(q.m);
  }

  function portraitErlaubt(def, pfad) {
    if (!def || typeof pfad !== "string") return false;
    if (def.portrait) return pfad === def.portrait;
    return portraitPool(def).indexOf(pfad) >= 0;
  }

  function portraitMischen(liste) {
    var b = liste.slice();
    for (var i = b.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = b[i]; b[i] = b[j]; b[j] = t;
    }
    return b;
  }

  function neuePortraitZuordnung() {
    var o = {};
    function verteile(qual) {
      var uebrig = [];
      ["w", "m"].forEach(function (g) {
        var deck = [];
        for (var i = 0; i < CHARAKTERE.length; i++) {
          var def = CHARAKTERE[i];
          if (portraitQualitaet(def) !== qual || def.g !== g || def.portrait) continue;
          if (!deck.length) deck = portraitMischen(PORTRAITS[qual][g]);
          o[def.id] = deck.pop();
        }
        uebrig = uebrig.concat(deck);
      });
      var divers = [];
      for (var j = 0; j < CHARAKTERE.length; j++) {
        if (portraitQualitaet(CHARAKTERE[j]) === qual && CHARAKTERE[j].g === "n") divers.push(CHARAKTERE[j].id);
      }
      if (!divers.length) return;
      var alle = PORTRAITS[qual].w.concat(PORTRAITS[qual].m);
      uebrig = portraitMischen(uebrig.length ? uebrig : alle);
      for (var d = 0; d < divers.length; d++) {
        o[divers[d]] = uebrig.length ? uebrig.pop() : portraitMischen(alle)[0];
      }
    }
    verteile("schlecht");
    verteile("gut");
    /* Feste Porträts der neuen Charaktere kommen unverändert dazu. */
    for (var f = 0; f < CHARAKTERE.length; f++) {
      if (CHARAKTERE[f].portrait) o[CHARAKTERE[f].id] = CHARAKTERE[f].portrait;
    }
    return o;
  }

  function charakterPortrait(s, id) {
    var def = charakterDef(id);
    if (!def || !s) return "";
    if (!s.portraits || typeof s.portraits !== "object") s.portraits = {};
    if (def.portrait) { s.portraits[id] = def.portrait; return def.portrait; }
    var p = s.portraits[id];
    if (typeof p === "string" && portraitErlaubt(def, p)) return p;
    var pool = portraitPool(def);
    p = pool[Math.floor(Math.random() * pool.length)];
    s.portraits[id] = p;
    return p;
  }

  function charakterSpeicher(s) {
    var o = {};
    if (!s || !s.charaktere) return o;
    for (var i = 0; i < CHARAKTERE.length; i++) {
      var def = CHARAKTERE[i], c = s.charaktere[def.id];
      if (!c) continue;
      o[def.id] = { lvl: begrenze(ganz(c.lvl), 1, CHARAKTERE_MAX), ups: {}, seit: zahl(c.seit, 0),
        haus: !!c.haus, willStrasse: !!c.willStrasse, raum: c.haus && typeof c.raum === "string" ? c.raum : "",
        eig: String(c.eig || def.eig || ""),
        rang: begrenze(ganz(c.rang), 0, KARRIERE.length - 1),
        rolle: typeof c.rolle === "string" && c.rolle === def.id && ROLLEN[def.id] ? c.rolle : "" };
      for (var k = 0; k < CHARAKTER_UPGRADES.length; k++) {
        if (c.ups && c.ups[CHARAKTER_UPGRADES[k].id]) o[def.id].ups[CHARAKTER_UPGRADES[k].id] = true;
      }
    }
    return o;
  }

  /* Ein Bett ist eine Entscheidung des Spielers: `haus` steht an der Person,
     der Verdienst folgt daraus (voll im Zimmer, 35 % auf der Straße). */
  function charakterListe(s) {
    var liste = [], i;
    if (!s || !s.charaktere) return liste;
    for (i = 0; i < CHARAKTERE.length; i++) {
      var def = CHARAKTERE[i];
      if (!s.charaktere[def.id]) continue;
      var stunde = charakterStunde(s, def);
      var imHaus = !!s.charaktere[def.id].haus;
      var willStrasse = !!s.charaktere[def.id].willStrasse;
      var raum = imHaus && typeof s.charaktere[def.id].raum === "string" ? s.charaktere[def.id].raum : "";
      liste.push({
        def: def, level: charakterLevel(s, def.id), imDreh: charakterImDreh(s, def.id),
        imHaus: imHaus, willStrasse: willStrasse, wartet: !imHaus && !willStrasse, raum: raum,
        stunde: stunde,
        ertrag: imHaus ? stunde : runde(stunde * STRASSE_ANTEIL),
        gage: charakterGage(s, def), eig: def.eig || "",
        rang: karriereRang(s, def.id), rangName: karriereDef(karriereRang(s, def.id)).name,
        rolle: rolleAktiv(s, def.id) ? ROLLEN[def.id].name : ""
      });
    }
    liste.sort(function (a, b) {
      return (a.def.stufe - b.def.stufe) || (a.def.name < b.def.name ? -1 : 1);
    });
    return liste;
  }

  function personalImHaus(s) {
    var n = 0;
    if (s && s.charaktere) for (var id in s.charaktere) if (s.charaktere[id] && s.charaktere[id].haus) n++;
    return n;
  }

  /* Freie Betten gehen an die älteste Person, die noch auf einen Platz wartet.
     Wer bewusst auf der Straße bleibt, wird nicht zwangsweise hereingeholt. */
  function bettenAuffuellen(s) {
    var frei = personalKapazitaet(s) - personalImHaus(s);
    if (frei < 1) return 0;
    var bestand = (s && s.charaktere) || {}, wartend = [];
    for (var i = 0; i < CHARAKTERE.length; i++) {
      var c = bestand[CHARAKTERE[i].id];
      if (!c || c.haus || c.willStrasse) continue;
      wartend.push({ c: c, seit: zahl(c.seit, 0), idx: i });
    }
    wartend.sort(function (a, b) { return (a.seit - b.seit) || (a.idx - b.idx); });
    var n = 0;
    for (var k = 0; k < wartend.length && n < frei; k++) {
      wartend[k].c.haus = true;
      wartend[k].c.raum = "";
      wartend[k].c.raum = freierRaum(s);
      n++;
    }
    return n;
  }

  function charakterBoni(s) {
    var o = leerePersonalBoni();
    for (var i = 0; i < CHARAKTERE.length; i++) {
      if (!charakterHired(s, CHARAKTERE[i].id)) continue;
      var b = charakterBoniFuer(s, CHARAKTERE[i]);
      for (var k = 0; k < PERSONAL_BONI_KEYS.length; k++) o[PERSONAL_BONI_KEYS[k]] += b[PERSONAL_BONI_KEYS[k]];
    }
    return o;
  }

  function charakterStundenSumme(s) {
    var summe = 0, liste = charakterListe(s);
    for (var i = 0; i < liste.length; i++) if (!liste[i].imDreh) summe += liste[i].ertrag;
    return summe;
  }

  function charakterGageSumme(s) {
    var summe = 0, liste = charakterListe(s);
    for (var i = 0; i < liste.length; i++) summe += liste[i].gage;
    return summe;
  }

  function charakterLevelKosten(s, id) {
    var def = charakterDef(id);
    if (!def) return 0;
    var lvl = charakterLevel(s, id);
    if (lvl >= CHARAKTERE_MAX) return 0;
    return runde(def.preis * 0.5 * Math.pow(1.7, lvl - 1) * eigenschaftWert(def, "levelKosten", 1));
  }

  var CHARAKTER_UPGRADES = [
    { id: "ausbildung", name: "Ausbildung & Erfahrung", ab: 2, kosten: 0.35,
      text: "Zwei Wochen Seminar, drei Kaffees und ein Zertifikat, das niemand prüft. Dafür steigt der Verdienst." },
    { id: "verkauf", name: "Verkauf & Betreuung", ab: 3, kosten: 0.5,
      text: "Aus „Vielleicht“ wird „Mit Gleitgel?“ – und aus einem Gast zwei Stammkunden." },
    { id: "styling", name: "Aussehen & Styling", ab: 4, kosten: 0.65,
      text: "Neuer Look, neues Trinkgeld. Der Spiegel bekommt Provision, die Kasse merkt es zuerst." }
  ];

  function charakterUpgradeDef(id) {
    for (var i = 0; i < CHARAKTER_UPGRADES.length; i++) if (CHARAKTER_UPGRADES[i].id === id) return CHARAKTER_UPGRADES[i];
    return null;
  }

  function charakterUpgradeGekauft(s, id, upId) {
    return !!(s && s.charaktere && s.charaktere[id] && s.charaktere[id].ups && s.charaktere[id].ups[upId]);
  }

  function charakterUpgradeKosten(s, id, upId) {
    var def = charakterDef(id), u = charakterUpgradeDef(upId);
    if (!def || !u) return 0;
    return runde(def.preis * u.kosten);
  }

  function charakterUpgradeKaufen(s, id, upId, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = charakterDef(id), u = charakterUpgradeDef(upId);
    if (!def || !u) return { ok: false, grund: "unbekannt" };
    if (!charakterHired(s, id)) return { ok: false, grund: "kein-personal" };
    if (charakterUpgradeGekauft(s, id, upId)) return { ok: false, grund: "gekauft", name: u.name };
    var lvl = charakterLevel(s, id);
    if (lvl < u.ab) return { ok: false, grund: "level", ab: u.ab, name: u.name };
    var preis = charakterUpgradeKosten(s, id, upId);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis, name: u.name };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    if (!s.charaktere[id].ups) s.charaktere[id].ups = {};
    s.charaktere[id].ups[upId] = true;
    chronik(s, "Weiterbildung: " + def.name + " – " + u.name + " (−" + preis + " €)", t);
    return { ok: true, preis: preis, name: u.name, stunde: charakterStunde(s, def) };
  }

  function charakterLevelKaufen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = charakterDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (!charakterHired(s, id)) return { ok: false, grund: "kein-personal" };
    var lvl = charakterLevel(s, id);
    if (lvl >= CHARAKTERE_MAX) return { ok: false, grund: "max" };
    var preis = charakterLevelKosten(s, id);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.charaktere[id].lvl = lvl + 1;
    if (s.charaktere[id].lvl % 3 === 0) firmenRufAendern(s, 1);
    chronik(s, "Beförderung: " + def.name + " ist jetzt Level " + (lvl + 1) + " (−" + preis + " €)", t);
    return { ok: true, level: lvl + 1, preis: preis, stunde: charakterStunde(s, def), ruf: firmenRuf(s) };
  }

  /* Der Markt zeigt alle Charaktere. Wer noch nicht eingestellt ist, ist
     entweder frei (Gebäude und Bereich passen) oder gesperrt mit dem
     konkreten Grund. Fehlt ein Bett, arbeitet die Person zuerst auf der
     Straße – oder sie tauscht mit der schwächsten Kraft im Haus. */
  function charakterMarkt(s) {
    var liste = [];
    for (var i = 0; i < CHARAKTERE.length; i++) {
      var def = CHARAKTERE[i];
      var hired = charakterHired(s, def.id);
      var fehlt = hired ? [] : charakterHireFehlt(s, def);
      liste.push({
        def: def, hired: hired, frei: !hired && !fehlt.length, fehlt: fehlt,
        bereich: charakterBereich(def.id), gebaeudeIndex: charakterGebaeudeIndex(def),
        preis: def.preis, gage: def.gage, stunde: def.stunde,
        level: charakterLevel(s, def.id)
      });
    }
    /* Reine Anzeige-Reihenfolge nach Bereich, Ruf und Preis. */
    liste.sort(function (a, b) {
      return (a.gebaeudeIndex - b.gebaeudeIndex) || (a.def.ruf - b.def.ruf) ||
        (a.def.preis - b.def.preis) || (a.def.name < b.def.name ? -1 : 1);
    });
    return liste;
  }

  function charakterEinstellen(s, id, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = charakterDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (charakterHired(s, id)) return { ok: false, grund: "eingestellt", name: def.name };
    var hireFehlt = charakterHireFehlt(s, def);
    if (hireFehlt.length) return { ok: false, grund: "bedingung", fehlt: hireFehlt, name: def.name };
    if (s.geld + 1e-9 < def.preis) return { ok: false, grund: "geld", preis: def.preis, name: def.name };
    s.geld -= def.preis;
    s.gesamtAusgaben += def.preis;
    if (!s.charaktere) s.charaktere = {};
    s.charaktere[id] = { lvl: 1, ups: {}, seit: t, haus: false, willStrasse: false, raum: "",
      eig: String(def.eig || ""), rang: 0, rolle: "" };
    /* Bett gibt es nur, wenn wirklich eines frei ist – und dann nach Alter. */
    bettenAuffuellen(s);
    /* Eingestellte Frauen fallen aus der gespeicherten Café-Auswahl; die
       nächste Kandidatin wird zufällig aus allen übrigen Frauen aufgefüllt. */
    if (s.welt && Array.isArray(s.welt.anwerbeCafe)) {
      s.welt.anwerbeCafe = s.welt.anwerbeCafe.filter(function (x) { return x !== id; });
    }
    var imHaus = !!s.charaktere[id].haus;
    firmenRufAendern(s, def.stufe >= 6 ? 2 : 1);
    chronik(s, "Eingestellt: " + def.name + " (" + def.rolle + ")" +
      (imHaus ? " – eigenes Bett" : " – erstmal Straße") + " −" + def.preis + " €", t);
    erfolgePruefen(s, t);
    return { ok: true, name: def.name, preis: def.preis, gage: def.gage, stunde: def.stunde,
      imHaus: imHaus, ruf: firmenRuf(s) };
  }

  /* Schwächste Kraft im Haus, die für eine bessere Neue auf die Straße
     wechseln würde. Nur bei vollem Haus und ohne laufenden Dreh. */
  function charakterTauschKandidat(s) {
    if (!s) return null;
    if (personalKapazitaet(s) > personalImHaus(s)) return null;
    var liste = charakterListe(s).filter(function (x) { return x.imHaus && !x.imDreh; });
    liste.sort(function (a, b) { return (a.stunde - b.stunde) || (a.def.name < b.def.name ? -1 : 1); });
    if (!liste.length) return null;
    var w = liste[0];
    return { id: w.def.id, name: w.def.name, stunde: w.stunde, raum: w.raum || "" };
  }

  /* Einstellen mit direktem Tausch: Die neue Kraft zieht in das Bett der
     schwächsten Person, die ab sofort auf der Straße arbeitet. Gibt es ein
     freies Bett, ist das ein normales Einstellen. */
  function charakterEinstellenMitTausch(s, id, jetzt) {
    var def = charakterDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (charakterHired(s, id)) return { ok: false, grund: "eingestellt", name: def.name };
    var hireFehlt = charakterHireFehlt(s, def);
    if (hireFehlt.length) return { ok: false, grund: "bedingung", fehlt: hireFehlt, name: def.name };
    if (personalKapazitaet(s) > personalImHaus(s)) return charakterEinstellen(s, id, jetzt);
    var alt = charakterTauschKandidat(s);
    if (!alt) return { ok: false, grund: "zimmer", name: def.name };
    if (alt.stunde >= def.stunde) return { ok: false, grund: "kein-besser", name: def.name, alt: alt.name };
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (s.geld + 1e-9 < def.preis) return { ok: false, grund: "geld", preis: def.preis, name: def.name };
    var raum = raumVonCharakter(s, alt.id) || alt.raum || freierRaum(s);
    s.geld -= def.preis;
    s.gesamtAusgaben += def.preis;
    var cAlt = s.charaktere[alt.id];
    cAlt.haus = false;
    cAlt.willStrasse = true;
    cAlt.raum = "";
    s.charaktere[id] = { lvl: 1, ups: {}, seit: t, haus: !!raum, willStrasse: false,
      raum: raum || "", eig: String(def.eig || ""), rang: 0, rolle: "" };
    if (!raum) bettenAuffuellen(s);
    if (s.welt && Array.isArray(s.welt.anwerbeCafe)) {
      s.welt.anwerbeCafe = s.welt.anwerbeCafe.filter(function (x) { return x !== id; });
    }
    var imHaus = !!s.charaktere[id].haus;
    firmenRufAendern(s, def.stufe >= 6 ? 2 : 1);
    chronik(s, "Eingestellt: " + def.name + " (" + def.rolle + ")" +
      (imHaus ? " – eigenes Bett" : " – erstmal Straße") + " −" + def.preis + " €", t);
    chronik(s, alt.name + " wechselt auf die Straße – " + def.name + " übernimmt " +
      (raumName(raum) || "das Bett") + ".", t, "personal");
    erfolgePruefen(s, t);
    return { ok: true, name: def.name, preis: def.preis, gage: def.gage, stunde: def.stunde,
      imHaus: imHaus, ruf: firmenRuf(s),
      ersetzt: { id: alt.id, name: alt.name, stunde: alt.stunde, raum: raum || "" } };
  }

  /* Anwerbung im Café und im Rotlichtviertel: dieselben Frauen wie im
     Personalmarkt (CHARAKTERE), keine neuen Personen. Eingestellte Frauen
     fallen ueberall aus dem Kandidatenpool; lehnt das Geld ab, bleibt die
     Kandidatin verfuegbar. Wer im aktuellen Gebäude noch nicht arbeiten
     kann, taucht auch nicht als Kandidatin auf. Bezahlt und eingetragen wird
     ueber die bestehende Personalverwaltung (charakterEinstellen). */
  function charakterAnwerbePool(s) {
    var liste = [];
    for (var i = 0; i < CHARAKTERE.length; i++) {
      var def = CHARAKTERE[i];
      if (def.g !== "w" || charakterHired(s, def.id)) continue;
      if (charakterHireFehlt(s, def).length) continue;
      liste.push(def);
    }
    liste.sort(function (a, b) { return (a.preis - b.preis) || (a.stufe - b.stufe) || (a.name < b.name ? -1 : 1); });
    return liste;
  }
  function charakterAnwerbeKandidaten(s, ort, ausser) {
    var pool = charakterAnwerbePool(s);
    if (ort === "cafe") {
      var w = s.welt && typeof s.welt === "object" ? s.welt : null;
      if (!w) { w = { anwerbeCafe: [] }; s.welt = w; }
      if (!Array.isArray(w.anwerbeCafe)) w.anwerbeCafe = [];
      var liste = [], gesehen = {}, j;
      for (j = 0; j < w.anwerbeCafe.length; j++) {
        var cid = w.anwerbeCafe[j], cdef = charakterDef(cid);
        if (!cdef || cdef.g !== "w" || gesehen[cid] || charakterHired(s, cid)) continue;
        if (charakterHireFehlt(s, cdef).length) continue;
        gesehen[cid] = true; liste.push(cdef);
        if (liste.length >= 3) break;
      }
      /* Frischer Stand: die drei günstigsten Frauen. Sobald eine davon
         eingestellt ist, wird frei zufällig aus allen übrigen Frauen
         aufgefüllt – so kommen auch neue Gesichter ins Café. */
      if (!w.anwerbeCafe.length) {
        for (j = 0; j < pool.length && liste.length < 3; j++) {
          if (gesehen[pool[j].id]) continue;
          gesehen[pool[j].id] = true; liste.push(pool[j]);
        }
      }
      if (liste.length < 3 && pool.length) {
        var uebrig = [];
        for (j = 0; j < pool.length; j++) if (!gesehen[pool[j].id]) uebrig.push(pool[j]);
        while (liste.length < 3 && uebrig.length) {
          var wahlIdx = Math.floor(Math.random() * uebrig.length);
          var wahlDef = uebrig.splice(wahlIdx, 1)[0];
          gesehen[wahlDef.id] = true; liste.push(wahlDef);
        }
      }
      w.anwerbeCafe = [];
      for (j = 0; j < liste.length; j++) w.anwerbeCafe.push(liste[j].id);
      return liste;
    }
    if (ort === "party") {
      if (!pool.length) return [];
      var wahl = pool;
      if (ausser && pool.length > 1) {
        wahl = [];
        for (var i = 0; i < pool.length; i++) if (pool[i].id !== ausser) wahl.push(pool[i]);
      }
      return [wahl[Math.floor(Math.random() * wahl.length)]];
    }
    return [];
  }
  function charakterAnwerben(s, id, ort, jetzt) {
    var def = charakterDef(id);
    if (!def || def.g !== "w") return { ok: false, grund: "unbekannt" };
    if (charakterHired(s, id)) return { ok: false, grund: "eingestellt", name: def.name };
    var r = charakterEinstellen(s, id, jetzt);
    if (r && r.ok) r.anwerbung = ort === "cafe" ? "cafe" : (ort === "party" ? "party" : "");
    return r;
  }

  /* Zimmer oder Straße: der Spieler entscheidet, ein Bett ist die Grenze.
     Optional darf mit raum ein bestimmter Raum gewählt werden (z. B.
     "zimmer-2" oder "standort-1"). Ohne Raumangabe wird der erste freie
     Raum genommen. Ein Umzug zwischen zwei Räumen ist erlaubt, sofern der
     Zielraum frei ist; im Dreh arbeitet niemand am Bett. */
  function charakterZuweisen(s, id, haus, jetzt, raum) {
    var def = charakterDef(id);
    if (!def) return { ok: false, grund: "unbekannt" };
    if (!charakterHired(s, id)) return { ok: false, grund: "kein-personal" };
    haus = !!haus;
    var stunde = charakterStunde(s, def);
    var c = s.charaktere[id];
    var ziel = typeof raum === "string" ? raum : "";
    var zielRaum = "";
    if (haus) {
      if (ziel) {
        var raeume = raumListe(s), gueltig = false, ri;
        for (ri = 0; ri < raeume.length; ri++) if (raeume[ri].id === ziel) { gueltig = true; break; }
        if (!gueltig) return { ok: false, grund: "raum", name: def.name };
        var belegtVon = raumBelegt(s, ziel);
        if (belegtVon && belegtVon !== id) {
          return { ok: false, grund: "raum-belegt", name: def.name, raum: ziel };
        }
      }
      if (c.haus && c.raum && (!ziel || c.raum === ziel)) {
        return { ok: true, unveraendert: true, haus: true, name: def.name, raum: c.raum, ertrag: stunde };
      }
      zielRaum = ziel || freierRaum(s);
      if ((!c.haus && personalImHaus(s) >= personalKapazitaet(s)) || !zielRaum) {
        return { ok: false, grund: "zimmer", name: def.name, plaetze: personalKapazitaet(s),
          preis: zimmerKosten(s) };
      }
    } else if (!c.haus && c.willStrasse) {
      return { ok: true, unveraendert: true, haus: false, name: def.name, raum: "",
        ertrag: runde(stunde * STRASSE_ANTEIL) };
    }
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var aufgefuellt = 0;
    if (haus) {
      c.haus = true;
      c.willStrasse = false;
      c.raum = zielRaum;
      chronik(s, def.name + " zieht in " + (raumName(zielRaum) || "ein Zimmer"), t);
    } else {
      c.haus = false;
      c.willStrasse = true;
      c.raum = "";
      /* Das frei gewordene Bett geht an die älteste wartende Person. */
      aufgefuellt = bettenAuffuellen(s);
      chronik(s, def.name + " arbeitet auf der Straße", t);
    }
    erfolgePruefen(s, t);
    return { ok: true, haus: haus, name: def.name, raum: c.raum || "", aufgefuellt: aufgefuellt,
      ertrag: haus ? stunde : runde(stunde * STRASSE_ANTEIL) };
  }

  function berndSpruch(s, nicht) {
    var pool = BERND_SPRUECHE;
    if (s && berndLeiter(s) && Math.random() < 0.4) pool = BERND_LEITER;
    else if (s && anlageGebaut(s, "filmstudio") && s.film && (s.film.archiv.length || s.film.produktionen.length) && Math.random() < 0.45) pool = BERND_FILM;
    else if (s && s.lager && ganz(s.lager.gleit) <= 0 && Math.random() < 0.65) pool = BERND_WENIG_GLEIT;
    else if (s && zahl(s.laune, 72) < 42 && Math.random() < 0.55) pool = BERND_GENERVT;
    else if (s && zahl(s.kundenzufriedenheit, 68) < 42 && Math.random() < 0.55) pool = BERND_KUNDEN;
    var idx = Math.floor(Math.random() * pool.length);
    if (nicht && pool.length > 1 && pool[idx] === nicht) idx = (idx + 1) % pool.length;
    return pool[idx];
  }

  function personalKosten(s, p, anzahl) {
    var n = ganz(s && s.personal && s.personal[p.id]);
    var preis = p.preis * Math.pow(p.wuchs, n);
    var einarbeitung = personalEinarbeitungKosten(s, p);
    var summe = 0;
    for (var i = 0; i < anzahl; i++) {
      summe += preis + einarbeitung;
      preis *= p.wuchs;
    }
    return runde(summe);
  }

  function maxPersonal(s, p) {
    var n = ganz(s && s.personal && s.personal[p.id]);
    var preis = p.preis * Math.pow(p.wuchs, n);
    var einarbeitung = personalEinarbeitungKosten(s, p);
    var summe = 0, k = 0;
    while (k < 100000 && runde(summe + preis + einarbeitung) <= s.geld + 1e-9) {
      summe += preis + einarbeitung;
      preis *= p.wuchs;
      k++;
    }
    return k;
  }

  function personalKaufen(s, id, anzahl, jetzt) {
    abrechnen(s, zahl(jetzt, Date.now()));
    var p = personalDef(id);
    if (!p) return { ok: false, grund: "unbekannt" };
    var fehlt = personalFehlt(s, p);
    if (fehlt.length) return { ok: false, grund: "bedingung", fehlt: fehlt, name: p.name };
    anzahl = Math.max(1, Math.floor(zahl(anzahl, 1)));
    var einarbeitung = personalEinarbeitungKosten(s, p);
    var preis = personalKosten(s, p, anzahl);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.personal[id] = ganz(s.personal[id]) + anzahl;
    erfolgePruefen(s, jetzt);
    return { ok: true, anzahl: anzahl, preis: preis, einarbeitung: einarbeitung };
  }

  function upgradeKaufen(s, id, jetzt) {
    abrechnen(s, zahl(jetzt, Date.now()));
    var u = upgradeDef(id);
    if (!u) return { ok: false, grund: "unbekannt" };
    if (s.upgrades[id]) return { ok: false, grund: "gekauft" };
    var fehlt = upgradeFehlt(s, u);
    if (fehlt.length) return { ok: false, grund: "bedingung", fehlt: fehlt, name: u.name };
    if (s.geld + 1e-9 < u.preis) return { ok: false, grund: "geld", preis: u.preis };
    s.geld -= u.preis;
    s.gesamtAusgaben += u.preis;
    s.upgrades[id] = true;
    erfolgePruefen(s, jetzt);
    return { ok: true, preis: u.preis };
  }

  function standortKosten(s) {
    return runde(5000 * Math.pow(2.5, ganz(s.standorte)));
  }

  function standortKaufen(s, jetzt) {
    abrechnen(s, zahl(jetzt, Date.now()));
    if (!anlageGebaut(s, "buero")) {
      return { ok: false, grund: "bedingung", fehlt: ["Büro eingerichtet"] };
    }
    var preis = standortKosten(s);
    if (s.geld + 1e-9 < preis) return { ok: false, grund: "geld", preis: preis };
    s.geld -= preis;
    s.gesamtAusgaben += preis;
    s.standorte = ganz(s.standorte) + 1;
    var aufgefuellt = bettenAuffuellen(s);
    erfolgePruefen(s, jetzt);
    return { ok: true, preis: preis, standorte: s.standorte, plaetze: personalKapazitaet(s),
      aufgefuellt: aufgefuellt };
  }

  /* Kompatibilität für alte Aufrufer: „Stufe“ ist jetzt das nächste Gebäude. */
  function naechsteStufe(s) {
    return gebaeudeNaechste(s);
  }

  function stufeKaufen(s, jetzt) {
    var r = gebaeudeKaufen(s, jetzt);
    if (r.ok) r.stufe = gebaeudeAktuell(s).stufe;
    return r;
  }

  function erfolgePruefen(s, jetzt) {
    var neu = [], i;
    for (i = 0; i < ERFOLGE.length; i++) {
      var a = ERFOLGE[i];
      if (s.erfolge[a.id]) continue;
      if (a.pruef(s)) {
        s.erfolge[a.id] = true;
        neu.push(a);
        chronik(s, "Erfolg: " + a.name, jetzt);
      }
    }
    chefFortschrittPruefen(s, jetzt);
    return neu;
  }

  function chronik(s, text, jetzt, art) {
    if (!s.chronik) s.chronik = [];
    var eintrag = { t: zahl(jetzt, Date.now()), text: String(text) };
    if (art) eintrag.art = String(art);
    s.chronik.unshift(eintrag);
    if (s.chronik.length > 40) s.chronik.length = 40;
    s.chronikNeu = begrenze(ganz(s.chronikNeu) + 1, 0, 99);
  }

  /* ------------------------------------------------- Ereignisse & Folgen
     Eine Wirkung ist ein Bündel aus Geld, Laune, Kundschaft, Ruf, Lager,
     Produktbestand, Kondomen und einer zeitweiligen Werbewelle für die
     Lizenzeinnahmen. Alles davon landet im selben Spielstand – keine
     Nebenwirtschaft, keine zweite Kasse. */
  function ereignisDef(id) {
    for (var i = 0; i < EREIGNISSE.length; i++) {
      if (EREIGNISSE[i] && EREIGNISSE[i].id === id) return EREIGNISSE[i];
    }
    return null;
  }

  function filmKritik(qualitaet) {
    var q = begrenze(ganz(qualitaet), 0, FILM_MAX_QUALITAET), stufe = KRITIKEN[0];
    for (var i = 0; i < KRITIKEN.length; i++) if (q >= KRITIKEN[i].ab) stufe = KRITIKEN[i];
    var liste = stufe.texte;
    return liste[Math.floor(Math.random() * liste.length)];
  }

  function textMit(s, text) {
    var roh = String(text || "");
    if (roh.indexOf("{kollege}") < 0) return roh;
    var liste = charakterListe(s), name = "Bernd";
    if (liste.length) name = liste[Math.floor(Math.random() * liste.length)].def.name;
    return roh.split("{kollege}").join(name);
  }

  function wirkungAnwenden(s, w, jetzt) {
    var t = zahl(jetzt, Date.now()), teile = [], geld = 0, i;
    if (!w) return { geld: 0, teile: teile };
    var pbEvent = produktBoni(s, t).event + personalBoni(s).event;
    if (w.geldStunden) {
      var stundenGeld = runde(werte(s).proStunde * zahl(w.geldStunden, 0));
      if (stundenGeld > 0) stundenGeld = runde(stundenGeld * (1 + pbEvent));
      geld += stundenGeld;
    }
    if (w.geld) {
      var direktGeld = runde(zahl(w.geld, 0));
      if (direktGeld > 0) direktGeld = runde(direktGeld * (1 + pbEvent));
      geld += direktGeld;
    }
    if (geld < 0) geld = -Math.min(-geld, Math.max(0, zahl(s.geld, 0)));
    if (geld) {
      s.geld = Math.max(0, zahl(s.geld, 0) + geld);
      if (geld > 0) s.gesamtEinnahmen += geld;
      else s.gesamtAusgaben += -geld;
      teile.push((geld > 0 ? "+" : "−") + formatGeld(Math.abs(geld)));
    }
    if (w.laune) {
      var lAlt = begrenze(zahl(s.laune, 72), 0, 100);
      s.laune = begrenze(lAlt + zahl(w.laune, 0), 0, 100);
      if (s.laune !== lAlt) teile.push("Laune " + (s.laune > lAlt ? "+" : "−") + Math.abs(Math.round(s.laune - lAlt)));
    }
    if (w.kunden) {
      var kAlt = begrenze(zahl(s.kundenzufriedenheit, 68), 0, 100);
      s.kundenzufriedenheit = begrenze(kAlt + zahl(w.kunden, 0), 0, 100);
      if (s.kundenzufriedenheit !== kAlt) teile.push("Kunden " + (s.kundenzufriedenheit > kAlt ? "+" : "−") +
        Math.abs(Math.round(s.kundenzufriedenheit - kAlt)));
    }
    if (w.ruf) {
      var rAlt = firmenRuf(s);
      firmenRufAendern(s, w.ruf);
      var rDelta = Math.round(firmenRuf(s) - rAlt);
      if (rDelta) teile.push("Ruf " + (rDelta > 0 ? "+" : "−") + Math.abs(rDelta));
    }
    if (w.lager) {
      if (!s.lager) s.lager = {};
      for (var id in w.lager) {
        if (!Object.prototype.hasOwnProperty.call(w.lager, id)) continue;
        var def = lagerDef(id);
        if (!def) continue;
        var alt = ganz(s.lager[id]);
        var neu = Math.max(0, Math.min(lagerMax(s), alt + zahl(w.lager[id], 0)));
        s.lager[id] = neu;
        if (neu !== alt) teile.push(def.name + " " + (neu > alt ? "+" : "−") + Math.abs(neu - alt));
      }
    }
    if (w.bestand) {
      if (!s.sortiment) s.sortiment = {};
      for (var pid in w.bestand) {
        if (!Object.prototype.hasOwnProperty.call(w.bestand, pid)) continue;
        var pdef = sortimentDef(pid);
        if (!pdef) continue;
        var pAlt = ganz(s.sortiment[pid]);
        var pNeu = Math.max(0, Math.min(produktMax(pdef), pAlt + zahl(w.bestand[pid], 0)));
        s.sortiment[pid] = pNeu;
        if (pNeu !== pAlt) teile.push(pdef.name + " " + (pNeu > pAlt ? "+" : "−") + Math.abs(pNeu - pAlt));
      }
    }
    if (w.kondome) {
      var kdAlt = ganz(s.kondome);
      s.kondome = Math.max(0, kdAlt + zahl(w.kondome, 0));
      if (s.kondome !== kdAlt) teile.push("Kondome " + (s.kondome > kdAlt ? "+" : "−") + Math.abs(s.kondome - kdAlt));
    }
    if (w.schwarz && s.schwarz) {
      if (!s.schwarz.bestand) s.schwarz.bestand = {};
      for (var swId in w.schwarz) {
        if (!Object.prototype.hasOwnProperty.call(w.schwarz, swId)) continue;
        var swDef = schwarzDef(swId);
        if (!swDef) continue;
        var swAlt = schwarzBestand(s, swId);
        var swNeu = begrenze(swAlt + Math.floor(zahl(w.schwarz[swId], 0)), 0, schwarzLagerMax(s));
        s.schwarz.bestand[swId] = swNeu;
        if (swNeu !== swAlt) teile.push(swDef.name + " " + (swNeu > swAlt ? "+" : "−") +
          Math.abs(swNeu - swAlt));
      }
    }
    if (w.schwarzVerlust) {
      var weg = Math.max(0, ganz(w.schwarzVerlust)), verloren = 0;
      while (weg > 0) {
        var swZiel = null, swBest = 0;
        for (var sv = 0; sv < SCHWARZ.length; sv++) {
          var swP = SCHWARZ[sv], swB = schwarzBestand(s, swP.id);
          if (swB > swBest) { swBest = swB; swZiel = swP; }
        }
        if (!swZiel) break;
        if (!s.schwarz.bestand) s.schwarz.bestand = {};
        s.schwarz.bestand[swZiel.id] = schwarzBestand(s, swZiel.id) - 1;
        weg--;
        verloren++;
      }
      if (verloren) teile.push("Schwarzware −" + verloren);
    }
    if (w.einfluss) {
      var eiAlt = einfluss(s);
      s.einfluss = begrenze(eiAlt + Math.floor(zahl(w.einfluss, 0)), 0, 100);
      if (s.einfluss !== eiAlt) teile.push("Einfluss " + (s.einfluss > eiAlt ? "+" : "−") + Math.abs(s.einfluss - eiAlt));
    }
    if (w.schrecken) {
      var scAlt = schrecken(s);
      s.schrecken = begrenze(scAlt + Math.floor(zahl(w.schrecken, 0)), 0, 100);
      if (s.schrecken !== scAlt) teile.push("Schrecken " + (s.schrecken > scAlt ? "+" : "−") + Math.abs(s.schrecken - scAlt));
    }
    if (w.schwarzOmi === "dulden" || w.schwarzOmi === "verbieten") {
      s.schwarzOmi = w.schwarzOmi;
      teile.push(w.schwarzOmi === "dulden" ? "Omi duldet es" : "Omi verbietet es");
    }
    if (w.filmSchub && s.film) {
      var faktor = begrenze(zahl(w.filmSchub.faktor, 1), 1, 3);
      var minuten = begrenze(zahl(w.filmSchub.minuten, 10), 1, 240);
      if (faktor > 1) {
        s.film.schub = { faktor: faktor, bis: t + minuten * 60000 };
        teile.push("Werbewelle +" + Math.round((faktor - 1) * 100) + " % für " + minuten + " min");
      }
    }
    /* Dauerhafte Entscheidung: gilt ab jetzt für alle künftigen Spielstände. */
    if (typeof w.flag === "string" && /^[a-z0-9_-]{1,40}$/.test(w.flag)) {
      if (!s.welt) s.welt = neuerWeltStand();
      if (!s.welt.flags) s.welt.flags = {};
      if (!s.welt.flags[w.flag]) {
        s.welt.flags[w.flag] = true;
        teile.push("dauerhaft");
      }
    }
    return { geld: geld, teile: teile };
  }

  function ereignisWaehlen(s, mitWahl, zweiter) {
    var liste = [], gesamt = 0, i;
    for (i = 0; i < EREIGNISSE.length; i++) {
      var d = EREIGNISSE[i];
      if (!d || gebaeudeIndex(s) < Math.max(0, zahl(d.ab, 1) - 2)) continue;
      if (!!d.wahl !== !!mitWahl) continue;
      if (d.art === "film" && !(s.film && (s.film.archiv.length || s.film.produktionen.length))) continue;
      /* Manche Ereignisse gehören bestimmten Leuten im Haus. */
      if (d.braucht) {
        var fehltWer = false;
        for (var bi = 0; bi < d.braucht.length; bi++) {
          if (!charakterHired(s, d.braucht[bi])) fehltWer = true;
        }
        if (fehltWer) continue;
      }
      if (d.brauchtRang && karriereRang(s, d.brauchtRang.id) < zahl(d.brauchtRang.rang, 3)) continue;
      if (d.brauchtBernd && !berndLeiter(s)) continue;
      if (d.brauchtChef && chefRang(s) < zahl(d.brauchtChef, 1)) continue;
      if (d.brauchtEinfluss && einfluss(s) < zahl(d.brauchtEinfluss, 20)) continue;
      if (d.brauchtSchwarz) {
        if (!schwarzAktiv(s)) continue;
        if (Date.now() < zahl(s.schwarzNaechstes, 0)) continue;
        /* Alltagsvorfälle nur nach Maß des Risikos, Chefsachen immer. */
        if (!d.wahl && Math.random() > schwarzRisiko(s) * 1.6) continue;
      }
      if (s.ereignisGesehen && s.ereignisGesehen.indexOf(d.id) >= 0) continue;
      var g = 1;
      if (zahl(d.ab, 1) === s.stufe) g += 1.5;
      if (d.selten) g *= 0.4;
      if (d.art === "laden" && sexshopBesitz(s)) g *= 1.25;
      if (d.art === "film" && filmBereitInfo(s).bereit) g *= 1.25;
      if (d.art === "schwarz") g *= 0.9;
      liste.push({ def: d, g: g });
      gesamt += g;
    }
    if (!liste.length) {
      if (zweiter) return null;
      s.ereignisGesehen = [];
      return ereignisWaehlen(s, mitWahl, true);
    }
    var wahl = Math.random() * gesamt, treffer = liste[0].def;
    for (i = 0; i < liste.length; i++) {
      wahl -= liste[i].g;
      if (wahl <= 0) { treffer = liste[i].def; break; }
    }
    return treffer;
  }

  function entscheidungStellen(s, def, jetzt) {
    var t = zahl(jetzt, Date.now());
    s.entscheidung = { id: def.id, seit: t };
    if (!s.ereignisGesehen) s.ereignisGesehen = [];
    s.ereignisGesehen.push(def.id);
    if (s.ereignisGesehen.length > 18) s.ereignisGesehen.shift();
    chronik(s, "Chefsache: " + def.wahl.frage, t, "chef");
  }

  function entscheidungAktiv(s) {
    if (!s || !s.entscheidung) return null;
    var def = ereignisDef(s.entscheidung.id);
    if (!def || !def.wahl) { s.entscheidung = null; return null; }
    var optionen = [], i;
    for (i = 0; i < def.wahl.optionen.length; i++) {
      var o = def.wahl.optionen[i];
      if (!o) continue;
      optionen.push({
        text: String(o.text || "Entscheiden"),
        kosten: Math.max(0, zahl(o.kosten, 0)),
        folge: String(o.folge || "")
      });
    }
    return {
      id: def.id, art: def.art || "", text: String(def.text || ""),
      frage: String(def.wahl.frage || "Wie entscheiden?"), optionen: optionen
    };
  }

  function entscheidungWaehlen(s, index, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    var def = s.entscheidung ? ereignisDef(s.entscheidung.id) : null;
    if (!def || !def.wahl) return { ok: false, grund: "keine" };
    var idx = ganz(index);
    var opt = def.wahl.optionen[idx];
    if (!opt) return { ok: false, grund: "keine" };
    var kosten = Math.max(0, runde(zahl(opt.kosten, 0) * (1 - chefBoni(s).entscheidung)));
    if (kosten > s.geld + 1e-9) return { ok: false, grund: "geld", preis: kosten };
    if (kosten) {
      s.geld -= kosten;
      s.gesamtAusgaben += kosten;
    }
    /* Die Wirkung darf direkt an der Möglichkeit stehen oder in "wirkung". */
    var wirk = {
      geld: opt.geld, geldStunden: opt.geldStunden, laune: opt.laune, kunden: opt.kunden,
      ruf: opt.ruf, lager: opt.lager, bestand: opt.bestand, kondome: opt.kondome,
      filmSchub: opt.filmSchub, flag: opt.flag
    };
    var ow = opt.wirkung || {};
    for (var wk in ow) if (Object.prototype.hasOwnProperty.call(ow, wk)) wirk[wk] = ow[wk];
    var r = wirkungAnwenden(s, wirk, t);
    var teile = r.teile.slice();
    if (kosten) teile.unshift("Kosten " + formatGeld(kosten));
    var text = String(opt.folge || "Entschieden.");
    if (teile.length) text += " (" + teile.join(" · ") + ")";
    s.entscheidung = null;
    s.naechsteEntscheidung = t + 150000 + Math.random() * 150000;
    chronik(s, text, t, "chef");
    erfolgePruefen(s, t);
    return { ok: true, text: text, kosten: kosten, geld: r.geld };
  }

  function meldung(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    if (t < zahl(s.naechsteMeldung, 0)) return null;
    s.naechsteMeldung = t + (55000 + Math.random() * 75000);
    var liste = [], i;
    for (i = 0; i < MELDUNGEN.length; i++) {
      var m = MELDUNGEN[i];
      if (gebaeudeIndex(s) < Math.max(0, zahl(m.ab, 1) - 2)) continue;
      if (s.meldungGesehen && s.meldungGesehen.indexOf(m.id) >= 0) continue;
      liste.push(m);
    }
    if (!liste.length) { s.meldungGesehen = []; return null; }
    var treffer = liste[Math.floor(Math.random() * liste.length)];
    if (!s.meldungGesehen) s.meldungGesehen = [];
    s.meldungGesehen.push(treffer.id);
    if (s.meldungGesehen.length > 24) s.meldungGesehen.shift();
    var text = textMit(s, treffer.text);
    chronik(s, text, t, "meldung");
    return { text: text, art: "meldung" };
  }

  function ereignis(s, jetzt) {
    var t = zahl(jetzt, Date.now());
    abrechnen(s, t);
    if (t < zahl(s.naechstesEreignis, 0)) return null;
    s.naechstesEreignis = t + (90000 + Math.random() * 110000);
    var pers = personalBoni(s);
    if (!s.wunsch && Math.random() < Math.min(0.55, 0.28 + pers.wunschChance)) {
      var neuerWunsch = kundenwunsch(s, t);
      if (neuerWunsch) return neuerWunsch;
    }
    /* Entscheidungen nur, wenn keine offen ist – und nie im Minutentakt. */
    var darfEntscheiden = !s.entscheidung && t >= zahl(s.naechsteEntscheidung, 0);
    var roh = ereignisWaehlen(s, darfEntscheiden);
    /* Keine passende Chefsache mehr in dieser Stufe? Dann eben Alltag. */
    if (!roh && darfEntscheiden) roh = ereignisWaehlen(s, false);
    if (!roh) return null;
    if (roh.wahl) {
      if (roh.art === "schwarz") s.schwarzNaechstes = t + 300000;
      entscheidungStellen(s, roh, t);
      return { text: textMit(s, roh.text), entscheidung: true, art: roh.art || "" };
    }
    if (!s.ereignisGesehen) s.ereignisGesehen = [];
    s.ereignisGesehen.push(roh.id);
    if (s.ereignisGesehen.length > 18) s.ereignisGesehen.shift();
    var r = wirkungAnwenden(s, roh, t);
    if (roh.art === "schwarz") s.schwarzNaechstes = t + 240000 + Math.random() * 300000;
    var text = textMit(s, roh.text);
    if (r.teile.length) text += " (" + r.teile.join(" · ") + ")";
    chronik(s, text, t, roh.art || "ereignis");
    erfolgePruefen(s, t);
    return {
      text: text, geld: r.geld > 0 ? r.geld : 0,
      art: roh.art || "", selten: !!roh.selten
    };
  }
  /* ---------------------------------------------------------------- Speichern */
  function speicherText(s) {
    return JSON.stringify({
      v: VERSION,
      geld: runde(zahl(s.geld, 0)),
      gesamtEinnahmen: runde(zahl(s.gesamtEinnahmen, 0)),
      gesamtAusgaben: runde(zahl(s.gesamtAusgaben, 0)),
      personal: s.personal,
      charaktere: charakterSpeicher(s),
      portraits: s.portraits,
      ruf: firmenRuf(s),
      zimmer: Math.max(0, ganz(s.zimmer)),
      gebaeude: gebaeudeAktuell(s).id,
      anlagen: s.anlagen || {},
      hausRaeume: hausRaeumeSauber(s),
      personalLevel: s.personalLevel,
      personalUpgrades: s.personalUpgrades,
      upgrades: s.upgrades,
      erfolge: s.erfolge,
      kondome: s.kondome,
      kondomeGekauft: s.kondomeGekauft,
      lager: s.lager,
      sortiment: s.sortiment,
      fachAusbau: Math.max(0, ganz(s.fachAusbau)),
      verkauft: s.verkauft,
      ladenEinnahmen: runde(zahl(s.ladenEinnahmen, 0)),
      neuheitBis: s.neuheitBis,
      lieferungen: s.lieferungen,
      laune: runde(zahl(s.laune, 72)),
      kundenzufriedenheit: runde(zahl(s.kundenzufriedenheit, 68)),
      wunsch: s.wunsch,
      stammkunden: s.stammkunden,
      stammpunkte: s.stammpunkte,
      abend: s.abend,
      abendGunst: s.abendGunst,
      film: filmSpeicher(s),
      studioAuftraege: studioSpeicher(s),
      filmErfahrung: s.filmErfahrung,
      stufe: gebaeudeAktuell(s).stufe,
      standorte: s.standorte,
      klicks: s.klicks,
      gespielt: runde(zahl(s.gespielt, 0)),
      bereit: s.bereit,
      letzte: s.letzte,
      start: s.start,
      pausiert: !!s.pausiert,
      berndRang: ganz(s.berndRang),
      sexshopBesitz: sexshopBesitz(s),
      chefRang: chefRang(s),
      schwarzStufe: schwarzStufe(s),
      schwarz: s.schwarz || { bestand: {}, lieferungen: {}, rest: 0 },
      schwarzOmi: s.schwarzOmi === "dulden" || s.schwarzOmi === "verbieten" ? s.schwarzOmi : "",
      schwarzAlarm: schwarzAlarm(s),
      schwarzNaechstes: zahl(s.schwarzNaechstes, 0),
      schwarzEinnahmen: runde(zahl(s.schwarzEinnahmen, 0)),
      einfluss: einfluss(s),
      schrecken: schrecken(s),
      szeneKontakte: szeneKontakte(s),
      szeneKritiker: szeneKritiker(s),
      szeneBiker: szeneBiker(s),
      szeneBuffs: s.szeneBuffs || [],
      szeneBis: s.szeneBis || {},
      naechstesEreignis: s.naechstesEreignis,
      naechsteMeldung: s.naechsteMeldung,
      naechsteEntscheidung: s.naechsteEntscheidung,
      entscheidung: s.entscheidung,
      ereignisGesehen: s.ereignisGesehen,
      meldungGesehen: s.meldungGesehen,
      chronikNeu: s.chronikNeu,
      chronik: s.chronik,
      auftraege: auftragSpeicher(s.auftraege),
      welt: weltStandSauber(s.welt)
    });
  }

  function laden(roh) {
    var jetzt = Date.now();
    var s = neuerStand(jetzt);
    if (!roh) return s;
    var o;
    try { o = typeof roh === "string" ? JSON.parse(roh) : roh; } catch (fehler) { return s; }
    if (!o || typeof o !== "object") return s;
    var versionAlt = zahl(o.v, 1);

    s.geld = Math.max(0, zahl(o.geld, 0));
    s.gesamtEinnahmen = Math.max(0, zahl(o.gesamtEinnahmen, 0));
    s.gesamtAusgaben = Math.max(0, zahl(o.gesamtAusgaben, 0));
    s.kondome = ganz(o.kondome);
    s.kondomeGekauft = ganz(o.kondomeGekauft);
    s.laune = begrenze(typeof o.laune === "number" ? o.laune : 72, 0, 100);
    s.kundenzufriedenheit = begrenze(typeof o.kundenzufriedenheit === "number" ? o.kundenzufriedenheit : 68, 0, 100);
    s.wunsch = null;
    if (o.wunsch && typeof o.wunsch.id === "string" && sortimentDef(o.wunsch.id)) {
      s.wunsch = { id: o.wunsch.id };
      if (typeof o.wunsch.partnerId === "string" && sortimentDef(o.wunsch.partnerId)) s.wunsch.partnerId = o.wunsch.partnerId;
      if (typeof o.wunsch.set === "string" && setDef(o.wunsch.set)) s.wunsch.set = o.wunsch.set;
    }
    s.stammkunden = [];
    if (Array.isArray(o.stammkunden)) {
      var stammNamen = {};
      for (var ki = 0; ki < o.stammkunden.length && s.stammkunden.length < STAMMKUNDEN_MAX; ki++) {
        var kd = o.stammkunden[ki];
        if (!kd || typeof kd.name !== "string" || !kd.name || stammNamen[kd.name]) continue;
        stammNamen[kd.name] = true;
        s.stammkunden.push({
          name: kd.name.slice(0, 40),
          kategorie: SORTIMENT_KATEGORIEN.indexOf(kd.kategorie) >= 0 ? kd.kategorie : "",
          besuche: ganz(kd.besuche),
          seit: zahl(kd.seit, jetzt)
        });
      }
    }
    s.stammpunkte = begrenze(ganz(o.stammpunkte), 0, STAMM_PUNKTE_PRO_KUNDE - 1);
    for (var li = 0; li < LAGER.length; li++) {
      var lid = LAGER[li].id;
      /* Überbestand aus alten Ereignisständen beim Laden nicht vernichten; neue Ware bleibt am Regalmaximum. */
      s.lager[lid] = begrenze(o.lager && typeof o.lager[lid] === "number" ? o.lager[lid] : s.lager[lid], 0, 9999);
    }
    s.sortiment = {};
    for (var si = 0; si < SORTIMENT.length; si++) {
      var sd = SORTIMENT[si];
      var sb = o.sortiment && typeof o.sortiment[sd.id] === "number" ? o.sortiment[sd.id] : 0;
      /* Alte Ereignisstände können über dem Einkaufsmaximum liegen; nicht beim Laden wegwerfen. */
      s.sortiment[sd.id] = begrenze(sb, 0, 9999);
    }
    s.fachAusbau = begrenze(ganz(o.fachAusbau), 0, 9999);
    s.verkauft = {};
    if (o.verkauft && typeof o.verkauft === "object") {
      for (var vk = 0; vk < SORTIMENT.length; vk++) {
        var vkid = SORTIMENT[vk].id;
        if (typeof o.verkauft[vkid] === "number") s.verkauft[vkid] = Math.max(0, ganz(o.verkauft[vkid]));
      }
    }
    s.ladenEinnahmen = Math.max(0, zahl(o.ladenEinnahmen, 0));
    s.neuheitBis = {};
    if (o.neuheitBis && typeof o.neuheitBis === "object") {
      for (var ni = 0; ni < SORTIMENT.length; ni++) {
        var nid = SORTIMENT[ni].id;
        if (typeof o.neuheitBis[nid] === "number") s.neuheitBis[nid] = Math.max(0, o.neuheitBis[nid]);
      }
    }
    s.lieferungen = {};
    if (o.lieferungen && typeof o.lieferungen === "object") {
      for (var fi = 0; fi < SORTIMENT.length; fi++) {
        var fid = SORTIMENT[fi].id;
        if (typeof o.lieferungen[fid] === "number") s.lieferungen[fid] = Math.max(0, o.lieferungen[fid]);
      }
    }
    s.klicks = ganz(o.klicks);
    s.gespielt = Math.max(0, zahl(o.gespielt, 0));
    /* Gebäude und Funktionsräume: Neue Stände tragen sie direkt, alte Stände
       werden über ihre bisherige Stufe und ihre tatsächlich vorhandenen
       Funktionen zugeordnet. Nichts Vorhandenes geht verloren. */
    if (o.gebaeude === "" || o.gebaeude === "strasse") {
      s.gebaeude = "";
      s.stufe = 1;
    } else if (typeof o.gebaeude === "string" && gebaeudeDef(o.gebaeude)) {
      s.gebaeude = o.gebaeude;
      s.stufe = gebaeudeDef(s.gebaeude).stufe;
    } else {
      s.gebaeude = gebaeudeIdAusStufe(o.stufe);
      s.stufe = gebaeudeDef(s.gebaeude).stufe;
    }
    s.anlagen = { buero: false, fotostudio: false, filmstudio: false, gastraum: false, hotel: false };
    if (o.anlagen && typeof o.anlagen === "object") {
      for (var ai = 0; ai < ANLAGEN.length; ai++) {
        if (o.anlagen[ANLAGEN[ai].id] === true) s.anlagen[ANLAGEN[ai].id] = true;
      }
    }
    s.hausRaeume = neueHausRaeume();
    if (o.hausRaeume && typeof o.hausRaeume === "object") {
      for (var hri = 0; hri < HAUS_RAEUME.length; hri++) {
        if (o.hausRaeume[HAUS_RAEUME[hri].id] === true) s.hausRaeume[HAUS_RAEUME[hri].id] = true;
      }
    }
    s.standorte = ganz(o.standorte);
    s.start = zahl(o.start, jetzt);
    s.letzte = zahl(o.letzte, jetzt);
    s.pausiert = o.pausiert === true;
    s.berndRang = begrenze(ganz(o.berndRang), 0, 1);
    /* Alte Stände, die den Laden schon betrieben haben, behalten ihn.
       Neue Stände starten ohne Besitz; die Übernahme läuft über Bernd. */
    if (o.sexshopBesitz === true || o.sexshopBesitz === false) {
      s.sexshopBesitz = o.sexshopBesitz;
    } else {
      s.sexshopBesitz = s.berndRang >= 1 || s.stufe >= 3 || zahl(o.ladenEinnahmen, 0) > 0;
      if (!s.sexshopBesitz) {
        for (var sbi = 0; sbi < SORTIMENT.length; sbi++) {
          if (s.sortiment[SORTIMENT[sbi].id] > 0) { s.sexshopBesitz = true; break; }
        }
      }
    }
    /* Der bisherige Rang bleibt erhalten; XP gibt es nicht mehr. */
    s.chefRang = begrenze(ganz(o.chefRang), 0, CHEF.length - 1);
    /* Alte Sexshop-, Schwarzmarkt- oder Bernd-Stände hatten faktisch ein Büro. */
    if (s.sexshopBesitz || s.berndRang >= 1 || ganz(o.schwarzStufe) >= 1) s.anlagen.buero = true;
    s.naechstesEreignis = zahl(o.naechstesEreignis, jetzt + 120000);
    s.naechsteMeldung = zahl(o.naechsteMeldung, jetzt + 45000);
    s.naechsteEntscheidung = zahl(o.naechsteEntscheidung, jetzt + 150000);
    s.chronikNeu = begrenze(ganz(o.chronikNeu), 0, 99);
    s.entscheidung = null;
    if (o.entscheidung && typeof o.entscheidung.id === "string") {
      var entDef = ereignisDef(o.entscheidung.id);
      if (entDef && entDef.wahl) s.entscheidung = { id: entDef.id, seit: zahl(o.entscheidung.seit, jetzt) };
    }
    s.ereignisGesehen = [];
    if (Array.isArray(o.ereignisGesehen)) {
      for (var eg = 0; eg < o.ereignisGesehen.length && s.ereignisGesehen.length < 18; eg++) {
        if (typeof o.ereignisGesehen[eg] === "string") s.ereignisGesehen.push(o.ereignisGesehen[eg].slice(0, 20));
      }
    }
    s.meldungGesehen = [];
    if (Array.isArray(o.meldungGesehen)) {
      for (var mg = 0; mg < o.meldungGesehen.length && s.meldungGesehen.length < 24; mg++) {
        if (typeof o.meldungGesehen[mg] === "string") s.meldungGesehen.push(o.meldungGesehen[mg].slice(0, 20));
      }
    }
    s.bereit = {
      hand: zahl(o.bereit && o.bereit.hand, 0),
      extra: zahl(o.bereit && o.bereit.extra, 0)
    };
    for (var i = 0; i < PERSONAL.length; i++) {
      var id = PERSONAL[i].id;
      s.personal[id] = ganz(o.personal && o.personal[id]);
      // Ausbildung ohne Kopf ist kein gültiger Zustand: Sie würde beim ersten
      // Einstellen sonst gratis mitkommen.
      if (s.personal[id] < 1) continue;
      var lvlRoh = o.personalLevel && o.personalLevel[id];
      s.personalLevel[id] = personalLevelSauber(lvlRoh);
      s.personalUpgrades[id] = {};
      var pDefs = personalUpgradeDefs(PERSONAL[i]);
      var upRoh = o.personalUpgrades && o.personalUpgrades[id];
      for (var ui = 0; ui < pDefs.length; ui++) {
        if (upRoh && upRoh[pDefs[ui].id] && s.personalLevel[id] >= pDefs[ui].ab) {
          s.personalUpgrades[id][pDefs[ui].id] = true;
        }
      }
    }
    for (i = 0; i < UPGRADES.length; i++) {
      var uid = UPGRADES[i].id;
      if (o.upgrades && o.upgrades[uid]) s.upgrades[uid] = true;
    }
    /* Vorhandene Ausstattung setzt die passenden Räume voraus. */
    if (s.upgrades.buchhaltung) s.anlagen.buero = true;
    if (s.upgrades.vip || s.upgrades.lounge) s.anlagen.gastraum = true;
    if (s.upgrades.waescherei || s.upgrades.chauffeur) s.anlagen.hotel = true;
    if (s.upgrades["studio-kamera"] || s.upgrades["studio-licht"]) s.anlagen.fotostudio = true;
    if (s.upgrades["studio-kulisse"] || s.upgrades["studio-schnitt"] || s.upgrades["studio-werbung"]) {
      s.anlagen.fotostudio = true;
      s.anlagen.filmstudio = true;
    }
    for (i = 0; i < ERFOLGE.length; i++) {
      var aid = ERFOLGE[i].id;
      if (o.erfolge && o.erfolge[aid]) s.erfolge[aid] = true;
    }
    if (Array.isArray(o.chronik)) {
      for (i = 0; i < o.chronik.length && i < 40; i++) {
        var z = o.chronik[i];
        if (z && typeof z.text === "string") {
          var eintrag = { t: zahl(z.t, jetzt), text: z.text.slice(0, 300) };
          if (typeof z.art === "string" && z.art) eintrag.art = z.art.slice(0, 20);
          s.chronik.push(eintrag);
        }
      }
    }
    /* ROSA Pictures: alte Spielstände starten mit leerer Abteilung; Filme aus
       der ersten Fassung werden als Lizenz übernommen. */
    s.film = filmNeuerStand();
    var filmRoh = o.film && typeof o.film === "object" ? o.film : null;
    /* Gemeinsamer Ruf, Zimmer und Charaktere. Alte Stände bringen den Ruf aus
       dem Filmmodul mit; ohne Angabe bleibt es bei 50. */
    s.ruf = begrenze(zahl(o.ruf, filmRoh && typeof filmRoh.ruf === "number" ? filmRoh.ruf : 50), 0, 100);
    /* Neue Spiele starten ohne Zimmer. Alte Stände behalten ihren Bestand:
       vor dem Umbau gab es zwei Betten ohne eigene Zimmer (v1), die alten
       Straßenstände davor gar kein Feld. */
    if (versionAlt >= 5) {
      /* Neue Stände beginnen auf der Straße und dürfen wirklich 0 Zimmer haben. */
      s.zimmer = typeof o.zimmer === "number" ? Math.max(0, ganz(o.zimmer)) : 0;
    } else {
      s.zimmer = typeof o.zimmer === "number" ? Math.max(0, ganz(o.zimmer)) : 2;
      if (typeof o.zimmer === "number" && versionAlt < 2) s.zimmer += 2;
      /* Alte Stände behalten ihren bisherigen Mindestbestand von zwei Zimmern. */
      if (s.zimmer < 2) s.zimmer = 2;
    }
    s.charaktere = {};
    if (o.charaktere && typeof o.charaktere === "object") {
      for (var chId in o.charaktere) {
        if (!charakterDef(chId)) continue;
        var chRoh = o.charaktere[chId];
        if (!chRoh || typeof chRoh !== "object") continue;
        var chDef = charakterDef(chId);
        s.charaktere[chId] = {
          lvl: begrenze(ganz(chRoh.lvl), 1, CHARAKTERE_MAX), ups: {}, seit: zahl(chRoh.seit, jetzt),
          haus: chRoh.haus === true, willStrasse: chRoh.willStrasse === true,
          raum: chRoh.haus === true && typeof chRoh.raum === "string" ? chRoh.raum.slice(0, 24) : "",
          eig: typeof chRoh.eig === "string" && chRoh.eig ? chRoh.eig.slice(0, 24) : String(chDef.eig || ""),
          rang: begrenze(ganz(chRoh.rang), 0, KARRIERE.length - 1),
          rolle: typeof chRoh.rolle === "string" && chRoh.rolle === chId && ROLLEN[chId] ? chId : ""
        };
        for (var cu = 0; cu < CHARAKTER_UPGRADES.length; cu++) {
          if (chRoh.ups && chRoh.ups[CHARAKTER_UPGRADES[cu].id]) s.charaktere[chId].ups[CHARAKTER_UPGRADES[cu].id] = true;
        }
      }
    }
    if (o.portraits && typeof o.portraits === "object") {
      for (var pvId in o.portraits) {
        var pvDef = charakterDef(pvId);
        if (pvDef && portraitErlaubt(pvDef, o.portraits[pvId])) s.portraits[pvId] = o.portraits[pvId];
      }
    }
    /* Feste Porträts neuer Charaktere gelten auch in alten Spielständen. */
    for (var pn = 0; pn < CHARAKTERE.length; pn++) {
      if (CHARAKTERE[pn].portrait) s.portraits[CHARAKTERE[pn].id] = CHARAKTERE[pn].portrait;
    }
    /* Alte Stände ohne Bett-Flag: die zuerst Eingestellten passen ins Haus,
       der Rest arbeitet auf der Straße – nichts geht verloren. */
    var chId2;
    for (chId2 in s.charaktere) {
      if (o.charaktere[chId2] && typeof o.charaktere[chId2].haus === "boolean") continue;
      s.charaktere[chId2].haus = false;
      s.charaktere[chId2].willStrasse = false;
    }
    bettenAuffuellen(s);
    raumNormalisieren(s);

    s.filmErfahrung = {};
    if (o.filmErfahrung && typeof o.filmErfahrung === "object") {
      for (var feId in o.filmErfahrung) {
        if (!charakterHired(s, feId)) continue;
        s.filmErfahrung[feId] = begrenze(ganz(o.filmErfahrung[feId]), 0, 50);
      }
    }
    /* Studioauftraege: nur gueltige Auftraege fuer eingestellte Mitarbeiterinnen,
       je Frau hoechstens einer. Abgelaufene zahlt der laufende Takt aus. */
    s.studioAuftraege = [];
    if (Array.isArray(o.studioAuftraege)) {
      var saBelegt = {};
      for (var sai = 0; sai < o.studioAuftraege.length && s.studioAuftraege.length < 8; sai++) {
        var saRoh = o.studioAuftraege[sai];
        if (!saRoh || typeof saRoh !== "object") continue;
        var saDef = studioAuftragDef(saRoh.art);
        if (!saDef || typeof saRoh.cast !== "string" || !charakterHired(s, saRoh.cast)) continue;
        var saCast = charakterDef(saRoh.cast);
        if (!saCast || saCast.g !== "w" || saBelegt[saRoh.cast]) continue;
        var saStart = zahl(saRoh.start, jetzt), saEnde = zahl(saRoh.ende, 0);
        if (!(saEnde > saStart)) continue;
        saBelegt[saRoh.cast] = true;
        s.studioAuftraege.push({
          id: typeof saRoh.id === "string" && saRoh.id ? saRoh.id.slice(0, 40) : "s" + sai,
          art: saDef.id, name: saDef.name, ort: saDef.ort,
          cast: saRoh.cast, castName: typeof saRoh.castName === "string" ? saRoh.castName.slice(0, 60) : "",
          start: saStart, ende: saEnde, dauer: Math.max(0, zahl(saRoh.dauer, 0)),
          ertrag: Math.max(0, zahl(saRoh.ertrag, studioAuftragErtrag(s, saDef.id)))
        });
      }
    }

    if (filmRoh) {
      s.film.ruf = s.ruf;
      s.film.schub = null;
      if (filmRoh.schub && filmRoh.schub.bis > jetzt && filmRoh.schub.faktor > 1) {
        s.film.schub = {
          faktor: begrenze(zahl(filmRoh.schub.faktor, 1), 1, 3),
          bis: zahl(filmRoh.schub.bis, jetzt)
        };
      }
      if (Array.isArray(filmRoh.archiv)) {
        for (var fi = 0; fi < filmRoh.archiv.length && s.film.archiv.length < 500; fi++) {
          var fa = filmRoh.archiv[fi];
          if (!fa || typeof fa !== "object") continue;
          var faQ = begrenze(ganz(fa.qualitaet), 0, FILM_MAX_QUALITAET);
          if (!(faQ > 0)) continue;
          var faKosten = Math.max(0, zahl(fa.kosten, 0));
          var faGenreId = typeof fa.genreId === "string" ? fa.genreId.slice(0, 40) : "";
          /* Alte Stände: unverwertete Filme laufen jetzt als Lizenz. */
          var faModus = fa.modus === "verkauft" || fa.modus === "lizenz" ? fa.modus : "lizenz";
          var faStunde = Math.max(0, zahl(fa.stunde, 0));
          if (!faStunde) {
            faStunde = filmLizenzWert({ qualitaet: faQ, kosten: faKosten, genreId: faGenreId }, s);
          }
          s.film.archiv.push({
            id: typeof fa.id === "string" && fa.id ? fa.id.slice(0, 40) : "f" + fi,
            titel: typeof fa.titel === "string" && fa.titel ? fa.titel.slice(0, 80) : FILM_TITEL,
            genre: typeof fa.genre === "string" && fa.genre ? fa.genre.slice(0, 60) : FILM_GENRE,
            genreId: faGenreId,
            castName: typeof fa.castName === "string" ? fa.castName.slice(0, 60) : "",
            crewName: typeof fa.crewName === "string" ? fa.crewName.slice(0, 60) : "",
            qualitaet: faQ,
            ruf: typeof fa.ruf === "number" ? begrenze(Math.floor(zahl(fa.ruf, 0)), -20, 20) : 0,
            kosten: Math.max(0, zahl(fa.kosten, 0)),
            fertig: zahl(fa.fertig, jetzt),
            modus: faModus,
            stunde: faModus === "lizenz" ? faStunde : 0,
            erloes: Math.max(0, zahl(fa.erloes, 0)),
            gesamt: Math.max(0, zahl(fa.gesamt, 0)),
            verkauft: typeof fa.verkauft === "number" ? fa.verkauft : null,
            lizenziert: typeof fa.lizenziert === "number" ? fa.lizenziert
              : (faModus === "lizenz" ? zahl(fa.fertig, jetzt) : null),
            kritik: typeof fa.kritik === "string" ? fa.kritik.slice(0, 220)
              : filmKritik(faQ)
          });
        }
      }
      if (Array.isArray(filmRoh.produktionen)) {
        for (var fp2 = 0; fp2 < filmRoh.produktionen.length && s.film.produktionen.length < 1; fp2++) {
          var fp = filmRoh.produktionen[fp2];
          if (!fp || typeof fp !== "object") continue;
          var fpStart = zahl(fp.start, jetzt), fpEnde = zahl(fp.ende, 0);
          if (!(fpEnde > fpStart)) continue;
          s.film.produktionen.push({
            titel: typeof fp.titel === "string" && fp.titel ? fp.titel.slice(0, 80) : FILM_TITEL,
            genre: typeof fp.genre === "string" && fp.genre ? fp.genre.slice(0, 60) : FILM_GENRE,
            genreId: typeof fp.genreId === "string" ? fp.genreId.slice(0, 40) : "",
            kosten: Math.max(0, zahl(fp.kosten, 0)),
            qualitaet: begrenze(ganz(fp.qualitaet), 1, FILM_MAX_QUALITAET),
            requisiten: Array.isArray(fp.requisiten) ? fp.requisiten.filter(function (x) {
              return typeof x === "string";
            }).slice(0, 12) : [],
            cast: typeof fp.cast === "string" ? fp.cast.slice(0, 40) : "",
            castName: typeof fp.castName === "string" ? fp.castName.slice(0, 60) : "",
            crew: typeof fp.crew === "string" ? fp.crew.slice(0, 40) : "",
            crewName: typeof fp.crewName === "string" ? fp.crewName.slice(0, 60) : "",
            verbraucht: Array.isArray(fp.verbraucht) ? fp.verbraucht.filter(function (x) {
              return typeof x === "string";
            }).slice(0, 12) : [],
            start: fpStart, ende: fpEnde, dauer: Math.max(0, zahl(fp.dauer, 0))
          });
        }
      }
    }
    /* Alte Filme belegen, dass Foto- und Filmstudio vorhanden waren. */
    if (s.film && ((s.film.archiv && s.film.archiv.length) || (s.film.produktionen && s.film.produktionen.length))) {
      s.anlagen.fotostudio = true;
      s.anlagen.filmstudio = true;
    }
    s.schwarzStufe = begrenze(ganz(o.schwarzStufe), 0, SCHWARZ_STUFEN.length - 1);
    s.schwarz = { bestand: {}, lieferungen: {}, rest: 0 };
    if (o.schwarz && typeof o.schwarz === "object") {
      if (o.schwarz.bestand && typeof o.schwarz.bestand === "object") {
        for (var sbId in o.schwarz.bestand) {
          if (!schwarzDef(sbId)) continue;
          s.schwarz.bestand[sbId] = begrenze(ganz(o.schwarz.bestand[sbId]), 0, schwarzLagerMax(s));
        }
      }
      if (o.schwarz.lieferungen && typeof o.schwarz.lieferungen === "object") {
        for (var slId in o.schwarz.lieferungen) {
          if (!schwarzDef(slId)) continue;
          s.schwarz.lieferungen[slId] = zahl(o.schwarz.lieferungen[slId], 0);
        }
      }
      s.schwarz.rest = Math.max(0, zahl(o.schwarz.rest, 0));
    }
    s.schwarzOmi = o.schwarzOmi === "dulden" || o.schwarzOmi === "verbieten" ? o.schwarzOmi : "";
    s.schwarzAlarm = begrenze(ganz(o.schwarzAlarm), 0, 2);
    s.schwarzNaechstes = zahl(o.schwarzNaechstes, 0);
    s.schwarzEinnahmen = Math.max(0, zahl(o.schwarzEinnahmen, 0));
    s.einfluss = begrenze(ganz(o.einfluss), 0, 100);
    s.schrecken = begrenze(ganz(o.schrecken), 0, 100);
    s.szeneKontakte = begrenze(ganz(o.szeneKontakte), 0, 5);
    var krit = Math.floor(zahl(o.szeneKritiker, 0));
    s.szeneKritiker = krit === 1 ? 1 : (krit === -1 ? -1 : 0);
    s.szeneBiker = begrenze(ganz(o.szeneBiker), 0, 3);
    s.szeneBuffs = [];
    if (Array.isArray(o.szeneBuffs)) {
      for (var zb = 0; zb < o.szeneBuffs.length && zb < 6; zb++) {
        var zr = o.szeneBuffs[zb];
        if (!zr || typeof zr !== "object" || !(zahl(zr.bis, 0) > jetzt)) continue;
        s.szeneBuffs.push({
          id: String(zr.id || zr.name || "Vorteil").slice(0, 24),
          name: String(zr.name || "Vorteil").slice(0, 24),
          bis: zahl(zr.bis, jetzt),
          einnahmen: zahl(zr.einnahmen, 0), kunden: zahl(zr.kunden, 0),
          laune: zahl(zr.laune, 0), schutz: zahl(zr.schutz, 0)
        });
      }
    }
    s.szeneBis = {};
    if (o.szeneBis && typeof o.szeneBis === "object") {
      for (var zid in o.szeneBis) {
        if (!szeneAktionDef(zid)) continue;
        s.szeneBis[zid] = zahl(o.szeneBis[zid], 0);
      }
    }
    /* Der Unternehmensstatus wird aus dem vorhandenen Betrieb abgeleitet. */
    chefFortschrittPruefen(s, jetzt);
    /* Alte Stände haben noch keine Aufträge. Die neuen Angebote entstehen aus
       dem bereits geladenen Stand, damit Umsatz- und Personalziele stimmen. */
    s.auftraege = auftragStandSauber(o.auftraege, jetzt);
    auftragAngeboteFuellen(s, jetzt);
    s.welt = weltStandSauber(o.welt);
    s.abend = abendSauber(o.abend, s);
    s.abendGunst = abendGunstSauber(o.abendGunst);
    return s;
  }

  /* ------------------------------------------------------------- Darstellung */
  var EINHEITEN = [
    [1e24, "Qtl."], [1e21, "Trd."], [1e18, "Trl."], [1e15, "Brd."],
    [1e12, "Bio."], [1e9, "Mrd."], [1e6, "Mio."], [1e3, "Tsd."]
  ];

  function zahlText(x, stellen) {
    var n = Math.abs(x);
    var s = n.toFixed(stellen);
    var teile = s.split(".");
    teile[0] = teile[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return teile.length > 1 ? teile[0] + "," + teile[1] : teile[0];
  }

  function formatGeld(x) {
    if (typeof x !== "number" || isNaN(x)) return "0 €";
    if (!isFinite(x)) return "∞ €";
    var vz = x < 0 ? "−" : "";
    var n = Math.abs(x);
    if (n < 1e3) return vz + zahlText(n, 2) + " €";
    if (n < 1e6) return vz + zahlText(n, 0) + " €";
    for (var i = 0; i < EINHEITEN.length; i++) {
      var wert = EINHEITEN[i][0], kurz = EINHEITEN[i][1];
      if (n >= wert) {
        var v = n / wert;
        var st = v < 10 ? 2 : (v < 100 ? 1 : 0);
        return vz + zahlText(v, st) + " " + kurz + " €";
      }
    }
    return vz + n.toExponential(2).replace(".", ",").replace("e+", " × 10^") + " €";
  }

  function formatZahl(x) {
    var n = Math.floor(Math.abs(zahl(x, 0)));
    var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return (x < 0 ? "−" : "") + s;
  }

  function formatDauer(sekunden) {
    var s = Math.max(0, Math.round(zahl(sekunden, 0)));
    if (s < 60) return s + " s";
    var m = Math.floor(s / 60), r = s % 60;
    if (m < 60) return m + ":" + (r < 10 ? "0" : "") + r + " min";
    var h = Math.floor(m / 60);
    m = m % 60;
    if (h < 24) return h + " h " + (m < 10 ? "0" : "") + m + " min";
    var t = Math.floor(h / 24);
    return t + " T " + (h % 24) + " h";
  }

  /* ------------------------------------------------------------------ Export */
  return {
    VERSION: VERSION,
    STUNDE_SEK: STUNDE_SEK,
    KONDOM: KONDOM,
    LAGER: LAGER,
    LAGER_MAX: LAGER_MAX,
    SORTIMENT_KATEGORIEN: SORTIMENT_KATEGORIEN,
    SORTIMENT: SORTIMENT,
    SETS: SETS,
    FACH_MAX: FACH_MAX,
    BERND_SPRUECHE: BERND_SPRUECHE,
    STUFEN: STUFEN,
    GEBAEUDE: GEBAEUDE,
    ANLAGEN: ANLAGEN,
    HAUS_RAEUME: HAUS_RAEUME,
    gebaeudeDef: gebaeudeDef,
    gebaeudeIndex: gebaeudeIndex,
    gebaeudeAktuell: gebaeudeAktuell,
    gebaeudeNaechste: gebaeudeNaechste,
    gebaeudeNaechsteMit: gebaeudeNaechsteMit,
    gebaeudeBietet: gebaeudeBietet,
    gebaeudeKaufen: gebaeudeKaufen,
    weltStandSauber: weltStandSauber,
    anlageDef: anlageDef,
    anlageGebaut: anlageGebaut,
    anlagenAnzahl: anlagenAnzahl,
    maxRaeume: maxRaeume,
    freieBauplaetze: freieBauplaetze,
    anlageFehlt: anlageFehlt,
    anlageKaufen: anlageKaufen,
    hausRaumDef: hausRaumDef,
    hausRaumFrei: hausRaumFrei,
    hausRaumFehlt: hausRaumFehlt,
    hausRaumKaufen: hausRaumKaufen,
    upgradeFehlt: upgradeFehlt,
    filmBereitInfo: filmBereitInfo,
    PERSONAL: PERSONAL,
    PERSONAL_PROFILE: PERSONAL_PROFILE,
    LEVEL_MAX: LEVEL_MAX,
    KOERPER_UPGRADES: KOERPER_UPGRADES,
    TRAINING_UPGRADES: TRAINING_UPGRADES,
    UPGRADES: UPGRADES,
    ERFOLGE: ERFOLGE,
    EREIGNISSE: EREIGNISSE,
    MELDUNGEN: MELDUNGEN,
    KRITIKEN: KRITIKEN,
    ereignisDef: ereignisDef,
    filmKritik: filmKritik,
    filmSchubFaktor: filmSchubFaktor,
    entscheidungAktiv: entscheidungAktiv,
    entscheidungWaehlen: entscheidungWaehlen,
    meldung: meldung,
    neuerStand: neuerStand,
    auftraegeInfo: auftraegeInfo,
    auftragAnnehmen: auftragAnnehmen,
    auftragAblehnen: auftragAblehnen,
    auftragWechseln: auftragWechseln,
    auftragAbbrechen: auftragAbbrechen,
    auftraegePruefen: auftraegePruefen,
    werte: werte,
    abrechnen: abrechnen,
    aktionsBetrag: aktionsBetrag,
    klick: klick,
    kondomeKaufen: kondomeKaufen,
    sortimentDef: sortimentDef,
    lagerDef: lagerDef,
    lagerAnzahl: lagerAnzahl,
    lagerBonus: lagerBonus,
    lagerMax: lagerMax,
    lagerKosten: lagerKosten,
    lagerKaufen: lagerKaufen,
    fachMax: fachMax,
    fachBelegt: fachBelegt,
    fachFrei: fachFrei,
    fachKosten: fachKosten,
    fachKaufen: fachKaufen,
    FACH_AUSBAU_PLAETZE: FACH_AUSBAU_PLAETZE,
    produktBestand: produktBestand,
    produktMax: produktMax,
    sortimentAnzahl: sortimentAnzahl,
    sortimentAktiv: sortimentAktiv,
    produktBoni: produktBoni,
    setDef: setDef,
    setAktiv: setAktiv,
    wunschProdukte: wunschProdukte,
    wunschName: wunschName,
    wunschFehlt: wunschFehlt,
    wunschKategorien: wunschKategorien,
    wunschMatch: wunschMatch,
    wunschMatchZug: wunschMatchZug,
    wunschPreis: wunschPreis,
    wunschBonusWert: wunschBonusWert,
    effektWorte: effektWorte,
    effektKurz: effektKurz,
    setWirkungText: setWirkungText,
    tagesAngebotIds: tagesAngebotIds,
    tagesAngebotEnde: tagesAngebotEnde,
    istTagesAngebot: istTagesAngebot,
    sortimentKaufPreis: sortimentKaufPreis,
    sortimentKaufen: sortimentKaufen,
    verkaufFaktor: verkaufFaktor,
    ladenStundenBasis: ladenStundenBasis,
    warenWert: warenWert,
    verkaufteStueck: verkaufteStueck,
    bestellListe: bestellListe,
    nachbestellen: nachbestellen,
    kundenwunsch: kundenwunsch,
    wunschBedienen: wunschBedienen,
    wunschAblehnen: wunschAblehnen,
    stammkundenInfo: stammkundenInfo,
    stammkundenBonus: stammkundenBonus,
    stammkundenTreffer: stammkundenTreffer,
    stammpunkteGeben: stammpunkteGeben,
    STAMMKUNDEN_MAX: STAMMKUNDEN_MAX,
    FILM_REQUISITEN: FILM_REQUISITEN,
    FILM_TITEL: FILM_TITEL,
    FILM_GENRE: FILM_GENRE,
    FILM_KOSTEN: FILM_KOSTEN,
    FILM_DAUER: FILM_DAUER,
    FILM_MAX_QUALITAET: FILM_MAX_QUALITAET,
    FILM_RUF_START: FILM_RUF_START,
    FILM_RUF_MAX: FILM_RUF_MAX,
    filmSpruch: filmSpruch,
    filmRuf: filmRuf,
    filmRufBonus: filmRufBonus,
    filmRufDelta: filmRufDelta,
    filmRequisiteDef: filmRequisiteDef,
    filmRequisitenListe: filmRequisitenListe,
    filmRequisitenAnzahl: filmRequisitenAnzahl,
    filmRequisitenWert: filmRequisitenWert,
    filmQualitaetBasis: filmQualitaetBasis,
    filmQualitaetBereich: filmQualitaetBereich,
    filmQualitaet: filmQualitaet,
    filmDauer: filmDauer,
    filmLizenzWert: filmLizenzWert,
    filmVerkaufswert: filmVerkaufswert,
    filmErtrag: filmErtrag,
    filmEinnahmenStunde: filmEinnahmenStunde,
    filmGesamtEinnahmen: filmGesamtEinnahmen,
    filmArchivAnzahl: filmArchivAnzahl,
    filmLizenzAnzahl: filmLizenzAnzahl,
    filmPruefen: filmPruefen,
    FILM_GENRES: FILM_GENRES,
    filmGenreDef: filmGenreDef,
    filmGenres: filmGenres,
    filmStudio: filmStudio,
    filmErfahrung: filmErfahrung,
    filmStarten: filmStarten,
    filmVerkaufen: filmVerkaufen,
    filmLizenzieren: filmLizenzieren,
    filmRequisiteKaufen: filmRequisiteKaufen,
    filmSpeicher: filmSpeicher,
    CHARAKTERE: CHARAKTERE,
    BESUCHER: BESUCHER,
    EIGENSCHAFTEN: EIGENSCHAFTEN,
    BEZIEHUNGEN: BEZIEHUNGEN,
    eigenschaftDef: eigenschaftDef,
    eigenschaftText: eigenschaftText,
    KARRIERE: KARRIERE,
    ROLLEN: ROLLEN,
    karriereInfo: karriereInfo,
    karriereBefoerdern: karriereBefoerdern,
    rolleInfo: rolleInfo,
    rolleUebernehmen: rolleUebernehmen,
    rollenBoni: rollenBoni,
    berndInfo: berndInfo,
    berndBefoerdern: berndBefoerdern,
    berndLeiter: berndLeiter,
    sexshopBesitz: sexshopBesitz,
    CHEF: CHEF,
    chefInfo: chefInfo,
    chefBoni: chefBoni,
    chefRang: chefRang,
    chefFortschrittPruefen: chefFortschrittPruefen,
    SCHWARZ: SCHWARZ,
    SCHWARZ_STUFEN: SCHWARZ_STUFEN,
    schwarzDef: schwarzDef,
    schwarzInfo: schwarzInfo,
    schwarzBestand: schwarzBestand,
    schwarzAktiv: schwarzAktiv,
    schwarzBelegt: schwarzBelegt,
    schwarzWert: schwarzWert,
    schwarzLagerMax: schwarzLagerMax,
    schwarzFachPlaetze: schwarzFachPlaetze,
    schwarzStufe: schwarzStufe,
    schwarzOffen: schwarzOffen,
    schwarzAlarm: schwarzAlarm,
    schwarzKaufen: schwarzKaufen,
    schwarzFreischalten: schwarzFreischalten,
    schwarzAusbauen: schwarzAusbauen,
    schwarzAlarmKaufen: schwarzAlarmKaufen,
    schwarzLieferRest: schwarzLieferRest,
    schwarzEinkaufPreis: schwarzEinkaufPreis,
    schwarzRisiko: schwarzRisiko,
    SZENE_AKTIONEN: SZENE_AKTIONEN,
    szeneInfo: szeneInfo,
    szeneAktion: szeneAktion,
    einfluss: einfluss,
    schrecken: schrecken,
    szeneKontakte: szeneKontakte,
    szeneBoni: szeneBoni,
    filmTalentWert: filmTalentWert,
    beziehungen: beziehungen,
    CHARAKTERE_MAX: CHARAKTERE_MAX,
    STRASSE_ANTEIL: STRASSE_ANTEIL,
    CHARAKTER_UPGRADES: CHARAKTER_UPGRADES,
    charakterDef: charakterDef,
    charakterBereich: charakterBereich,
    PORTRAITS: PORTRAITS,
    portraitQualitaet: portraitQualitaet,
    portraitErlaubt: portraitErlaubt,
    portraitFuer: charakterPortrait,
    charakterLevel: charakterLevel,
    charakterHired: charakterHired,
    charakterImDreh: charakterImDreh,
    STUDIO_AUFTRAEGE: STUDIO_AUFTRAEGE,
    studioAuftragDef: studioAuftragDef,
    studioAuftragErtrag: studioAuftragErtrag,
    studioAuftraegeListe: studioAuftraegeListe,
    charakterStudioAuftrag: charakterStudioAuftrag,
    studioAuftragStarten: studioAuftragStarten,
    studioPruefen: studioPruefen,
    charakterListe: charakterListe,
    charakterMarkt: charakterMarkt,
    charakterEinstellen: charakterEinstellen,
    charakterHireFehlt: charakterHireFehlt,
    charakterTauschKandidat: charakterTauschKandidat,
    charakterEinstellenMitTausch: charakterEinstellenMitTausch,
    charakterAnwerbePool: charakterAnwerbePool,
    charakterAnwerbeKandidaten: charakterAnwerbeKandidaten,
    charakterAnwerben: charakterAnwerben,
    charakterZuweisen: charakterZuweisen,
    personalImHaus: personalImHaus,
    charakterStunde: charakterStunde,
    charakterGage: charakterGage,
    charakterLevelKosten: charakterLevelKosten,
    charakterLevelKaufen: charakterLevelKaufen,
    charakterUpgradeDef: charakterUpgradeDef,
    charakterUpgradeGekauft: charakterUpgradeGekauft,
    charakterUpgradeKosten: charakterUpgradeKosten,
    charakterUpgradeKaufen: charakterUpgradeKaufen,
    charakterBoni: charakterBoni,
    charakterStundenSumme: charakterStundenSumme,
    charakterGageSumme: charakterGageSumme,
    firmenRuf: firmenRuf,
    firmenRufAendern: firmenRufAendern,
    firmenRufFaktor: firmenRufFaktor,
    personalKapazitaet: personalKapazitaet,
    raumName: raumName,
    raumListe: raumListe,
    raumBelegt: raumBelegt,
    raumVonCharakter: raumVonCharakter,
    freierRaum: freierRaum,
    raumNormalisieren: raumNormalisieren,
    zimmerKosten: zimmerKosten,
    zimmerKaufen: zimmerKaufen,
    berndSpruch: berndSpruch,
    personalDef: personalDef,
    personalFehlt: personalFehlt,
    personalProfil: personalProfil,
    personalSpezialInfo: personalSpezialInfo,
    personalMatchKategorien: personalMatchKategorien,
    personalMatchInfo: personalMatchInfo,
    personalMatchProKopf: personalMatchProKopf,
    personalMatchZugProKopf: personalMatchZugProKopf,
    personalProzentText: personalProzentText,
    personalLevelWert: personalLevelWert,
    personalStunde: personalStunde,
    personalLevelKosten: personalLevelKosten,
    personalLevelKaufen: personalLevelKaufen,
    personalEinarbeitungKosten: personalEinarbeitungKosten,
    personalUpgradeDefs: personalUpgradeDefs,
    personalUpgradeDef: personalUpgradeDef,
    personalUpgradeKosten: personalUpgradeKosten,
    personalUpgradeKaufen: personalUpgradeKaufen,
    personalUpgradeGekauft: personalUpgradeGekauft,
    personalUpgradeAnzahl: personalUpgradeAnzahl,
    personalBoniFuer: personalBoniFuer,
    personalBoni: personalBoni,
    personalEffektWorte: personalEffektWorte,
    personalKosten: personalKosten,
    maxPersonal: maxPersonal,
    personalKaufen: personalKaufen,
    upgradeDef: upgradeDef,
    upgradeKaufen: upgradeKaufen,
    standortKosten: standortKosten,
    standortKaufen: standortKaufen,
    naechsteStufe: naechsteStufe,
    stufeKaufen: stufeKaufen,
    erfolgePruefen: erfolgePruefen,
    ereignis: ereignis,
    GAST_TAGS: GAST_TAGS,
    CHARAKTER_TAGS: CHARAKTER_TAGS,
    BESUCHER_WUNSCH: BESUCHER_WUNSCH,
    charakterTags: charakterTags,
    charakterTagName: charakterTagName,
    charakterTagText: charakterTagText,
    gastTagName: gastTagName,
    abendAktion: abendAktion,
    abendStarten: abendStarten,
    abendBedienen: abendBedienen,
    abendVerstreichen: abendVerstreichen,
    abendInfo: abendInfo,
    abendSauber: abendSauber,
    abendPauseFuer: abendPauseFuer,
    abendStimmung: abendStimmung,
    hausProgramm: hausProgramm,
    filmKultBonus: filmKultBonus,
    filmKultAnzahl: filmKultAnzahl,
    gastTagListe: gastTagListe,
    gastTagNamen: gastTagNamen,
    abendGunstWert: abendGunstWert,
    abendGunstSauber: abendGunstSauber,
    eigAbendText: eigAbendText,
    gastBereit: gastBereit,
    gastQualitaet: gastQualitaet,
    paarBoni: paarBoni,
    weltFlag: weltFlag,
    anzahlPersonal: anzahlPersonal,
    anzahlUpgrades: anzahlUpgrades,
    speicherText: speicherText,
    laden: laden,
    formatGeld: formatGeld,
    formatZahl: formatZahl,
    formatDauer: formatDauer
  };
});
