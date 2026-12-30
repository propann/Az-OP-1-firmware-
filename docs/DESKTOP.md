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
5. **Préparer** un firmware modifié : le résultat reste un fichier local, l'app ne parle pas à
   l'OP-1.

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

## Limites connues

- **Linux** : la cible AppImage est configurée et partage le même code, mais elle n'a pas encore
  été lancée sur une machine Linux — à vérifier avant de s'appuyer dessus.
- Pas de signature de code : Windows SmartScreen demandera une confirmation au premier lancement.
- L'atelier ne flashe pas, ne monte pas de système de fichiers de l'OP-1 et ne parle pas en USB :
  ces étapes restent manuelles, côté appareil.
