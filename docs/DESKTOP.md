# Atelier OP-1 — application de bureau

Le labo web existe aussi en **application de bureau** (Electron) : elle rassemble sous une seule
fenêtre la découverte de firmware, l'inspection d'archives, l'import de plugins `.knl`, la
préparation et le repack — sans réseau autre que les hôtes autorisés, et **sans jamais flasher
l'appareil**.

- Onglet **Atelier local** : ce que fait la machine avec vos fichiers (firmware, plugins, archives).
- Onglet **Studio plugins** : catalogue, création, écran, vérification, préparation.

## Ce dont elle a besoin

| Élément | Détail |
|---|---|
| Node.js | ≥ 20 (pour lancer depuis les sources) |
| Python | 3.9+ dans le `PATH` — l'app appelle la boîte à outils `tools/op1lab.py` |
| Système | Windows 10/11, ou Linux (AppImage) |

Aucune dépendance Python externe n'est requise pour l'inspection d'archives et le repack.

## Lancer depuis les sources

```bash
npm install
npm run desktop        # build du front puis Electron
npm run desktop:dev    # idem, sortie de debug conservée
```

## Espace de travail

Tout ce que l'app écrit reste dans un dossier dédié, jamais dans le dépôt :

| Système | Chemin |
|---|---|
| Windows | `%APPDATA%\az-op-1-firmware\workspace` |
| Linux | `~/.config/az-op-1-firmware/workspace` |

```
workspace/
├── firmware/   archives .op1 téléchargées ou importées
├── plugins/    .knl importés, prêts à être installés
└── study/      extractions, comparaisons, brouillons
```

Le chemin est calculé par Electron (`app.getPath('userData')`) : les chemins envoyés au processus
principal sont toujours **relatifs** à ce dossier, et refusés s'ils en sortent.

## Ce que fait l'atelier

1. **Découvrir** un firmware : l'app lit une page autorisée (`teenage.engineering`, GitHub,
   archive.org) et propose les archives trouvées.
2. **Télécharger** : 40 candidats maximum, 96 Mio par fichier, hôtes en liste blanche uniquement.
3. **Inspecter / extraire / recompresser** avec `op1lab.py` (format `op1-container`, CRC32 vérifié).
4. **Importer un plugin** `.knl` (512 Kio maximum), l'installer dans la copie de travail du
   firmware, comparer deux états.
5. **Éditer l'étude, fichier par fichier** : remplacer un son, une image d'écran ou un `.knl` dans
   `content/`, supprimer ce qui ne doit pas partir — chaque écriture est relue et comparée par SHA-256.
6. **Envoyer les plugins sur l'appareil** en disk mode : plan relu, écriture vérifiée, retrait.
7. **Déposer un firmware préparé** à la racine de l'appareil, prêt pour son menu de démarrage.

## Garde-fous

| Risque | Mesure |
|---|---|
| Téléchargement arbitraire | liste blanche d'hôtes, 96 Mio max, 40 candidats max |
| Écriture hors workspace | `assertInsidePath` sur chaque chemin, entrées IPC bornées |
| Exécution arbitraire | `spawn` sans shell, script Python en liste blanche (`op1lab.py`), 180 s max |
| Flash accidentel | aucune commande de flash dans l'app |
| Noms de fichiers piégés | `safeName` supprime `..` et les préfixes `^[._]+` |
| Fenêtre aveugle au runtime | `contextIsolation`, `nodeIntegration: false`, pont `preload` minimal |

## Auto-test (CI locale)

Deux crochets, utiles pour vérifier un binaire fraîchement construit :

```bash
# démarre, écrit smoke.json, quitte
OP1_SMOKE=1 npm run desktop

# + passe un vrai firmware dans le pipeline complet (inspect)
OP1_SMOKE=1 OP1_SELFTEST=/chemin/op1_246.op1 npm run desktop
```

Rapport écrit dans `%APPDATA%\az-op-1-firmware\smoke.json` :

```json
{ "smoke": "ok", "platform": "win32", "electron": "33.4.11", "packaged": true }
```

Avec `OP1_SELFTEST`, le rapport ajoute le résultat de `op1lab inspect` (code de sortie, validité
du CRC32, nombre de membres, format).

## Construire les paquets

```bash
npm run dist:win     # portable + installeur NSIS -> release/
npm run dist:linux   # AppImage -> release/
```

Sur Windows, la signature edite l'exe et échoue sans privilège : le build du dépôt ajoute
`-c.win.signAndEditExecutable=false`. L'installeur s'installe par utilisateur, sans droits admin :

```
%LOCALAPPDATA%\Programs\az-op-1-firmware\
```

Désinstallation : *Paramètres → Applications*, ou `Uninstall Atelier OP-1.exe` dans ce dossier.

## L'appareil, concrètement

L'OP-1 se monte comme un disque en **disk mode**. Le firmware y cherche ses plugins au démarrage
dans deux dossiers (`ext/kennel/synth_sdk/kennel/kn_boot.c`) :

```c
#define DIR_PLUGINS   "/yaffs2/plugins"
#define DIR_CONTENT   "/yaffs2/content"
```

D'où le comportement de l'atelier :

