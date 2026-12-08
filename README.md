# CHRONOS: Aethelgard's Descent

Ein vollständiger, prozeduraler **Action-Roguelite Dungeon Crawler** in reinem Java (Java 21+ / Java2D / Swing / Java Sound API) – entwickelt ohne externe Bibliotheken für ein Informatik-Abschlussprojekt.


> **Entwickelt durch:** K Mujkanovic  
> **Veröffentlicht durch:** c1llsh0t


## ▶ Im Browser spielen

**https://c1llsh0t.github.io/chronos-descent/**

Die Web-Version läuft direkt im Browser – ohne Java, ohne Installation (Tastatur & Maus empfohlen).
Sie ist eine vollständige JavaScript/HTML5-Canvas-Portierung im Ordner [`docs/`](docs/) und nutzt einen
exakten Nachbau von `java.util.Random`: **Gleicher Seed = gleicher Dungeon** wie in der Java-Desktop-Version.
Bestenliste, Erfolge und Einstellungen werden im Browser (localStorage) gespeichert.

---

## Inhaltsverzeichnis
1. [Projektüberblick & Spielprinzip](#projektüberblick--spielprinzip)
2. [Kompilierung & Ausführung](#kompilierung--ausführung)
3. [Steuerung](#steuerung)
4. [Heldenklassen, Gegner & Roguelite-Systeme](#heldenklassen-gegner--roguelite-systeme)
5. [Software-Architektur & Entwurfsmuster](#software-architektur--entwurfsmuster)
6. [Eingesetzte Informatik-Algorithmen](#eingesetzte-informatik-algorithmen)
7. [Paketstruktur](#paketstruktur)
8. [Automatisierte Tests](#automatisierte-tests)

---

## Projektüberblick & Spielprinzip

In **CHRONOS: Aethelgard's Descent** erkundet der Spieler drei prozedural generierte Dungeon-Ebenen, kämpft in Echtzeit gegen unterschiedliche Gegnertypen mit eigenem KI-Verhalten, sammelt Erfahrungspunkte für **Roguelite-Upgrades** (16 stapelbare Relikte in 4 Seltenheitsstufen) und stellt sich auf Ebene 3 dem zweiphasigen Endboss **Malakor, der Chronos-Wächter**.

### Besondere Merkmale für die Projektbewertung
- **Null externe Abhängigkeiten:** Reines JDK (Standardbibliothek `javax.swing`, `java.awt`, `javax.sound.sampled`, `java.nio.file`). Läuft auf jedem Rechner mit Java 21+.
- **Deterministische Seeds:** Jeder Dungeon-Run lässt sich über einen beliebigen Text- oder Zahlen-Seed exakt reproduzieren (ideal für Präsentationen & Fehlersuche).
- **Zweisprachig (DE / EN):** Laufzeitumschaltung der gesamten Benutzeroberfläche per Taste `[L]` oder Button.
- **Prozedurale Audio-Synthese:** Alle 15 Soundeffekte werden beim Start mathematisch als PCM-Wellenformen (Sinus, Rechteck, Dreieck, Rauschen) synthetisiert – ganz ohne externe `.wav`/`.mp3`-Dateien.
- **Persistente Speicherung:** Bestenliste (Top 10 Runs), freigeschaltete Erfolge (8 Achievements) und Einstellungen werden unter `~/.chronos-descent/save.dat` gesichert.

---

## Kompilierung & Ausführung

### Option A: Per Start-Skript (Windows)
- **Spiel bauen & starten:** Doppelklick oder Terminal-Aufruf von `build_and_run.bat` (bzw. `build_and_run.ps1`)
- **Tests ausführen:** `run_tests.bat`

### Option B: Manuell im Terminal
```bash
# Kompilieren
mkdir out
javac --release 21 -encoding UTF-8 -d out $(find src/main/java -name "*.java")

# Ausführen
java -cp out de.chronos.Main
```

*(Unter Windows PowerShell alternativ `build_and_run.ps1` nutzen.)*

---

## Steuerung

| Taste / Eingabe | Aktion |
| :--- | :--- |
| `W A S D` / Pfeiltasten | Bewegung |
| Maus bewegen | Zielen (Fadenkreuz) |
| Linksklick / `J` | Primärangriff (gedrückt halten für Dauerangriff) |
| `Leertaste` / `Shift` | Dash (mit Unverwundbarkeits-Frames & Klasseneffekt) |
| `Q` / Rechtsklick | Klassen-Fähigkeit 1 |
| `E` | Klassen-Ultimate |
| `F` | Interagieren (Schatztruhe, Heilschrein, Relikt-Altar, Portal) |
| `TAB` | Große Dungeon-Karte ein-/ausblenden |
| `ESC` / `P` | Pause-Menü |
| `M` | Prozeduralen Ton stummschalten / aktivieren |
| `L` | Sprache umschalten (Deutsch / Englisch) |
| `F11` | Vollbildmodus umschalten |

---

## Heldenklassen, Gegner & Roguelite-Systeme

### Spielbare Heldenklassen (Web-Version: 6)
1. **Klingenwächter (Vanguard):** Nahkampf-Tank mit breitem Schwertbogen, blockendem Schild-Dash (zerstört gegnerische Geschosse), Wirbelnova (`[Q]`, Betäubung) und Unbezwingbarer Ägis (`[E]`, Schild + Unverwundbarkeit).
2. **Arkanmagier (Arcanist):** Fernkämpfer mit zielsuchenden Arkanbolzen, Teleport-Dash, Frostnova (`[Q]`, Verlangsamung) und Meteorsturm (`[E]`, 5 verzögerte Flächenexplosionen).
3. **Schattenjäger (Shadowblade):** Schneller Assassine mit Gift-Wurfdolchen, Explosions-Köder beim Dash, Klingenfächer (`[Q]`, 9 Dolche) und Schattenrausch (`[E]`, Cooldown-Reset + Rausch).

### Gegnertypen + Boss-Phasen
- **Schleimling & Älterer Schleim:** Verfolgt den Spieler via A*; Ältere Schleime spalten sich beim Tod in zwei kleine Schleime.
- **Skelettschütze:** Hält optimale Kampfdistanz (Kiting), weicht seitlich aus und warnt vor jedem Schuss mit einer roten Ziellinie (Telegraphing).
- **Eisenbrecher (Berserker):** Telegraphiert einen schnellen Sturmangriff; weicht der Spieler aus und der Berserker prallt gegen eine Wand, betäubt er sich selbst (`STUN!`).
- **Nekromant:** Hält Abstand, beschwört Diener und feuert Schatten-Salven.
- **Zünderkäfer & Zeitphantom (nur Web-Version):** Kamikaze-Käfer mit Lunte bzw. teleportierender Geist mit Zustoß; dazu Elite-Champions mit goldener Aura.
- **Malakor, der Chronos-Wächter (Ebene 3 Boss):** Zweiphasiger Boss mit rotierender Geschoss-Spirale und telegraphierten Boden-Slams; unter 50 % HP folgt Phase II mit schnellerer Doppelspirale, Dreifach-Slams und Beschwörung.

---

## Software-Architektur & Entwurfsmuster

Das Projekt trennt strikt Logik, Weltmodell, KI, Rendering und UI nach dem Schichten- und Komponentenprinzip:

```mermaid
classDiagram
    class GameEngine {
        -StateManager stateManager
        -InputHandler input
        -GameEventBus eventBus
        -SoundEngine soundEngine
        +run()
        +stepAndRenderFrame(dt)
    }
    class StateManager {
        -List~GameState~ stack
        +push(state)
        +pop()
        +replaceAll(state)
    }
    class GameState {
        <<interface>>
        +update(dt, input)
        +render(g, input)
    }
    class GameSession {
        -DungeonMap map
        -Player player
        -List~Enemy~ enemies
        +update(...)
    }
    class CombatWorld {
        <<interface>>
        +getMap()
        +getPathfinder()
        +damageEnemy(...)
        +spawnProjectile(...)
    }
    class EnemyBehavior {
        <<interface>>
        +update(enemy, dt, world)
    }
    class GameEventBus {
        -List~GameEventListener~ listeners
        +publish(event)
    }

    GameEngine --> StateManager
    GameEngine --> GameEventBus
    StateManager o-- GameState
    GameState <|.. MenuState
    GameState <|.. PlayingState
    GameState <|.. UpgradeDraftState
    GameState <|.. PauseState
    PlayingState --> GameSession
    CombatWorld <|.. GameSession
    Enemy --> EnemyBehavior
    EnemyBehavior <|.. ChaseBehavior
    EnemyBehavior <|.. RangedKiteBehavior
    EnemyBehavior <|.. ChargeBehavior
    EnemyBehavior <|.. NecromancerBehavior
    EnemyBehavior <|.. BossBehavior
    GameEventBus o-- GameEventListener
    GameEventListener <|.. SoundEngine
```

### Verwendete Entwurfsmuster (Design Patterns)
| Muster | Umsetzung im Projekt | Zweck |
| :--- | :--- | :--- |
| **State Pattern** | `GameState`, `StateManager` | Stapelbare Spielzustände (`Menu`, `Playing`, `UpgradeDraft`, `Pause`, `RunEnd`, `Highscore`, `Help`). |
| **Strategy Pattern** | `EnemyBehavior` (`Chase`, `RangedKite`, `Charge`, `Necromancer`, `Boss`) | Austauschbares KI-Verhalten zur Laufzeit ohne riesige `if/else`-Blöcke. |
| **Observer Pattern** | `GameEventBus`, `GameEvent` (Sealed Record Hierarchy) | Entkoppelt Kampflogik vollständig von Sound-Effekten (`SoundEngine`). |
| **Dependency Inversion** | `CombatWorld`-Interface | Gegner-KI und Projektile greifen nur auf ein abstraktes Welt-Interface statt auf Swing/UI-Klassen zu. |
| **Factory / Pool** | `DungeonGenerator`, `UpgradePool` | Zentralisierte Erzeugung und gewichtete Zufallsauswahl von Ebenen und Relikten. |

---

## Eingesetzte Informatik-Algorithmen

1. **Binary Space Partitioning (BSP) + Prims Minimaler Spannbaum (MST)** (`DungeonGenerator.java`)
   - Teilt die Kartenfläche rekursiv in überlappungsfreie Rechtecke (Blattknoten des BSP-Baums) und platziert darin Räume.
   - Verbindet alle Raumzentren mit **Prims MST** minimal-zusammenhängend und ergänzt ~25 % kurze Kanten für taktische Rundwege.
2. **Doppel-BFS-Graphdurchmesser** (`DungeonGenerator.java`)
   - Zwei aufeinanderfolgende Breitensuchen (Breadth-First Search) bestimmen den exakten Graphdurchmesser des Raumgraphen. Start- und Bossraum liegen dadurch garantiert maximal weit auseinander.
3. **A\*-Pfadfindung mit Corner-Cutting-Schutz** (`AStarPathfinder.java`)
   - Verwendet `PriorityQueue` und Oktil-Heuristik für 8-Richtungs-Bewegung, verhindert das Schneiden von Wandecken und begrenzt die maximale Knotenexpansion (`MAX_EXPANDED_NODES = 1800`) für stabile 60 FPS.
4. **Recursive Shadowcasting (8 Oktanten) & Bresenham Line-of-Sight** (`DungeonMap.java`)
   - Berechnet in Echtzeit ein präzises Sichtfeld (`UNSEEN`, `EXPLORED`, `VISIBLE`) inklusive Lichtabfall und Sichtlinienprüfung für Fernkämpfer.
5. **Fixed-Timestep Game Loop & Achsengetrennte Kreis-Tile-Kollision** (`GameEngine.java`, `DungeonMap.java`)
   - Deterministische Physik-Updates mit `FIXED_DT = 1/60s` und separater X-/Y-Kollisionsauflösung für flüssiges Gleiten entlang von Wänden.

---

## Paketstruktur

```text
src/
├── main/java/de/chronos/
│   ├── Main.java                     # Einstiegspunkt & --smoke-test Flag
│   ├── audio/SoundEngine.java        # Prozeduraler PCM-Synthesizer
│   ├── combat/                       # StatusEffect, Upgrade, UpgradePool, Achievement, FloatingText
│   ├── core/                         # GameConfig, GameEngine, InputHandler, I18n, SaveManager
│   │   └── event/                    # GameEvent (sealed), GameEventBus, GameEventListener
│   ├── entity/                       # Entity, HeroClass, Player, Enemy, Projectile, Pickup, Props
│   │   └── ai/                       # EnemyBehavior + 5 KI-Strategien inkl. BossBehavior
│   ├── graphics/                     # Camera, Particle, ParticleSystem, WorldRenderer
│   ├── math/                         # Vector2D, SeededRandom
│   ├── ui/                           # GameFrame, HudRenderer
│   │   └── state/                    # StateManager, GameSession & alle 8 GameStates (inkl. IntroState)
│   └── world/                        # TileType, Room, DungeonMap, DungeonGenerator, AStarPathfinder
└── test/java/de/chronos/
    └── TestSuite.java                # Automatisierte Unit- & Integrationstests
```

---

## Automatisierte Tests

`run_tests.bat` kompiliert und prüft unter anderem:
- **150 prozedurale Maps** (50 Seeds × 3 Ebenen) per Tile-BFS auf 100 % Erreichbarkeit aller Räume & Determinismus
- **A\*-Pfadfindung** auf Gültigkeit und Verhalten bei unerreichbaren Zielen
- **Fog-of-War & Bresenham LoS**
- **Kampfsystem, Level-Up, Upgrades & Elder-Slime-Spaltung** (ohne `ConcurrentModificationException`)
- **Persistenz-Roundtrip** im `SaveManager`
- **Headless-Simulation & Java2D-Rendering** aller 3 Heldenklassen sowie des Ebene-3-Bosskampfes

---

## Download & Schnellstart

1. **Java 21 oder neuer** installieren (z.B. [Adoptium Temurin](https://adoptium.net)).
2. Unter *Releases* bzw. im Ordner `dist/` die Datei `chronos-descent.jar` herunterladen.
3. Doppelklick auf die JAR oder im Terminal: `java -jar chronos-descent.jar`

---

## Neu in der Web-Version: Statistik

Im Hauptmenü unter **Statistik** steht in Tabellen alles, was du über alle Runs hinweg gemacht und geschafft hast:
Runs, Siege, Niederlagen, Siegquote, Spielzeit, Erfolge · Rekorde (Punkte, Stufe, Ebene, Kombo, schnellster Sieg) ·
Kampfwerte (Kills, Schaden, Treffer, Angriffe, Krits, Dashes, Fähigkeiten) · Beute (Gold, Truhen, Schreine, Relikte, Tränke) ·
besiegte Gegner pro Typ · Werte pro Heldenklasse und pro Schwierigkeitsgrad. Gespeichert wird im Browser.

## Änderungen in Version 2.8.4-web

- Nekromant im Wellen-Modus: Beschwören so schnell wie Angreifen (Maus gedrückt halten, ca. 5 Diener pro Sekunde), unbegrenzt viele. Im normalen Modus bleibt es bei 1 Diener alle 10 s.
- Diener-Abstand wird über ein Raster berechnet, damit auch Hunderte Diener flüssig laufen.

## Änderungen in Version 2.8.0-web – Mehr Spannung

- Elite-Gegner haben jetzt eine sichtbare Eigenschaft: Flink (schneller), Gepanzert (−35% Schaden), Explosiv (explodiert nach Warnung beim Tod), Heilend (heilt sich, wenn man aufhört zu treffen). Es gibt etwas mehr Eliten.
- Normaler Modus: Hinterhalte – manche Kampfräume schicken nach dem Sieg eine zweite Gruppe (mit Warnung), dafür gibt es eine Truhe.
- Wellen-Modus: Gegner werden pro Welle stärker (+10% Leben, +3,5% Schaden), mehr Eliten mit jeder Welle, jede 3. Welle ein Anführer, Händlerpreise steigen schneller.
- Fehler behoben (2.8.3): Nekromant-Linksklick zeigt im Lexikon und unten in der Leiste jetzt die richtige Wartezeit (10 s).
- Ganzes Spiel (2.8.2): Q und E brauchen bei allen Kämpfern 50% länger zum Aufladen.
- Ganzes Spiel (2.8.1): alle Gegner in allen Welten und Modi haben +15% Leben und machen +10% Schaden.
- Nekromant: Beschwören nur alle 10 s, Diener 75% Schaden, Gegner werden zu 20% zu Dienern, Diener fangen 25% der Treffer ab.

## Änderungen in Version 2.7.1-web

- Der Nekromant ist im Diener-Gewühl immer sichtbar: leuchtender Ring und Figur über den Dienern, Diener davor werden durchsichtig.
- Neue Diener-Verbesserung „Lange Leine“ (selten, auch beim Händler): Diener gehen pro Stufe 150 weiter von dir weg.

## Änderungen in Version 2.7.0-web – Nekromant beschwört und verschmilzt

- Der Nekromant schießt nicht mehr: Linksklick beschwört einen Diener an der Maus-Stelle (etwa 1 pro Sekunde).
- [Q] Verschmelzen (3 s): je 2 Diener mit gleichem Level werden zu 1 Diener mit Level +1 (z. B. 7× Lv1 → 3× Lv2 + 1× Lv1).
  Jedes Level: ×2,2 Leben und Schaden, etwas größer, eigene Rüstungsfarbe und „LvX“ über dem Kopf.
- Diener dürfen weiter vom Spieler weg (bis ca. 480 statt 340).

## Änderungen in Version 2.6.4-web

- Diener beschützen den Nekromanten: Sie greifen zuerst Gegner nahe am Spieler an, bleiben in seiner Nähe, Gegner kommen nicht durch sie hindurch, und ein Diener in der Nähe fängt 40% jedes Treffers ab.
- Fackeln/Feuerschalen: Auf ihren Feldern stehen keine Kisten, Fässer, Möbel, Truhen oder die Händler-Tür mehr; keine Möbel unter Wandfackeln, Fenstern oder Bildern.
- Der Nekromant kostet im Shop jetzt 3000 statt 1600.

## Änderungen in Version 2.6.3-web – Neue Diener-Grafik

- Diener neu gezeichnet: Skelettkrieger mit Kapuze, Schild und Schwert, 4 Laufbilder und Schlag-Animation (Ausholen, Zuschlagen); der Knochenkönig trägt eine Krone.
- Bewegung: Diener laufen weich (beschleunigen/bremsen), halten Abstand zueinander, verteilen sich auf verschiedene Gegner und umzingeln sie. Ohne Gegner stehen sie in Ringen um den Nekromanten.

## Änderungen in Version 2.6.2-web – Diener stehen wieder auf

- Diener haben jetzt Leben statt einer Zeitgrenze: Gegner (Berührung und Geschosse) können sie verletzen. Stirbt ein Diener, steht er sofort wieder auf.
- Nur die Seelenexplosion [E] opfert Diener endgültig.
- Dunkle Bindung: +60% Diener-Leben. Leichenexplosion: Diener explodieren bei jedem Tod.

## Änderungen in Version 2.6.1-web – Mehr Diener

- Die Anzahl der Diener ist unbegrenzt; Diener sind stärker (90% statt 75% des Schadens, 16 s statt 14 s) und werden öfter erweckt (40%).
- Diener-Verbesserungen stärker: +50% Schaden, +6 s, +25% Tempo, Heilung 2 HP, Feuer stapelt sich, Explosion viel stärker, Koloss +60%, Fürst ×2.
- 6 neue Diener-Verbesserungen: Knochensplitter, Totenruf, Seelenschützen, Flammenleib, Totenbeschwörung, Knochenkönig.

## Änderungen in Version 2.6.0-web – Nekromant-Diener

- Der Nekromant bekommt 9 eigene Diener-Verbesserungen (Schaden, Dauer, Tempo, mehr Diener, Heilung, Feuer, Explosion, Koloss, Fürst der Untoten).
- Beim Nekromanten sind 75% der angebotenen Verbesserungen (Stufenaufstieg und Händler) für die Diener, 25% für ihn selbst. Andere Kämpfer bekommen sie nie.

## Änderungen in Version 2.5.1-web

- Wellen-Modus: Fähigkeiten haben keine Obergrenze mehr (∞) – man kann jede beliebig oft nehmen. Im normalen Modus bleiben die Grenzen (5/4/3/1).
- Verfluchte Krone wirkt pro Stufe (×1,45 Schaden je Krone). Doppelschlag ist ebenfalls unbegrenzt (beliebig viele Geschosse und Diener).

## Änderungen in Version 2.5.0-web – Wellen-Modus

- **Wellen-Modus** (Menü-Knopf oder Taste `V`): eine große Arena in der gewählten Welt, die Gegner kommen in endlosen Wellen.
  Jede Welle hat mehr und stärkere Gegner, jede 5. Welle ist eine Boss-Welle mit dem Boss der Welt.
- Nach jeder geschafften Welle gibt es Bonus-Gold, und der Händler öffnet sich. Wenn man den Laden verlässt, startet nach 3 Sekunden die nächste Welle.
- Rekord pro Welt wird gespeichert und im Menü angezeigt; Lobby-Gold: 12 pro geschaffter Welle.
- Karte: Die Händler-Tür wird auf der Karte angezeigt, sobald man sie einmal gesehen hat.
- Jeder Händler-Laden ist jetzt eine eigene Szene: Marktstand im Grasland, Schmiede in der Lava-Welt, verlassene Bibliothek im Schloss, Gruft bei den Toten – mit passendem Händler.
- Fehler behoben: Die Kämpfer-Vorschau im Shop und bei der Starter-Wahl war zu groß und abgeschnitten.

## Änderungen in Version 2.4.0-web – Neue Grafik, fünf Welten

**Komplett neu gezeichnet:** Alle 10 Kämpfer, ihre Waffen, alle Monster und die Bosse haben einen neuen Pixel-Stil: runde, beleuchtete Formen, Schatten mit Farbverschiebung, farbige Umrisse, größere Augen und Laufanimationen.

**Fünf Welten mit eigener Karten-Grafik** (Reihenfolge = Schwierigkeit):
1. **Chronos-Gewölbe** – das alte Steingewölbe.
2. **Grasland** (neu) – helles Tageslicht, Gras mit Blumen, Erdwege, Baumkronen als Wände, Bäume, Büsche, Steine, Baumstümpfe. Monster: Wildschwein, Riesenbiene, Goblin, Waldfee (heilt andere!), Baumwächter, Moostroll. Boss **Eldoran, der Uralte Baum**.
3. **Lava-Welt** – Basaltplatten mit Glutrissen, Obsidian, Lavapfützen.
4. **Verlassenes Schloss** (neu) – Holzdielen, Teppiche, Steinflure, Fenster, Bilder, Wandteppiche und Möbel, viele davon kaputt (Regale, Tische, Betten, Stühle, Fässer, Kisten). Monster: Ratte, Spukbuch, Poltergeist (wirft Möbel), Mimik (sieht aus wie eine Truhe), Wasserspeier (aus Stein unverwundbar), Lebende Rüstung (Bumerang-Schwert). Boss **Graf Varos, der Vampirfürst**.
5. **Welt der Toten** – Friedhof mit Grabsteinen, toten Bäumen, Särgen und Laternen.

Möbel gibt es nur im Schloss, Bäume und Blumen nur im Grasland. Auch **der Händler passt zur Welt**: Holzhütte im Grasland, Schmiede in der Lava-Welt, Bibliothek im Schloss, Gruft bei den Toten – mit passender Tür auf der Karte.

**Neue Welt-Fähigkeiten:** Dornenhaut, Waldsegen, Wurzelgriff (Grasland); Schatzkammer, Silberklinge, Fluchkrone (Schloss).

## Änderungen in Version 2.3.0-web – Drei Welten & neue Balance

**Neue Welten** (Lobby: Knopf „Welt“ oder Taste W). Jede Welt hat eigene Monster, einen eigenen Boss, eigene Farben und eigene Fähigkeiten:
- **Chronos-Gewölbe** – das bisherige Spiel mit Malakor.
- **Lava-Welt** (HP ×1,25, Schaden ×1,15, Lobby-Gold ×1,5): Magmaschleim (brennende Pfützen), Salamander (Feuerkegel), Flammenschädel (Sturzflug mit Feuerspur), Feuerteufel (Feuerbälle, Teleport), Lavagolem (Lava-Stampfer, explodiert beim Tod), Aschepriester (Meteore). Boss **Ignar, der Glutfürst**: Feueratem, Meteorregen, Feuerring, ab 50 % Lava-Ausbrüche.
- **Welt der Toten** (HP ×1,5, Schaden ×1,3, Lobby-Gold ×2): Zombie (verlangsamt, steht manchmal wieder auf), Ghul (Sprung, heilt sich), Irrlicht (wird unsichtbar und unverwundbar), Knochenmagier (Knochenspeer, erweckt Zombies), Banshee (Schrei verlangsamt), Grabritter (Schwerthieb, steht immer einmal wieder auf). Boss **Morwen, Königin der Toten**: Seelenspirale, Lebensentzug, Zombies, ab 50 % Teleport und Seelenringe.
- Freischalten: Sieg in der vorherigen Welt – oder mit Lobby-Gold kaufen (900 / 1600).
- **Welt-Fähigkeiten** (nur in ihrer Welt): Glutherz, Lavaspur, Vulkankern (Lava); Seelenernte, Geisterbegleiter, Untot (Tote).

**Balance:** Alle Kämpfer sind etwas schwächer, und die Seltenheit zählt jetzt wirklich: gewöhnliche Kämpfer am schwächsten, legendäre am stärksten (z. B. Klingenwächter 100 HP / 19 Schaden, Eismagierin 110 HP / 27 Schaden).

## Änderungen in Version 2.2.0-web – Grenzen für Fähigkeiten

Jede Fähigkeit kann man pro Run nur noch begrenzt oft haben – Händler-Käufe und Stufenaufstiege zählen zusammen: **Gewöhnlich 5×, Selten 4×, Episch 3×, Legendär 1×**. Karten, Händler und die Relikt-Liste zeigen das als „2/4“. Volle Fähigkeiten kommen nicht mehr; beim Händler steht „MAX“. Ist wirklich alles voll, gibt es beim Stufenaufstieg +30 % HP und +30 Gold.

## Änderungen in Version 2.1.0-web – Eigene Skins für jeden Kämpfer

Jeder der 10 Kämpfer hat jetzt **fünf eigene Skins** (50 insgesamt) statt der gleichen Farben für alle – z. B. Drachenritter, Pestdoktor, Lichkönig, Schneekönigin, Blutberserker. Skins haben Seltenheiten (Selten 150, Episch 250, Legendär 400 Gold) und eigene Effekte: Gold, Schatten, Feuer, Eis, Krone, Gift, Heiligenschein, Blut, Blätter, Blitze, Leere – manche mit Hörnern. Früher gekaufte Skins werden beim ersten Start automatisch erstattet.

## Änderungen in Version 2.0.2-web

- Die **Holztür zum Händler** steht jetzt auf jeder Ebene an einer zufälligen Wand in einem zufälligen Raum (nie im Boss-Raum) – man muss sie suchen.
- **Neu würfeln** beim Händler kostet immer 25 Gold.
- Mehr **Wandbanner** in vier Mustern (Kreis, Wappenschild, Krone, gekreuzte Schwerter).
- Steht der Spieler vor der Händlertür, wird er jetzt vor (statt hinter) der Tür gezeichnet.

## Änderungen in Version 2.0.1-web – Vier Seltenheiten

Kämpfer gibt es jetzt in **vier Seltenheiten** mit eigenem Rahmen: Gewöhnlich (300 Gold: Klingenwächter, Arkanmagier, Schattenjäger), Selten (600: Barbar, Jägerin, Mönch), Episch (1000: Paladin, Alchemist, mit Leuchten und Ecksteinen) und Legendär (1600: Eismagierin, Totenbeschwörer, mit goldenem Glanz).

## Änderungen in Version 2.0.0-web – Neue Kämpfer & neue Monster

**4 neue Kämpfer** (jetzt 10), jeder mit eigener Spielweise:
- **Mönch** (Selten): blitzschnelle, sehr kurze Faustschläge, jeder 4. schickt eine Chi-Welle; weicht 20 % aller Treffer aus. Flugtritt [Q] fliegt nach vorne und betäubt alles, Hundert Fäuste [E].
- **Alchemist** (Selten): wirft Tränke im Bogen zum Mauszeiger – **über Wände** – abwechselnd Feuer, Gift und Frost, jeder 5. ist groß; Heiltränke heilen +50 %. Säurepfütze [Q], Riesentrank [E] (größer, +40 % Schaden, −30 % erlittener Schaden).
- **Eismagierin** (Episch): Eissplitter stapeln Kälte, bei 4 Stapeln friert der Gegner ein; eingefrorene Gegner nehmen +50 % Schaden. Frostnova [Q], Schneesturm-Zone [E].
- **Totenbeschwörer** (Episch): besiegte Gegner stehen als **Skelett-Diener** auf und kämpfen mit (bis zu 4). Knochen erheben [Q], Seelenexplosion [E] lässt alle Diener explodieren und heilt.

**6 neue Monster** (jetzt 14), auch mit eigenen Mechaniken:
- **Spinne**: Zickzack, spuckt Netze, die dich verlangsamen.
- **Steingolem**: Steinhaut halbiert Schaden bis 50 % HP, kaum zu schubsen, stampft im großen Kreis.
- **Giftpilz**: Sporenwolken, die vergiften – platzt beim Tod.
- **Fledermaus**: kommt zu dritt, stürzt zu und fliegt wieder weg, Biss heilt sie.
- **Frostmagier**: Eissplitter-Salven und Eisschilde für Verbündete.
- **Schildritter**: blockt 80 % von vorne und dreht sich langsam – man muss ihn umlaufen; Schildstoß.

Außerdem: Menü, Shop, Lexikon (mit Seiten) und Statistik zeigen alle Kämpfer und Gegner; Tasten 1–9 und 0 wählen Kämpfer. **Fehler behoben:** Blutrausch (Barbar) und Heilige Weihe (Paladin) liefen nie ab.

## Änderungen in Version 1.9.0-web – Pixel-Art

Das ganze Spiel ist jetzt **echte Pixel-Art** (eigene Datei `docs/js/pixelart.js`): Jede Grafik wird Pixel für Pixel erzeugt, mit automatischer dunkler Kontur sowie Licht oben und Schatten unten.

- **Kämpfer** von vorne mit Lauf-Animation, nach links/rechts gespiegelt; die Waffe dreht sich zur Maus (Nahkämpfer schwingen sie beim Angriff). Alle Farben/Skins werden übernommen.
- **Gegner:** Schleim, Großer Schleim, Käfer, Skelett, Ork, Hexe, Geist und Malakor als Pixel-Figuren mit Animationen (hüpfen, krabbeln, schweben, zielen)
- **Welt:** Pixel-Böden, Ziegelwände, Säulen und Deko (Banner, Ketten, Kristalle, Moos, Spinnweben, Kerzen, Pfützen, Totenköpfe) für alle drei Ebenen
- **Objekte & Beute:** Truhen, Schreine, Altar, Händler-Tür, Feuerschalen mit Pixel-Flammen, Kristalle, Münzen (drehen sich), Tränke, Schild-Kugeln
- **Händler-Laden** als Pixel-Szene (Ziegelwand, Regale mit Tränken/Büchern/Totenköpfen, Fackeln, Holzboden, Theke, Pixel-Händler), Angebotskarten in Holzoptik
- **Menüs** (Lobby, Shop, Lexikon, Pause, Run-Ende …) mit Pixel-Ziegel-Hintergrund; alle Rahmen, Knöpfe, Karten und HUD-Balken mit Pixel-Ecken
- **Geschosse** (Pfeile, Dolche, Axt, Hammer, Feuer- und Schattenkugeln), **Portal** und **Partikel** als Pixel-Grafik
- Licht, Ziel-Linien/Gefahrenzonen und Schrift bleiben bewusst klar und gut lesbar

## Änderungen in Version 1.8.0-web – Händler auf jeder Ebene

- **Händler-Laden:** Im Startraum jeder Ebene ist an der oberen Wand eine **Holztür** (mit Laterne und Münzschild). Mit **F** betritt man den Laden – dort ist man sicher, Gegner kommen nicht hinein.
- Im Laden gibt es **4 Fähigkeiten** (dieselben wie beim Stufenaufstieg) für Run-Gold: Gewöhnlich 60, Selten 100, Episch 160, Legendär 240 – auf tieferen Ebenen 25 % teurer pro Ebene. Dazu **Heiltrank** (+40 % Leben) und **Neu würfeln**.
- **Weniger Lobby-Gold:** 60 % des übrigen Run-Golds + 8 pro Stufe + 30 pro Ebene (+120 bei Sieg).

## Änderungen in Version 1.7.0-web – neue Upgrades, Fehlerbehebungen, schönere Gegner & Skins

- **Neue Ausrüstung im Shop:** *Tempo* (schneller schießen/schlagen, −7 % Angriffszeit pro Stufe) und *Schwung* (+12 % größerer Schwung bzw. größere Geschosse pro Stufe), je 3 Stufen
- **Fehler behoben:** Gegner bleiben nicht mehr an Wandecken hängen (Sichtprüfung für den ganzen Körper, Ausweichen an Wänden, Wege mit Abstand zu Wänden)
- **Skins** färben jetzt die ganze Rüstung und haben eigene Effekte: Gold funkelt, Schatten raucht, Feuer brennt, Eis-Kristalle kreisen, König trägt eine Krone
- **Neue Optik:** Schleim und Großer Schleim komplett neu gezeichnet (Gelee mit Glanz, großen Augen, Mund), Ork mit grünem Gesicht, Hauern und Hörnerhelm

## Änderungen in Version 1.6.0-web – jeder Kämpfer spielt sich anders

Jeder Kämpfer hat jetzt einen eigenen Spielstil und eine **Spezialfähigkeit** (im Menü, im Shop und im Lexikon angezeigt). Der Schaden pro Sekunde bleibt ungefähr gleich; Schutz- und Heilfähigkeiten sind mit weniger Leben ausgeglichen, damit nichts leichter wird.

| Kämpfer | Spielstil | Spezial |
|---|---|---|
| Klingenwächter | Tank, breiter Schwerthieb | 20 % weniger Schaden, Schild-Dash blockt Geschosse (110 HP) |
| Arkanmagier | langsam, großer Einzelschuss | Feuerkugel sucht Ziel, explodiert und verbrennt |
| Schattenjäger | sehr schnell, viele kleine Dolche | Gift stapelt sich bis 5-fach |
| Barbar | Rundum-Axthieb | je weniger Leben, desto mehr Schaden (bis +50 %), heilt sich bei Treffern |
| Jägerin | Fernkampf | Pfeile verlangsamen, Fernschüsse +40 % Schaden |
| Paladin | langsam, Hammer | jeder 3. Schlag betäubt, regeneriert langsam Leben |

## Änderungen in Version 1.5.0-web – Shop, neue Kämpfer & Lexikon

Nur die Web-Version (`docs/`). Die Schwierigkeitswerte bleiben wie in 1.3.0.

**Gold & Shop** (Hauptmenü → **Shop** oder Taste **B**)
- Nach jedem Run gibt es Gold, das bleibt: 60 % des übrigen Run-Golds + 8 pro Stufe + 30 pro Ebene (+120 bei Sieg), ×1,5 auf Schwer, ×2 auf Alptraum (Abbruch: die Hälfte)
- **Kämpfer kaufen:** Beim ersten Start wählt man **einen gewöhnlichen Kämpfer gratis** (Klingenwächter, Arkanmagier oder Schattenjäger). Alle anderen muss man erst kaufen: gewöhnliche 300 Gold, seltene (Barbar, Jägerin, Paladin) 600 Gold.
- **Kämpfer verbessern:** Stufe 1 bis 5 (mehr Leben, Schaden, Krit)
- **Ausrüstung** pro Kämpfer mit je 3 Stufen: Waffe, Rüstung, Stiefel, Amulett, Zeitring
- **Farben** pro Kämpfer: Standard, Gold, Schatten, Feuer, Eis, König
- **Fortschritt zurücksetzen** (mit Sicherheitsabfrage) löscht Gold, Kämpfer, Stufen, Ausrüstung, Farben, Statistik, Bestenliste und Erfolge

**Neue Kämpfer**
- **Barbar:** Rundum-Axthieb, Axtwurf [Q], Blutrausch mit Lebensraub [E]
- **Jägerin:** durchschlagende Pfeile, Pfeilregen [Q], Salto mit Pfeilfächer [E]
- **Paladin:** Hammerschlag, Heiliger Hammer [Q], Heilige Weihe (heilt + Schadenszone) [E]

**Gegner mit einfachen Namen und Level**
- Schleim, Großer Schleim, Käfer, Skelett, Ork, Hexe, Geist und Malakor – über jedem Gegner steht Name und Level. Es gibt Lv.1–3: Ebene 1 hat Lv.1–3, Ebene 2 Lv.2–3, Ebene 3 immer Lv.3 (meist das Grundlevel, manchmal stärker). Das Level bestimmt Leben, Tempo und Schaden.

**Lexikon** (Hauptmenü oder Taste **X**): Tabelle aller Gegner mit Leben und Schaden pro Level und Schwierigkeit, plus alle Fähigkeiten und Abklingzeiten der Kämpfer.

**Pixel-Look (optional):** Die Spielwelt wird mit geringerer Auflösung gezeichnet und scharfkantig hochskaliert, Schrift, Namen und HUD bleiben gestochen scharf. Standardmäßig aus; Taste **G** im Spiel schaltet um: Aus → Leicht → Mittel.

**Grafik:** Banner, Ketten, Kristalle, Runen und Totenkopf-Nischen an den Wänden; Spinnweben, Kerzen, Pfützen und Totenköpfe am Boden; bleibende Kampfspuren (Flecken, Brandspuren, Knochen); treibender Nebel; laufende Füße; Gegner wackeln bei Treffern; Hexe mit Hexenhut.

## Änderungen in Version 1.4.0-web – neue Grafik & neue Gegner

Nur die Web-Version (`docs/`). Alle Schwierigkeitswerte aus 1.3.0 bleiben unverändert – die Neuerungen machen das Spiel eher noch etwas härter.

**Grafik**
- Prozedurale Kachel-Texturen je Ebene (Steinplatten, Risse, Moos / Kristalle / Runen, Geröll, Knochen), Wände mit Mauerwerk-Vorderseite und Kantenlicht, Säulen, Schatten an Wänden (Ambient Occlusion)
- Weiche Lichtkarte statt harter Nebel-Kacheln, Vignette, flackernde Feuerschalen mit Glut, additive Leuchteffekte für Magie, Geschosse und Beute
- Neue detaillierte Figuren für alle Helden (mit Umhang, Waffe, Schwertschwung) und alle Gegner, Malakor als Uhrwerk-Wächter mit Zahnrad und Zifferblatt
- Geschoss-Spuren, Pfeile, Dolche, Schädelgeschosse, Meteore; bessere Telegraphen (Ziellaser, Sturm-Bahn mit Pfeilen, Runenkreise)
- Schadenszahlen mit Kontur und Pop-Effekt, roter Bildrand bei wenig Leben und bei Treffern
- Überarbeitetes HUD: Balken mit nachlaufender Schadensspur, Fähigkeiten mit Symbolen und Abklingring, Boss-Balken mit Phasenmarke
- Statische Kacheln werden zwischengespeichert, damit es trotz mehr Details flüssig läuft

**Gegner**
- **Zünderkäfer (neu):** schnell, zündet in der Nähe des Spielers eine kurze Lunte und explodiert (rote Zone = ausweichen). Ersetzt einen Teil der Schleime.
- **Zeitphantom (neu, ab Ebene 2):** umkreist den Spieler, markiert einen Punkt hinter ihm, teleportiert sich dorthin und stößt zu. Ersetzt einen Teil der Skelettschützen.
- **Elite-Champions:** 9–17 % der Gegner (je nach Ebene) sind Elite: goldene Aura und Krone, +70 % Leben, größer, schneller, mehr Kontaktschaden – dafür doppelte EP/Punkte und mehr Gold.
- Skelettschützen zielen mit Vorhalt, Berserker lenken im Sturmangriff nach, Schleime hüpfen, Nekromanten springen weg, wenn man ihnen zu nahe kommt.
- Malakor hat einen neuen Angriff, den **Zeitring**: ein Ring aus Geschossen mit einer Lücke, durch die man ausweichen muss.
- Gleicher Seed = gleicher Dungeon bleibt erhalten (Varianten nutzen einen eigenen Zufallsstrom).

## Änderungen in Version 1.3.0 – brutal

| | Leben | Tempo | Schaden | Angriffstempo | Zusatzgegner/Raum | Punkte |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Normal | ×1.9 | ×1.18 | ×2.3 | ×1.55 | +3 | ×1.0 |
| Schwer | ×2.5 | ×1.32 | ×3.0 | ×1.8 | +4 | ×1.8 |
| Alptraum | ×3.3 | ×1.48 | ×4.0 | ×2.1 | +5 | ×2.8 |

- Pro Ebene +65 % Gegner-Leben und +40 % Gegner-Schaden
- Malakor: 1400 Grund-Leben
- Unverwundbarkeit nach Treffer 0,25 s, **keine Heilung mehr beim Stufenaufstieg**, Schild-Regeneration 1,5/s, Heiltrank-Chance 5 %, Stachelfallen 25 Schaden

## Änderungen in Version 1.2.0 – noch schwerer

| | Leben | Tempo | Schaden | Angriffstempo | Zusatzgegner/Raum | Punkte |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Normal | ×1.5 | ×1.12 | ×1.8 | ×1.35 | +2 | ×1.0 |
| Schwer | ×2.0 | ×1.25 | ×2.4 | ×1.6 | +3 | ×1.6 |
| Alptraum | ×2.7 | ×1.4 | ×3.2 | ×1.9 | +4 | ×2.5 |

- Pro Ebene +55 % Gegner-Leben und +30 % Gegner-Schaden
- Malakor: 1100 Grund-Leben
- Unverwundbarkeit nach Treffer 0,30 s, Heilung beim Stufenaufstieg 5 HP, Schild-Regeneration 2/s, Heiltrank-Chance 7 %, Stachelfallen 20 Schaden

## Änderungen in Version 1.1.0 – deutlich schwerer

- **Gegner sind gefährlicher:** Die Schwierigkeit erhöht jetzt auch Gegner-Schaden, Angriffstempo und die Anzahl Gegner pro Raum (vorher nur Leben & Tempo)

| | Leben | Tempo | Schaden | Angriffstempo | Zusatzgegner/Raum | Punkte |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Normal | ×1.25 | ×1.08 | ×1.4 | ×1.2 | +1 | ×1.0 |
| Schwer | ×1.7 | ×1.2 | ×1.9 | ×1.4 | +2 | ×1.5 |
| Alptraum | ×2.2 | ×1.32 | ×2.5 | ×1.65 | +3 | ×2.2 |

- **Tiefere Ebenen:** +45 % Gegner-Leben und +20 % Gegner-Schaden pro Ebene
- **Malakor** hat 850 statt 520 Grund-Leben
- **Spieler:** Kürzere Unverwundbarkeit nach Treffern, weniger Heilung beim Stufenaufstieg, langsamere Schild-Regeneration, seltenere Heiltränke, Stachelfallen schmerzhafter

## Änderungen in Version 1.0.1

- **Web-Version** (`docs/`) – spielbar im Browser über GitHub Pages

- **Intro-Bildschirm** beim Start mit Credits (überspringbar per Taste/Klick)
- **Start unter Windows repariert:** Start-Skripte mit Windows-Zeilenenden & Fehlermeldungen, Build für Java 21+, kein erzwungenes OpenGL mehr
- **Bugfixes:**
  - Siegbonus wurde doppelt mit dem Schwierigkeitsfaktor multipliziert
  - *Arkane Detonation* löste bei Projektilen zwei Explosionen statt einer aus
  - *Schattenrausch* (Frenzy) erhöhte das Tempo doppelt
  - Ton konnte bei vielen gleichzeitigen Effekten dauerhaft verstummen bzw. verspätet abgespielt werden
  - Gegner ohne gefundenen Weg starteten jeden Frame eine neue A*-Suche (Ruckler)
  - Objekte, die in einer Wand landeten, blieben für immer stecken
  - Gift-/Brandschaden zeigte doppelte Schadenszahlen
  - Heilschrein & Relikt-Altar geben jetzt Rückmeldung, wenn das Gold nicht reicht
  - Klassenbeschreibungen an die tatsächlichen Fähigkeiten angepasst
