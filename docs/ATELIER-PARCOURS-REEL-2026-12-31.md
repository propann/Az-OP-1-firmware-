# Atelier OP-1 — import, étude et reconstruction (31 décembre 2026)

Suite de la PR #4, base de travail 749c4ee. Le parcours du bureau n'impose
plus de copier manuellement les fichiers dans AppData. Les opérations portent
sur le workspace local, jamais sur une machine ou un firmware téléchargé par
la recette.

## Parcours utilisable

1. **Source** — « Importer un .op1… » ouvre le sélecteur natif. Une copie
   personnelle de 17 octets à 64 Mio est lue, inspectée avec le parseur Python
   local, puis publiée dans le corpus sous un nom stable contenant son empreinte.
   CRC, LZMA et TAR doivent être valides ; l'empreinte et la taille doivent
   correspondre. L'original ne change pas. Réimport identique = même copie.
   Publication exclusive par lien sur le même volume (NTFS/ext4) ; erreur
   explicite si le système de fichiers ne le permet pas.
2. **Extraire** — le corpus contrôle structure ET CRC, et non le seul code
   retour Python. La SHA-256 sélectionnée est vérifiée sur les octets utilisés
   par l'extraction. Une source modifiée entre-temps est refusée.
3. **Modifications / Ressources** — filtre par type, remplacement d'un fichier
   existant avec relecture avant la bascule, suppression sous confirmation.
   Les chemins restent dans la copie d'étude ; liens, traversées, fichiers
   nouveaux, te-boot.ldr et OTP sont refusés. Aucun accès à l'appareil.
4. **Contrôle / Archive** — nom de sortie .op1 unique, repack, inspection
   indépendante de l'archive créée, SHA-256/taille concordantes et CRC affiché.
   Les erreurs réelles (y compris les erreurs JSON sur stdout) restent visibles.
   Cela qualifie la structure de l'archive, pas sa compatibilité matérielle.

## Corrections de fond

- Le rapport IPC inspect --summary ne transporte plus l'inventaire potentiellement
  tronqué à 200 000 caractères ; la validation TAR complète reste effectuée.
  L'inspection JSON complète en CLI reste disponible.
- Le cache du corpus se rattache à l'empreinte du contenu. Refus par fichier
  plutôt que disparition de toute la liste. Une comparaison incomplète
  n'affiche plus « identique ».
- Les erreurs et les opérations en cours sont visibles en haut du panneau.
- Une ancienne version du pont Electron sans import direct est signalée dans
  l'interface, pas présentée comme une fonction disponible.
- L'envoi Hundekraft en mode disque utilisateur n'est pas assimilé à une
  installation SysEx. Aucun flash ajouté.

## Qualification

- Tests TypeScript/Node : import réel avec le parseur Python, réimport sans
  écrasement, CRC faux, TAR invalide malgré CRC correct, limite de taille,
  collision de nom, identité erronée, extraction sur empreinte divergente,
  remplacement et repack réels sur données synthétiques, refus des chemins
  hors étude et du boot protégé.
- Python : rapport compact testé avec 2 000 membres, dont le rapport complet
  dépasse l'ancienne limite IPC.
- Recette Playwright : python3 tools/recipes/workspace_ui.py --browser /chemin/chromium
  sur le build : navigation web, imports simulés IPC (annulé, accepté, refusé),
  source non qualifiée, extraction, remplacement, reconstruction relue, plan
  de plugins et invalidation avant envoi. Aucun envoi réel.
- Le backend fichiers/Python est exécuté réellement sur des fixtures
  synthétiques. Le navigateur simule le dialogue et le pont Electron.
  Sans OP-1 physique, le MIDI, l'audio matériel, les plugins sur l'instrument
  et l'installation de firmware ne sont pas déclarés qualifiés.

Pas de firmware, dump, clé, audio ou binaire propriétaire ajouté au dépôt.

Test complémentaire : les vrais main.cjs et preload.cjs sont chargés dans un
harnais Node, avec les primitives Electron (dialogue, IPC, app) simulées.
Les handlers réellement enregistrés exécutent Python et les opérations
disque, du sélecteur jusqu'à la reconstruction. L'instrument n'est pas
sollicité. Le téléchargement du runtime Electron dans l'environnement
de qualification a échoué ; ni fenêtre Electron native ni paquet Windows
n'ont pu être qualifiés ici.

Résultats au 31/12 : 237 tests TypeScript/Node, 45 tests Python du lot
(dont 12 sur les kits et conventions), build réussi ; recette web et
IPC simulé réussie. Fusion locale de contrôle avec feat/plugin-studio
86f3fd5592812a7e3b42172b9f2a6ca5c30e16bf sans conflit : 237 tests
TypeScript/Node + 33 tests Python archive/ressources/AIFF/build,
build et recette navigateur verts. Le reste des plugins Vibe n'est pas
requalifié ici. Cette fusion de contrôle n'a pas été publiée.
