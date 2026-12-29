# Audit ciblé Hundekraft / intégration OP-1 Firmware Lab — 29 décembre 2026

**Dépôt de notre projet :** propann/Az-OP-1-firmware-. Hundekraft est une dépendance/source de recherche extérieure, pas le dépôt de travail. Cible : OP-1 original BF524, R246, jamais OP-1 Field.

## Versions de référence

SHA Git Hundekraft : `72cbf4b81df0bc92f7226392599f63ab73b6691f`. Le README racine annonce encore 3.0.1 ; les manifestes de release font foi pour le canal courant.

| Canal | Version publiée | Archive source (taille Git) | SHA-256 publié (archive non téléchargée/recalculée ici) |
|---|---|---|---|
| Stable | 3.3.3 — b975e5416d9c047f | [SDK correspondant](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/source/hundekraft-3.3.3-source.tar.gz), 7 923 240 octets | [325cf5e1e14277d631a9280667f8952a9ac50f229cab70e3780f6f27e4d84725](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/source/hundekraft-3.3.3-source.tar.gz.sha256) |
| Beta | 3.4 beta 30 — 1929c9afac9ecdbd | [SDK correspondant](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/source/hundekraft-3.4-beta-30-source.tar.gz), 12 388 207 octets | [cc8035ba46c2d1929501a3add1b34430aba0f05540229a52dbd31ee4e1a1a3ed](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/source/hundekraft-3.4-beta-30-source.tar.gz.sha256) |

Sources : [release stable](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/release.json), [release beta](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/release.json), [README SDK](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/source/README.md), [guide développeur beta](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/llms.txt). Les anciens SDK ne doivent pas être mélangés avec un core plus récent, et réciproquement.

## Ce que l'on peut reprendre comme architecture

| Brique existante Hundekraft | Ce qu'elle apporte | Intégration dans notre plateforme |
|---|---|---|
| [release.json](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/release.json) | Version exacte, variantes, inventaire, budgets, empreintes et dépendances | Catalogue en lecture seule, provenance par version, sélection locale |
| [oplug1.json](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/oplug1.json) et [oplug1.js](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/oplug1.js) | Snapshot de plugins externes, versions, taille et empreinte attendue; vérification avant traitement | Registre réutilisable ; aucun téléchargement déclenché par un simple clic dans notre catalogue |
| [conflicts.js](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/conflicts.js) | Déclarations de ressources exclusives; doublons de noms; contradictions de sélection | Module indépendant de planification de compatibilité, avec erreurs et états inconnus |
| [plugin-state.js](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/plugin-state.js) | État désiré révisé par version, inventaire réel séparé, détection de changement concurrent | Workspaces et plans versionnés, source et état matériel distincts |
| [plugin-plan.js](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/plugin-plan.js) | Présentation de diff, conflits, inconnues et choix | Aperçu hors matériel, aucun envoi USB dans notre labo |
| [llms.txt](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/llms.txt) | Templates, manifestes, ABI, SDK, packer et tests | Futur atelier de conception de synthés, FX et features originales |
| [worker.js](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/worker.js), runtime.py | Calcul local via Python/Pyodide | Inspirer une interface asynchrone locale ; garder notre moteur Python audité comme source de vérité |
| [tape-space.js](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/beta/tape-space.js) | Estimation espace et durée enregistrement selon état déclaré | Futur gestionnaire de projets audio/stockage; aucune lecture appareil dans ce lot |

Les modules GPL ne sont pas copiés tels quels. L'[avis de licence](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/NOTICE) distingue le code GPL-3.0-or-later et la permission supplémentaire d'association avec le firmware, mais aussi des **octets propriétaires** dans les données de patch, et des textes tiers non couverts. Le code-source complet fourni par l'auteur n'est donc pas automatiquement un corpus redistribuable dans notre dépôt. Ne récupérer pour intégration que les fichiers dont provenance et licence ont été validées. Aucun patch de firmware, fichier audio tiers, dump, clé ou média propriétaire n'a été récupéré ici.

## Découverte : Oplug1, 38 références externes supplémentaires

Le manifeste daté du 22/12 déclare 31 cartes additionnelles (11 synth, 14 FX, 3 play, 3 system), et 7 anciens modules maintenant fournis par des références externes. Le filtre de `cardPlugins` a été reproduit sur les métadonnées : 38 entrées admissibles (29 KNL, 9 OPMOD), dont les 7 remplacements Dimension, DX, SIM, Bitcrush, Chorus, Plate, Matrix. Les 143 entrées exclues sont laissées hors catalogue actif ; des motifs de refus concernent la compatibilité, les doublons, les fichiers absents ou des fonctions core indisponibles. L'index de notre projet a été élargi à **351 lignes** (recouvrements conservés, pas 351 modules uniques). La taille et le SHA publiés du paquet peuvent servir au futur contrôle local ; aucun paquet n'a été téléchargé ou exécuté. L'accès à Oplug1 est représenté par un snapshot, pas une mesure de disponibilité ou de version temps réel.

## Atelier de création : prochain prototype

Le guide beta confirme la séparation entre **plugin autonome** et **reconstruction complète**. Une création de plugin doit employer le SDK correspondant au core choisi et les seuls exports déclarés. Le packer Python et la chaîne Blackfin GCC 13.3.0 compilent un dossier de module; une inspection hors matériel peut être faite indépendamment de la présence du R246. Vérifier les en-têtes et exports dans l'archive source avant tout usage d'API.

Ordre de travail recommandé :

1. Catalogue et sélection locale (canal, type, format, provenance et statut connu). Les budgets d'arène sont ceux du manifeste, jamais une mesure réelle de la machine.
2. Choisir le SDK stable 3.3.3 pour un premier plugin original en isolation. Vérifier le fichier source et les licences, conserver ses outils hors dépôt de travail. Déterminer le contrat du template FX et les imports réellement disponibles avant d'écrire l'adaptateur.
3. Écrire un petit effet audio original (gain/filtre/texture) et un écran original. Tests DSP hôte avec impulsion, sinus synthétiques, bornes, silence, saturation, état/paramètres, sans chanson ni fichier audio tiers. Compiler Blackfin seulement après le test hôte.
4. Rapport séparant build réussi, checks du paquet, émulation et matériel. Pas de garantie de compatibilité si le core n'a pas été qualifié. Aucun flash, USB, installation physique ou récupération de l'original R246.
5. Le support beta doit distinguer features en mémoire froide et code audio. Le guide décrit une arène principale de 6 Mio et une zone froide réduite réservée à certaines features, les synths et FX restent dans l'arène normale. Un choix de tous les modules beta peut dépasser le budget ; prévoir dépendances, conflits et contrôles d'import.

Une partie des interfaces nouvelles 3.4 (liaisons inter-plugin, hooks de drums, paramètres/pages, traitement de fin de bloc FX, changements de stockage) exige la version exacte du core. On ne doit pas les inventer pour les anciens cores.

## État de preuve

Lecture du dépôt Git, manifestes, guide, notices, index source et checksums publiés. Pas de compilation Hundekraft, ni extraction de SDK, ni mesure matérielle. L'atelier local déjà testé reste notre propre interface. Le catalogue et les tests à réaliser sont distincts des annonces du projet extérieur.
