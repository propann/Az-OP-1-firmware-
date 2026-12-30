# Inventaire des presets AIFF/AIFC OP-1 — suite du laboratoire

## Sources vérifiées

- [op1hacks/op1aiff, dev](https://github.com/op1hacks/op1aiff/tree/881f1d9fef77257325fcb50996c57df20cfe65f9), MIT, prototype historique. La branche master n'a que le README et la licence; le code se trouve sur dev.
- [AlexCharlton/op-patch-util](https://github.com/AlexCharlton/op-patch-util/tree/e3417c3ff38ee4bfc4215f1dffe825871392384b), Rust, version déclarée 1.1.0; licence de redistribution non confirmée. Source de comparaison seulement.
- [Spécification Apple AIFF 1.3](https://www.icdia.co.uk/authoring/IFF.docs.pdf) (document d'origine reproduit, partie AIFF) et [documentation Python aifc](https://docs.python.org/3/library/aifc.html).
- [op1hacks/docs — firmware](https://github.com/op1hacks/docs/tree/05e13a28859bd021fe660245c731b3ad786911bd) et [la référence OP1hacks de notre projet](OP1HACKS-REFERENCE-2026-12-29.md).

## Constats concrets

L'OP-1 utilise un conteneur AIFF/AIFC pour des presets qui peuvent associer audio et paramètres du module. Les morceaux d'information classiques incluent FORM (type AIFF ou AIFC), COMM (canaux, échantillonnage, profondeur, frames), SSND (zone audio), et des blocs spécifiques APPL. Les implémentations étudiées lisent des métadonnées JSON associées à la signature d'application `op-1`. Elles ne suffisent pas à déclarer tous les presets modernes conformes ; il faut comparer avec des fichiers personnels licites et une version précise du firmware.

Trois limitations du prototype Python 2018 sont visibles directement dans [son parser](https://github.com/op1hacks/op1aiff/blob/881f1d9fef77257325fcb50996c57df20cfe65f9/op1aiff/op_aiff.py) :

1. La recherche d'APPL se fait par recherche de bytes dans tout le fichier, ce qui pourrait correspondre à un motif accidentel à l'intérieur de SSND ou d'un autre bloc, et non au véritable en-tête d'un bloc.
2. La réécriture modifie la longueur du bloc APPL mais ne met pas explicitement à jour celle du FORM ni l'alignement pair de ses sous-blocs. Une modification de taille JSON peut donc produire un conteneur incohérent.
3. Le module stdlib aifc utilisé par ce prototype a été retiré de Python 3.13 après avoir été déprécié en 3.11. Il ne faut pas dépendre de l'ancien monkeypatch d'un attribut privé pour gérer les données PCM little-endian.

Ce sont des constats statiques de code, pas des tests matériels. Le Rust [chunks.rs](https://github.com/AlexCharlton/op-patch-util/blob/e3417c3ff38ee4bfc4215f1dffe825871392384b/src/chunks.rs) et [op1.rs](https://github.com/AlexCharlton/op-patch-util/blob/e3417c3ff38ee4bfc4215f1dffe825871392384b/src/op1.rs) montrent une approche structurée du conteneur et une distinction des métadonnées OP-1. Ne pas importer leur code sans licence établie.

## Contrat initial de l’inspecteur dans notre plateforme

Première version lecture seule ; ne pas extraire ni décoder de contenu sonore tiers. Analyse de fichiers locaux fournis par leur propriétaire, ou fixtures synthétiques.

- Contrôler FORM, longueur totale, type AIFF/AIFC, en-têtes et bornes de chaque bloc; tailles gros-boutistes avec octet de padding pour taille impaire. Plafonds explicites de fichier, nombre de chunks et JSON.
- Lister offsets/types/tailles, COMM, signature et nombre des APPL, et SHA des blocs sans retourner les bytes d'audio. Lire uniquement APPL de signature attendue ; JSON strict, champs inconnus préservés comme non interprétés, limites de profondeur/taille, ambiguïtés ou doublons signalés.
- Distinguer métadonnées de synthé, drum, sampler, fichier audio sans patch, format différent, inconnu ; aucune valeur de knob généralisée sans preuve. Les paramètres et identifiants de plugins peuvent évoluer selon le canal Hundekraft.
- L'édition viendra ensuite sur une copie : préserver tous les chunks inconnus et octets SSND, recalculer la longueur du bloc modifié, son padding et celle du FORM; relire et comparer avant de publier dans un fichier neuf. Aucun envoi vers appareil, aucun téléchargement de sonpack.

### Cas de tests à construire

Fixture 100 % artificielle (silence / sinus déterministe ou octets non audio), APPL normal, motif APPL trompeur à l'intérieur de SSND, JSON invalide ou dupliqué, bloc tronqué, déclaration de taille incohérente, taille impaire et padding, APPL sans signature OP-1, compression AIFC inconnue, canaux et taux non plausibles, réécriture future sans altérer la partie audio. Tests basés sur bornes, pas reprise de presets de tiers.

## Livraison du 30 décembre 2026 — lecture seule

Le contrat de lecture structurelle est implémenté dans `tools/op1aiff.py`
et accessible depuis le CLI existant. Aucun fichier propriétaire importé.

```sh
python3 tools/op1resources.py inspect "copie-personnelle.aif" > resource-report.json
make test
make build
```

Dans Atelier & Mods → Inspecter les ressources, importer le rapport JSON.
Il affiche le type AIFF/AIFC, canaux, fréquence, profondeur, frames,
compression, offsets/tailles/SHA-256 du contenu de chaque chunk, signatures
APPL, et uniquement les **noms** des champs JSON OP-1 et leur nombre.
Le hash SSND couvre tout le contenu du bloc (y compris ses 8 octets
d'offset et blockSize), pas l'en-tête ni le padding.
Les valeurs de patch et le son ne sont jamais exportés. Aucun accès
matériel, ni rendu sonore ni écriture. Le hash déclaré du rapport importé
n'est pas revérifié contre le fichier d'origine dans le navigateur.

- Limites : fichier 64 Mio, 1024 chunks, JSON 256 Kio/32 niveaux/8192
  nœuds, clés de 256 caractères, rapport 4 Mio UTF-8. FORM exact, padding
  pair obligatoire (padding non nul signalé), COMM unique et taux
  80 bits normalisé dans [1,768000], 1 à 64 canaux et 1 à 32 bits.
- AIFC : FVER version 1 avant COMM, nom de compression Pascal borné.
  Les formats PCM NONE/sowt sont contrôlés par longueur minimale;
  octets surnuméraires signalés, compression inconnue = structure seule.
  SSND absent accepté uniquement si zéro frame; doublons ou offsets
  invalides refusés. Pas de décodage ni vérification exhaustive AIFF.
- APPL : signature exacte `op-1` et objet JSON strict UTF-8, doublons,
  nombres non finis, profondeur et caractères invalides refusés.
  APPL d'autres signatures inventoriés sans lire leurs données.
  Aucun APPL reconnu = pas de preset identifié. Un objet JSON avec
  signature ne garantit pas un preset utilisable par un moteur donné.
- Classification détaillée synthé/drum/sampler : différée jusqu'à
  confirmation sur des fichiers personnels de référence.
- Tests : fixtures synthétiques avec silence, motif APPL trompeur dans
  SSND, FORM tronqué, padding manquant, APPL dupliqué, JSON invalide,
  compression inconnue, offsets et limites. Octets source inchangés.
  La validation du rapport TS refuse notamment offsets incohérents,
  digest invalide, faux nombre de frames et métadonnées étrangères.
  `make test` inclut désormais les suites ressources et plugins :
  32 TypeScript + 32 Python = 64 tests verts; build TypeScript/Vite vert.

Prochaine étape : édition explicite d'un champ de métadonnées sur copie,
contrôle de tous les blocs non modifiés et du SSND, puis export neuf.
La compatibilité de presets personnels et la recette physique restent
à qualifier; ne jamais écraser l'original.

### Recette navigateur

Chromium headless, servi par Vite preview : vrai rapport CLI issu du
fichier synthétique AIFF (44100 Hz, 1 canal, 16 bits, 4 frames), SHA
et champs affichés, valeur privée fictive absente. Fermer/réouvrir le
panneau conserve le rapport. Rapport CLI d'un APPL OP-1 dupliqué :
état failed et diagnostic visibles; JSON hors schéma refusé. Zéro
pageerror. Seule requête externe observée : CSS Google Fonts déjà
présente dans l'application, aucune requête d'envoi du fichier ou rapport.
