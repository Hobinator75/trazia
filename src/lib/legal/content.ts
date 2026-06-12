// Legal copy lives here in TypeScript so Metro doesn't need a special
// transformer for raw .md imports. The canonical source documents are the
// matching files under docs/{privacy-policy,imprint,terms}-de.md — when
// updating, change both. The Markdown component re-implements the subset
// we care about (headings, paragraphs, bullets, **bold**, links).

export const PRIVACY_POLICY_DE = `# Datenschutzerklärung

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
`;

export const PRIVACY_POLICY_EN = `# Privacy Policy

Last updated: June 2026

Trazia is a local-first travel-tracking app. The following sections describe
which data is processed, for which purpose, and which third parties (if any)
receive it.

## Local processing

All travel data you enter (routes, photos, tags, notes) is stored exclusively
on your device in a SQLite database. There is no server sync, no account, and
no central cloud database. Local data only leaves your device when you
trigger a **data export** yourself.

## Processed data and third parties

Trazia integrates the third-party services below. You can control the
relevant data streams under **Profile → Settings**.

### Crash reports

Trazia currently sends **no** crash reports to third parties. The in-app
setting "Send crash reports" controls a future integration: should we later
add GDPR-compliant crash reporting with EU hosting, we will announce it
**at least 14 days before the update** in the release notes. You can turn
the toggle off already — your preference will be respected as soon as the
integration goes live.

### PostHog — anonymous usage analytics

- Purpose: aggregated, anonymous usage metrics (e.g. "how many users open
  the stats tab per week?") to guide product decisions.
- Data categories: event name, timestamp, app version. **No** personally
  identifying information and no journey contents.
- Hosting: PostHog EU (Frankfurt).
- Control: **disabled by default** (opt-in). You have to enable it manually
  under "Profile → Settings → Anonymous usage analytics".

### Google AdMob — ads

Trazia displays ads through **Google AdMob**. Before the first ad we ask
for your consent via the consent sheet (Google UMP). Without consent, only
non-personalized ads are served. Premium users never see any ads.

On iOS, Trazia currently does **not** invoke the App Tracking Transparency
(ATT) sheet — we use no IDFA and no cross-app tracking. Should that change,
the ATT prompt will be requested before any such ad is shown.

### Photon / OpenStreetMap — place autocomplete

For the from/to fields of non-flight journeys (e.g. hiking, other), Trazia
offers a place and address search with suggestions. This is the **only
outbound network call** the app makes.

- Purpose: type-ahead suggestions (autocomplete) for start and destination.
- Data categories: only your **typed search text** is transmitted — starting
  at three characters, debounced, and only while you type. **No** journey
  contents, no device location data, and no identifiers.
- Recipient: **Photon** (komoot GmbH, Germany), an **OpenStreetMap**-based
  search API (photon.komoot.io).
- Nothing is transmitted when a journey is saved. Without an internet
  connection (or on errors) you simply see no suggestions — places can
  always be entered as free text.

### Camera — boarding-pass scan

You can import flights by scanning the barcode on your boarding pass. The
camera is used **solely** to scan that barcode. Processing happens
**entirely on your device**: **no photos are stored** and **nothing is
transmitted**. From the barcode we only take the **flight details** (route,
flight number, date, seat); your **name and booking reference (PNR) are
discarded** and never stored. The same applies to importing a **.pkpass
file** from Apple Wallet — the file is read locally and nothing leaves your
device.

### In-app purchases (Apple App Store)

Premium subscriptions are handled directly through Apple's App Store
(StoreKit). Purchase processing and payment data stay entirely with Apple;
Trazia receives no personal data and merely checks the signed purchase status
locally.

## Access, deletion, and objection

- You can export all of your data as JSON at any time via
  **Profile → Settings → Data export**.
- You can delete all data irreversibly at any time via
  **Profile → Settings → Delete all data**.
- You can disable the PostHog stream at any time in Settings — events
  already sent are anonymized and not traceable back to you.
- A subject-access or deletion request against a Trazia server is not
  applicable, because apart from the third-party streams listed above no
  data is stored centrally.

## Contact

For questions about this privacy policy, please contact the data controller
at [info@trazia.app](mailto:info@trazia.app).
`;

