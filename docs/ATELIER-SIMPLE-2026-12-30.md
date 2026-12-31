# Atelier OP-1 : parcours simple

Base : `feat/plugin-studio`, commit `d310867c82fe178c6dd0c169f23dc0e47033cff7`.
Ce lot organise l'interface existante, sans remplacer le backend Electron, l'automate MIDI ou l'émulateur. Les outils avancés restent accessibles, mais ne sont pas le point d'entrée.

## Parcours

| Étape | Fonction réelle | Limites |
|---|---|---|
| 01 Source | Web : choix d'un fichier `.op1` local, SHA-256 et contrôle CRC du conteneur. Desktop : sélection d'une archive déjà présente dans le corpus, inspection/extraction explicites. | Fichier web en mémoire (64 Mio max), pas d'import implicite dans Electron. Copie locale dans `workspace/firmware` pour le corpus. Le profil R246/Hundekraft stable/bêta/autre est **déclaré**, pas détecté. CRC ≠ signature/compatibilité. Aucun téléchargement automatique. |
| 02 Modifications | Catalogue filtré par type (synthés, effets, séquenceurs, drums, samplers, fonctions et autres), origine et canal, pages de 24 ; sélection conservée. Création de plugin, écran/graphismes, ressources et presets. | Sélection ≠ installation. 313 entrées avec identifiant admissible, catalogue documentaire complet 351 dans Avancé. Les ressources web sont inspectées grâce à leurs rapports CLI ; Desktop permet l'édition de la copie d'étude. |
| 03 Contrôle / export | Inspection d'archive, rapports, vérification `.knl`, plan documentaire JSON, étude/repack local existant, rapport de compilation. | Le rapport web est comparé en SHA-256 et taille à la source. Un écart reste visible : rapport indépendant. Le contrôle ne certifie pas le démarrage. Aucun export hex ne devient un firmware flashable. |
| Avancé | Hex local, catalogue complet, planificateur Hundekraft stable/bêta, appareil/écran et plugins Desktop, archives et démonstrations historiques séparées. | Les démonstrations et le simulateur audio/USB ne sont pas des preuves d'émulation matérielle. Les écrans historiques ne sont pas montés en arrière-plan. |

Le plan de préparation contient le profil déclaré et l'identité de la source. Il reste un plan documentaire. Le filtrage ne supprime pas les choix. En mode Desktop, le remplacement d'une ressource rafraîchit l'arbre de la copie d'étude. Le plan de transfert appareil est invalidé si le volume, les fichiers sélectionnés, le mode de remplacement ou l'inventaire de destination changent. Le bouton d'exécution est désactivé pendant une opération ou sans plan valide. Le MIDI web n'est demandé qu'explicitement.

## Recette reproductible hors matériel

```sh
make test
make build
python3 tools/recipes/workspace_ui.py --browser /chemin/vers/chromium --captures /tmp/op1-captures
```

La recette navigateur nécessite Python Playwright, Chromium disponible localement et le build Vite. Elle fabrique ses propres fichiers synthétiques, utilise uniquement le serveur de preview sur loopback, refuse les appels réseau externes et vérifie l'archive source inchangée. Le mode Desktop est exercé avec un **mock d'IPC**, pas avec un OP-1, un Electron réel ou une carte mémoire. Aucun téléchargement de firmware, build Blackfin, transfert physique ni flash n'est réalisé par cette recette. Les captures n'ont aucune donnée propriétaire et ne sont pas versionnées.

Les tests unitaires couvrent la lecture source, la relation rapport/source, les clés d'invalidation de transfert, le routage, la classification et les filtres de catalogue. La qualification physique du simulateur et du firmware reste un lot indépendant.

### Résultat du 30 décembre 2026

- 228 tests TypeScript (25 fichiers) et 44 tests Python réussis ; build Vite/TypeScript réussi (avertissement non bloquant sur la taille du JS).
- Chromium web : sélection/CRC/SHA, rapport concordant et divergent, filtre/pagination, sélection conservée et export du plan, édition d'écran avec conservation, import SVG, modification et export binaire exact, navigation et mode avancé ; captures à 390 px sans débordement horizontal.
- Chromium avec IPC simulé : source et extraction, remplacement et filtrage de ressource, conservation de l'étude, invalidation de plan et blocage pendant une opération. Aucun transfert effectué, aucun appel réseau externe abouti, aucun `pageerror`.

### Mesure sous Windows 11, le 2026-12-30 (GAMMA)

La recette a d'abord échoué pour deux raisons de portabilité, corrigées depuis :

- `node_modules/.bin/vite` est un script shell : `subprocess` le refuse (`WinError 193`). La recette
  lance maintenant `node node_modules/vite/bin/vite.js`, et `make build` appelle `npm run build`
  (même cause pour `./node_modules/.bin/tsc`).
- `--single-process --no-zygote` font tomber Chromium/Edge au premier `goto`
  (`TargetClosedError`) : ces deux drapeaux ne sont plus passés que sous Linux.

Commande mesurée, avec le navigateur présent sur la machine :

```sh
python tools/recipes/workspace_ui.py \
  --browser "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
  --captures "$TEMP/op1-captures"
# PASS WEB / PASS IPC simulé / PASS : ... aucun appel réseau externe abouti.
```

État du dépôt après fusion de ce lot : `make test` → **285 tests TypeScript (31 fichiers)** et
44 tests Python ; `make build` OK ; `OP1_SMOKE=1 npx electron .` → `smoke: ok`, `preload: true`,
`dist: true`, sans fenêtre.
