# CastleRun

Ein 2D-Burgen-Kampfspiel im Comic-Stil mit mittelalterlichem Thema. Zwei Burgen stehen sich gegenüber: Schick mit Münzen deine Kämpfer aufs Schlachtfeld, besiege die Gegner und zerstöre die feindliche Burg.

- 100 Level im Feldzug, Boss alle 10 Level
- 8 Kämpfer (Bauer bis Drache), jeder bis Stufe 20 ausbaubar
- Burg-Ausbau: Mauern, Schatzkammer, Kaserne, Bogenturm
- Online-Duell per Einladungslink (direkte Verbindung über PeerJS)
- Endloser KI-Modus, der sich deiner Stärke anpasst

## Spielen

Öffne die GitHub-Pages-Seite dieses Repositorys auf dem Handy und halte es quer.

## Technik

Reines HTML5/Canvas, keine Installation nötig. `index.html` enthält das ganze Spiel, `peerjs.min.js` (MIT-Lizenz, siehe `LICENSE-peerjs.txt`) stellt die direkte Verbindung für Duelle her. Der Spielstand wird im Browser gespeichert.
