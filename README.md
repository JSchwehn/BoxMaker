# boxMaker

Web-App für einen Kasten: Maße und Wandstärke eingeben, das Stück erscheint live in 3D. Über **Außenmaße** / **Innenmaße** gilt Breite, Höhe und Tiefe als außen oder innen. **Deckel erzeugen** schließt den Kasten oben mit einer Platte in Wandstärke, **aufgelegt** auf allen vier Wänden oder **eingelassen** zwischen den Seitenwänden (liegt nur auf Vorne und Hinten). Die **Eckenverbindung** ist wählbar: Stumpf mit Schrauben, Fingerzinken oder Schwalbenschwanz, jeweils mit eigener Konfiguration.

## Start

```bash
npm install
npm run dev
```

Browser öffnet die URL von Vite (meist `http://localhost:5173`). Tests:

```bash
npm test
```

Production-Build: `npm run build`, Vorschau mit `npm run preview`.

## Docker (nginx + Traefik)

Statischer Build in einem `nginx:alpine`-Container. Traefik muss schon laufen und am Docker-Netz `proxy` hängen, Entrypoint `websecure`, Certresolver `http_resolver`.

```bash
docker compose up -d --build
```

Hostname: `box.ldk.net`. DNS A/AAAA auf den Traefik-Host zeigen. Compose startet Traefik nicht mit.

## GitHub Pages

