# Assets de la démo émulateur — 2027-01-01

- `demo-banner-20270101.png` — bannière composite générée (PIL).
- `emulateur-firmware-officiel.png` — capture op1emu upstream (MIT) : boot du vrai firmware OP-1 dans l'émulateur.
- `emulateur-hundekraft-atelier.png` / `emulateur-teboot-atelier.png` — captures de nos ateliers (op1-runtime) : hundekraft et te-boot dans l'émulateur.
- `demo-run-20270101.log` — run headless frais (2027-01-01) : LDR synthétique, NAND vide en snapshot, `keys` (tous les boutons), `tap play`, `tap rec`, arrêt propre. Aucun fichier sensible (OTP/NAND réel/te-boot.ldr) utilisé.

## Sur le dépôt en ligne (GitHub)

Le canal de push ne transporte que du texte : les images binaires (PNG/JPG) y sont
déposées sous forme **base64** (`<chemin>.b64`, éventuellement découpé en `.partNNN`).
Pour reconstruire l'image : `cat docs/assets/xxx.png.b64* | base64 -d > xxx.png`
(les `.partNNN` sont dans l'ordre). En local, les vrais fichiers binaires sont dans ce dossier.
