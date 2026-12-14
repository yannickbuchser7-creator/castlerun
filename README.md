# CastleRun II

Neue Version von CastleRun, getrennt von der ursprünglichen Version (die liegt unverändert im Repo-Stamm).

- 10 Krieger, neu: Mönch (Heiler) und Berserker
- Jeder Krieger: Spezialfähigkeit mit Abklingzeit und Skillbaum mit 3 Ästen (6 Skillpunkte, Meister-Skill)
- Konter-System (Kavallerie > Fernkampf > Speerträger > Kavallerie …) und Synergien
- Deck aus 8 Kriegern
- Rangliste gegen Bots: Holz, Bronze, Silber, Gold, Diamant, Legende, 4-Wochen-Saisons
- Siege geben Gold und Truhen mit zufälligen Skins (Gewöhnlich bis Legendär)

Spielstand: Beim ersten Start wird der Stand der alten Version übernommen, danach getrennt gespeichert (localStorage `castlerun_v2`, im Konto Feld `s2`).

Build: `sh build.sh` (erzeugt `index.html` für claude.ai und `site/index.html` für die Webseite).

Online stellen: `sh build.sh`, dann `site/index.html` **und** `site/version.json` in den Repo-Stamm kopieren (`site/` nicht committen). Die Webseite fragt alle 2 Minuten und beim Zurückkehren in die App `version.json` ab; ist dort eine neue Version, lädt das Spiel sich in einem ruhigen Menü selbst neu (nie im Kampf, Duell, Tutorial oder offenen Dialog, Spielstand wird vorher gespeichert). Wird `version.json` nicht mitkopiert, versuchen Spieler alle 10 Minuten neu zu laden.
