#!/bin/sh
# Baut zwei Fassungen: index.html (claude.ai-Artifact) und site/index.html (GitHub Pages mit Einladungslink-Duellen)
cd "$(dirname "$0")"
body() { grep -v "^if (typeof module" src/logic.js; cat src/ui.js; printf '}\n</script>\n</body>\n</html>\n'; }
{ cat src/head.html; body; } > index.html
mkdir -p site
{ sed 's#<script>#<script src="peerjs.min.js"></script>\n<script>window.CR_FB={key:"AIzaSyDdPeoqBD9BG_R2U5jO_1QQ-_qDk6T-5CE",pid:"castlerun-bc40f"};</script>\n<script>#' src/head.html | sed 's#<meta name="viewport"#<meta name="theme-color" content="\#2a1a12">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-192.png">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="viewport"#'; body; } > site/index.html
# Versionsstempel für das Auto-Update: Hash des Inhalts, damit nur echte Änderungen ein Neuladen auslösen
VER=$(sha1sum site/index.html | cut -c1-12)
sed -i "s#<script>window.CR_FB=#<script>window.CR_VER=\"$VER\";window.CR_FB=#" site/index.html
printf '{"v":"%s"}\n' "$VER" > site/version.json