export function resolvePrivacyPolicy(locale: string | null | undefined): string {
  if (typeof locale === 'string' && /^de\b/i.test(locale)) return PRIVACY_POLICY_DE;
  return PRIVACY_POLICY_EN;
}

export const IMPRINT_DE = `## Impressum

Angaben gemäß § 5 TMG:

**HVS - Hobrlant Vertrieb & Service**

vertreten durch Tim Hobrlant

Döllstädtstraße 5
99423 Weimar
Deutschland

## Kontakt

E-Mail: [info@trazia.app](mailto:info@trazia.app)

## Verantwortlich für den Inhalt

Tim Hobrlant, Anschrift wie oben.

## Haftung für Inhalte

Die Inhalte unserer App wurden mit größtmöglicher Sorgfalt erstellt. Für die
Richtigkeit, Vollständigkeit und Aktualität der Inhalte können wir jedoch
keine Gewähr übernehmen.

## Haftung für Links

Unser Angebot enthält Links zu externen Webseiten Dritter, auf deren Inhalte
wir keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte
keine Gewähr übernehmen.
`;

export const IMPRINT_EN = `## Imprint

Information pursuant to § 5 TMG:

**HVS - Hobrlant Vertrieb & Service**

represented by Tim Hobrlant

Döllstädtstraße 5
99423 Weimar
Germany

## Contact

Email: [info@trazia.app](mailto:info@trazia.app)

## Responsible for the content

Tim Hobrlant, address as above.

## Liability for content

The contents of our app were created with the greatest possible care.
However, we cannot guarantee the accuracy, completeness, or timeliness
of the content.

## Liability for links

Our offering contains links to external third-party websites whose
contents we have no influence over. Therefore, we cannot assume any
liability for these external contents.
`;

export function resolveImprint(locale: string | null | undefined): string {
  if (typeof locale === 'string' && /^de\b/i.test(locale)) return IMPRINT_DE;
  return IMPRINT_EN;
}

export const TERMS_DE = `## Allgemeine Geschäftsbedingungen

Stand: Mai 2026

Diese AGB regeln die Nutzung der Trazia-App.

## 1. Geltungsbereich

Die AGB gelten für die Nutzung der Trazia-App in der jeweils aktuellen
Version, einschließlich kostenpflichtiger Premium-Abonnements.

## 2. Premium-Abonnements

Premium-Abonnements werden über deinen App-Store-Account abgerechnet. Es
gelten die jeweiligen Stornierungs- und Rückerstattungs­regelungen des
Stores. Trazia selbst kann keine Erstattungen vornehmen.

- **Monatlich:** verlängert sich automatisch um einen Monat, falls du nicht
  spätestens 24 Stunden vor Ablauf kündigst.
- **Jährlich:** beinhaltet eine kostenlose Testphase von 7 Tagen. Danach
  verlängert sich das Abo automatisch um ein Jahr, falls du nicht
  spätestens 24 Stunden vor Ablauf kündigst.

## 3. Lifetime-Einmalkauf

Alternativ kannst du Premium als **einmaligen Kauf** („Lifetime") erwerben.
Dabei handelt es sich **nicht** um ein Abonnement: Es gibt keine
automatische Verlängerung und keine wiederkehrende Abbuchung. Der Kauf gilt
dauerhaft für die Lebensdauer der App auf deinem Apple-Konto. Auf einem neuen
Gerät oder nach einer Neuinstallation stellst du ihn über **„Käufe
wiederherstellen"** kostenlos wieder her.

## 4. Pflichten der Nutzer:innen

Du bist verantwortlich für die Richtigkeit der erfassten Reisedaten. Trazia
übernimmt keine Haftung für etwaige Folgen falsch eingetragener Daten.

## 5. Schlussbestimmungen

Es gilt deutsches Recht. Sollte eine Bestimmung dieser AGB unwirksam sein,
bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.
`;