Der Vite-`base` ist `./`, damit Assets auch unter `/BoxMaker/` laden. Bei Push auf `main` am Remote `github` baut GitHub Actions `dist` und veröffentlicht unter [https://jschwehn.github.io/BoxMaker/](https://jschwehn.github.io/BoxMaker/).

```bash
make build      # Production-Build nach dist/
make publish    # Tests, Build, git push github HEAD:main
```

`make publish` committet nichts. Offene Änderungen vorher selbst committen. Remote: `github` → `git@github.com:JSchwehn/BoxMaker.git`.

Pages einmal aktivieren: [Settings → Pages](https://github.com/JSchwehn/BoxMaker/settings/pages), Quelle **GitHub Actions**. Ohne das schlägt der Deploy-Job mit 404 fehl; danach den Workflow erneut starten.

## Parameter

Alle Werte in **mm**. Der Kasten steht auf y = 0.

| Feld | Bedeutung | Standard |
| --- | --- | --- |
| Maße | `outer` oder `inner` | Außenmaße |
| Breite | X außen bzw. innen | 200 |
| Höhe | Y außen bzw. innen | 120 |
| Tiefe | Z außen bzw. innen | 150 |
| Wandstärke | Boden, Wände, Deckel | 8 |
| Deckel | keine, aufgelegt oder eingelassen | aus |
| Schnittbreite | Sägeblattbreite / Kerf zwischen zwei Teilen | 3 |
| Verbindung | `butt-screw`, `box` oder `dovetail` | Stumpf mit Schrauben |
| Schrauben pro Ecke | nur Stumpf | 3 |
| Durchmesser | Schraube, mm | 4 |
| Randabstand | Schraube oben/unten, mm | halbe Wandstärke (bei 8 mm: 4) |
| Fingerbreite | Sollbreite der Fingerzinken bzw. Schwalbenschwanz-Zinken, mm | 12 |

Innenmaß: Außenbreite = Breite + 2 × Wandstärke, Außentiefe = Tiefe + 2 × Wandstärke, Außenhöhe = Höhe + Wandstärke (Boden), mit Deckel plus noch einmal Wandstärke.

Mit Deckel zählt die eingegebene Außenhöhe Boden, Hohlraum und Deckel. Ohne Deckel endet die Höhe an der Wandoberkante. **Aufgelegt:** der Deckel liegt auf allen vier Wänden, alle Wände sind um die Deckelstärke kürzer. **Eingelassen:** nur Vorne und Hinten tragen den Deckel; Links und Rechts gehen bis zur Außenoberkante und umfassen ihn, der Deckel ist so breit wie das Innenmaß.

Die Ecken der vier Wände teilen sich eine Verbindung:

- **Stumpf mit Schrauben:** Längswände sitzen zwischen den Stirnwänden. Schrauben von außen durch die Stirn ins Hirnholz, in 3D silbrig. Anzahl pro Ecke und Durchmesser (Standard 4 mm) bleiben frei. Randabstand startet bei der halben Wandstärke (0,5 mm gerundet) und folgt, wenn die Wandstärke geändert wird; das Feld bleibt überschreibbar.
- **Fingerzinken:** Alle vier Wände bis zur Außenkante, verzahnt. Die Fingerbreite wird auf eine ungerade Anzahl über die Wandhöhe verteilt; die Seitenwand beginnt mit Zapfen. Boden und Deckel bleiben stumpf. Bei eingelassenem Deckel sitzen die Zinken nur auf der gemeinsamen Höhe von Vorne/Hinten.
- **Schwalbenschwanz:** Gleiches Raster wie Fingerzinken, Zinken trapezförmig mit Steigung **1:6**. Die Stirnwände (links/rechts) tragen die Zapfen, Vorne und Hinten die Schwalben. Oben und unten liegen **halbe Zapfen**, damit die Außenkante der Wand gerade bleibt. Boden und Deckel bleiben stumpf. Bei eingelassenem Deckel sitzen die Zinken nur auf der gemeinsamen Höhe von Vorne/Hinten.

Die Schnittliste fasst gleiche Plattenmaße zusammen (`Stückzahl × Länge × Breite × Dicke`, Länge = längste Kante), unabhängig vom Teilnamen. Bei Fingerzinken und Schwalbenschwanz ist die Längswand so lang wie die Außenbreite. Leistenlänge = Summe aller Längen + `(Stückzahl − 1) × Schnittbreite`, als wären alle Teile hintereinander aus einer Leiste geschnitten. Fläche = Summe `Stückzahl × Länge × Breite` in m² (Plattenfläche, ohne Schnittverlust). Die Zuschnitt-Skizze zeigt jedes Teil einzeln.

Unter dem 3D-Modell liegt die **Zuschnitt-Skizze** auf einer Standard-Multiplexplatte **2500 × 1250 mm**. Die Teile werden in Streifen gleicher Höhe gelegt (Drehung 90° erlaubt), damit möglichst wenige durchgehende Schnitte nötig sind. Zwischen den Teilen liegt die Schnittbreite.

Jede Seite hat eine eigene Farbe, gleich in 3D, Schnittliste und Zuschnitt: Boden beige, Links blau, Rechts rot, Vorne grün, Hinten gelb, Deckel hell.

Gültig nur wenn alle Maße > 0, Schnittbreite ≥ 0 und die **Außenmaße** die Wandstärke fassen: `2 × Wandstärke < Breite`, `2 × Wandstärke < Tiefe`, ohne Deckel `Wandstärke < Höhe`, mit Deckel `2 × Wandstärke < Höhe`. Sonst bleibt die 3D-Ansicht leer und das Formular zeigt eine kurze Meldung.

Über dem Viewport liegen Tabs **3D** und **Zeichnung**. Die Zeichnung zeigt Isometrie, Front und Seite mit Außen-, Innen- und Wandmaßen in mm.

Maus im Viewport: drehen, zoomen, verschieben. **Standardansicht** setzt Kamera und Zoom auf die Ausgangsansicht (Schrägansicht, Kasten im Bild). **Schnittliste als PDF** speichert die aktuelle Schnittliste und die Zuschnitt-Skizze auf der ersten A4-Seite, die technische Zeichnung auf einer zweiten Seite.

**Speichern** legt die Formulareingaben im `localStorage` dieses Browsers ab; beim nächsten Öffnen kommen sie zurück. Der Button ist **grün**, solange das Formular vom letzten Stand abweicht, sonst **grau**. **Löschen** entfernt den Eintrag und setzt das Formular auf die Standardwerte.

## Grenzen

Kein Server, kein STL/STEP-Export. PDF nur für Schnittliste, Skizze und Zeichnung. Der Deckel ist eine feste Platte, kein Scharnier. Verbindungen gelten für die vier vertikalen Ecken, nicht für Boden oder Deckel. Ein eingelassener Deckel hat kein Extra-Spiel zur Seite.

Projektregeln: [`.cursor/rules/kiss-yagni.mdc`](.cursor/rules/kiss-yagni.mdc).