| Étape | Ce que fait l'atelier |
|---|---|
| Reconnaissance | un volume n'est proposé que si sa racine ressemble à un OP-1 : `content/`, `plugins/`, `.ldr`, ou les bases `op1.db`, `kerntable.db`, `tape.db` (au moins deux indices) |
| Cible | `plugins/` posé **à côté** de `content/`, jamais ailleurs |
| Avant écriture | plan affiché : ajouts, remplacements, inchangés, refusés |
| Écriture | fichier temporaire `.part`, relecture, SHA-256 comparé à la source, puis renommage |
| Remplacement | refusé par défaut ; il faut cocher « autoriser le remplacement », et l'ancien SHA-256 reste affiché |
| Limites | 512 Kio par plugin, 64 plugins par envoi |
| Retrait | suppression explicite d'un plugin présent, avec liste rafraîchie |

Ce qui n'est **pas** fait : aucun flash, aucune écriture ailleurs que dans `plugins/` (ou la racine
pour un `.op1`), et pas de SysEx. L'atelier utilise le disk mode, pas le chemin USB MIDI du
Hundekraft Workshop : ce dernier est plus rapide mais demande une session MIDI et un protocole
propre, non implémenté ici.

## Auto-test appareil (volume factice)

Sous Windows, un dossier peut être monté en lettre sans droits admin :

```bash
mkdir -p /tmp/faux-op1/{content,plugins}
printf 'db' > /tmp/faux-op1/content/kerntable.db
printf 'b'  > /tmp/faux-op1/te-boot.ldr
cmd //c "subst Z: $(cygpath -w /tmp/faux-op1)"

OP1_SMOKE=1 OP1_DEVICE_TEST=Z: OP1_DEVICE_PLUGINS=content_clouds.knl npm run desktop
```

Variables reconnues par le crochet : `OP1_DEVICE_TEST` (lettre du volume), `OP1_DEVICE_PLUGINS`
(noms séparés par des virgules, pris dans `workspace/plugins`), `OP1_DEVICE_FIRMWARE` (chemin
relatif à déposer), `OP1_DEVICE_REMOVE` (plugin à retirer), `OP1_DEVICE_ALLOW_REPLACE=1`.

## Ce qui a été vérifié

| Quoi | Où | Résultat |
|---|---|---|
| Installeur NSIS | Windows 11 | installé dans `%LOCALAPPDATA%\Programs\az-op-1-firmware`, l'exe démarre (`packaged: true`) |
| Exe portable | Windows 11 | 73 Mo, contenu embarqué `dist/`, `electron/`, `tools/` présent |
| Découverte du firmware | page OP-1 officielle | 1 candidat retenu : `op1_246.op1`, hôte autorisé |
| Téléchargement | teenage.engineering | 13 039 128 octets, sha256 identique au fichier de référence |
| Inspection | Windows + Debian 13 | `crc32_valid: true`, 117 membres, `op1-container` |
| Cycle de modification | Windows + Debian 13 | extraire → ajouter un `.knl` → repack → `crc32_valid: true`, 118 membres |
| Aller-retour | Windows | 107 fichiers extraits, repack, ré-extraction : 0 ajouté, 0 perdu, 0 modifié |
| Interface | paquet installé | onglets *Atelier local* et *Studio plugins* présents dans le bundle |
| Reconnaissance d'appareil | volume factice `Z:`/`Y:` (`subst`) | volume retenu sur 3 indices (content/, plugins/, .ldr), 4 volumes scannés, 1 reconnu |
| Envoi de plugins | même volume, app du dépôt | 2 plugins écrits, SHA-256 identiques, second plan « 2 inchangé(s) » |
| Refus de remplacement | même volume | plan « 1 refusé(s) » et envoi qui échoue : l'ancien fichier reste intact (14 664 octets) |
| Remplacement autorisé | même volume | écriture confirmée (14 665 octets), plan suivant « 1 inchangé(s) » |
| Retrait | même volume | plugin supprimé, liste rechargée |
| Dépôt de firmware | même volume | `plus1.op1` (12 134 206 octets) à la racine, SHA-256 `c47ea78a…` identique à la source |
| Chaîne complète | **app installée** | volume trouvé, 1 plugin envoyé, vérifié, plan suivant « inchangé » |

Un repack reconstruit l'archive : le **contenu** est identique (107 fichiers comparés par SHA-256),
mais le fichier n'est pas identique octet pour octet — l'arbre est recompressé en LZMA, d'où un
`.op1` de 12,1 Mo au lieu de 13,0 Mo. Le CRC32 est recalculé et validé par l'inspecteur.

## Limites connues

- **Shell Electron sous Linux** : le moteur Python est prouvé sur Debian 13, mais la fenêtre
  Electron n'a pas encore été lancée sur une machine Linux.
- **AppImage** : `npm run dist:linux` doit tourner **sur Linux**. Depuis Windows, electron-builder
  échoue sur un privilège de lien symbolique (comme pour la signature de l'exe).
- **Repack non validé sur matériel** : l'archive produite passe notre inspecteur, elle n'a pas été
  installée sur un OP-1 réel. Ne pas flasher sans sauvegarde.
- Pas de signature de code : Windows SmartScreen demandera une confirmation au premier lancement.
- L'atelier ne flashe pas et ne pilote pas le menu de démarrage : il dépose le fichier, l'appareil
  reste maître de l'installation.
- Les `.knl` ne sont **pas** injectés dans le conteneur `.op1` : le firmware les charge depuis son
  disque (voir plus haut). Les copier dans `study/<essai>/plugins` ne les installe pas.
- Aucun test sur un OP-1 réel : toute la chaîne appareil a été validée sur un volume factice
  (`subst`), jamais sur un appareil branché.
