# Datenschutzerklärung

Stand: Juni 2026

Trazia ist eine lokal-zentrierte Reise-Tracking-App. Die folgenden Punkte
beschreiben, welche Daten verarbeitet werden, zu welchem Zweck und an wen
sie weitergegeben werden.

## Lokale Datenverarbeitung

Alle erfassten Reisedaten (Routen, Fotos, Tags, Notizen) werden ausschließlich
lokal auf deinem Gerät in einer SQLite-Datenbank gespeichert. Es gibt keinen
Server-Sync, keinen Account und keine zentrale Cloud-Datenbank. Lokale Daten
verlassen dein Gerät nur, wenn du selbst einen **Daten-Export** anstößt.

## Verarbeitete Daten und Drittanbieter

Trazia bindet die folgenden Drittanbieter ein. Du kannst die jeweils
relevanten Datenströme über **Profil → Einstellungen** abschalten.

### Crash-Reports

Trazia versendet **derzeit keine** Crash-Reports an Dritte. Die App-interne
Einstellung „Crash-Reports senden" steuert eine zukünftige Integration:
Sollten wir später ein DSGVO-konformes Crash-Reporting mit EU-Hosting
einbinden, kündigen wir das **mindestens 14 Tage vor dem Update** im
Release-Hinweis an. Du kannst den Toggle bereits jetzt ausschalten — die
Voreinstellung wird respektiert, sobald die Integration aktiv ist.

### PostHog — anonyme Nutzungsstatistiken

- Zweck: aggregierte, anonyme Nutzungsmetriken (z. B. „wie viele Nutzer
  öffnen den Statistik-Tab pro Woche?"), um Produktentscheidungen zu
  treffen.
- Datenkategorien: Event-Name, Zeitstempel, App-Version. **Keine**
  personenbezogenen Daten und keine Reise-Inhalte.
- Hosting: PostHog EU (Frankfurt).
- Steuerung: standardmäßig **ausgeschaltet** (Opt-In). Du musst PostHog
  in „Profil → Einstellungen → Anonyme Nutzungsstatistiken" aktiv
  einschalten.

### Google AdMob — Werbung

Trazia zeigt Werbung über **Google AdMob**. Vor der ersten Anzeige
fragen wir über das Consent-Sheet (Google UMP) deine Einwilligung ab.
Ohne Zustimmung werden ausschließlich nicht-personalisierte Anzeigen
ausgeliefert. Premium-Nutzer:innen sehen keinerlei Werbung.

Trazia ruft auf iOS aktuell **kein App-Tracking-Transparency (ATT)**-
Sheet auf — wir nutzen kein IDFA und kein Cross-App-Tracking. Sollte
sich das ändern, wird der ATT-Prompt vor jeglicher entsprechender
Anzeige eingeholt.

### Photon / OpenStreetMap — Orts-Autocomplete

Für die Von/Nach-Felder bei Nicht-Flug-Reisen (z. B. Wandern, Sonstiges)
bietet Trazia eine Orts- und Adress-Suche mit Vorschlägen an. Dies ist der
**einzige ausgehende Netzwerk-Aufruf** der App.

- Zweck: Vorschläge während des Tippens (Autocomplete) für Start und Ziel.
- Datenkategorien: ausschließlich dein **eingegebener Suchtext** wird
  übermittelt — erst ab drei Zeichen, zeitlich entkoppelt (Debounce) und nur
  während du tippst. **Keine** Reise-Inhalte, keine Standortdaten deines
  Geräts und keine Kennungen.
- Empfänger: **Photon** (komoot GmbH, Deutschland), eine auf
  **OpenStreetMap** basierende Such-API (photon.komoot.io).
- Beim Speichern einer Reise findet **keine** Übertragung statt. Ohne
  Internetverbindung oder bei einem Fehler erscheinen einfach keine
  Vorschläge — Orte lassen sich jederzeit als Freitext eingeben.

### Kamera — Boardingpass-Scan

Du kannst Flüge importieren, indem du den Barcode deines Boardingpasses
scannst. Die Kamera wird **ausschließlich** zum Scannen des Barcodes
genutzt. Die Verarbeitung findet **vollständig auf deinem Gerät** statt: Es
werden **keine Fotos gespeichert** und **nichts übertragen**. Aus dem Barcode
übernehmen wir nur die **Flugdaten** (Strecke, Flugnummer, Datum, Sitzplatz);
**Name und Buchungscode (PNR) werden verworfen** und nicht gespeichert. Das
Gleiche gilt für den Import einer **.pkpass-Datei** aus Apple Wallet — die
Datei wird lokal gelesen, nichts verlässt dein Gerät.

### In-App-Käufe (Apple App Store)

Premium-Abonnements werden direkt über Apples App Store (StoreKit)
abgewickelt. Die Kaufabwicklung und Zahlungsdaten verbleiben vollständig bei
Apple; Trazia erhält keine personenbezogenen Daten, sondern prüft lediglich
lokal den signierten Kaufstatus.

## Auskunft, Löschung, Widerspruch

- Du kannst alle Daten jederzeit per **Profil → Einstellungen → Daten
  exportieren** als JSON herunterladen.
- Du kannst alle Daten jederzeit über **Profil → Einstellungen → Alle
  Daten löschen** unwiderruflich entfernen.
- Du kannst die PostHog-Übermittlung jederzeit in den Einstellungen
  abschalten — bereits gesendete Events sind anonymisiert und nicht zu
  dir rückverfolgbar.
- Eine Auskunfts- oder Löschanfrage an einen Trazia-Server entfällt,
  weil außer den oben genannten Drittanbieter-Streams keine Daten
  zentral gespeichert werden.

## Kontakt

Bei Fragen zu dieser Datenschutzerklärung erreichst du den
Verantwortlichen unter
[info@trazia.app](mailto:info@trazia.app).
