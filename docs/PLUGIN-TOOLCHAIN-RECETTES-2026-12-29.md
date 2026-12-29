# Chaîne de fabrication des plugins OP-1 : recettes comparées — 29 décembre 2026

## Décision de socle

La préparation et la vérification d'un plugin constituent un parcours distinct de l'édition/reconstruction de l'image R246. Le cœur de notre atelier est Az-OP-1-firmware-, les SDK externes sont des outils épinglés. L'OP-1 original BF524 est la cible. Aucun SDK n'est encore compilé ni qualifié par nous.

Pour un premier effet original autonome, le choix proposé est Kennel/Hundekraft au canal correspondant au core ciblé. Le canal stable 3.3.3 et beta 3.4 beta 30 ont des SDK et hashes de référence séparés dans [l'audit Hundekraft](HUNDEKRAFT-INTEGRATION-2026-12-29.md). Ne pas supposer que le core d'un appareil est l'un d'eux sans avoir identifié sa version.

## Trois preuves de méthode indépendantes

| Source | Chaîne déclarée | Apport reproductible à examiner |
|---|---|---|
| [Arranger — scripts](https://github.com/Kashkovsky/arranger/tree/f5107d2cc318264e1cc2d8b6ed70f3ca0ee97f1c/scripts) | Blackfin GCC 13.3.0, GNU binutils 2.42, construction Linux/macOS, Docker possible | Téléchargements épinglés par SHA, caches, séparation SDK de base et SDK adapté. Recette host avec ASan/UBSan, contrôle des imports contre SDK non modifié. |
| [Hollow Saint — construction](https://github.com/SammiBabe666/Project_Hollow_Saint/blob/ac0b17c4fb7122c72c57401bf6a2ed708d41d9f2/docs/BUILDING.md) | GCC 13.3.0, binutils 2.42; adaptateurs Kennel et Opus distincts | [Résultats Blackfin](https://github.com/SammiBabe666/Project_Hollow_Saint/blob/ac0b17c4fb7122c72c57401bf6a2ed708d41d9f2/results/blackfin_results.md), [host](https://github.com/SammiBabe666/Project_Hollow_Saint/blob/ac0b17c4fb7122c72c57401bf6a2ed708d41d9f2/results/host_results.md), [Opus](https://github.com/SammiBabe666/Project_Hollow_Saint/blob/ac0b17c4fb7122c72c57401bf6a2ed708d41d9f2/results/opus_results.md). L'auteur rapporte une reproduction binaire de plugins upstream et des comparaisons DSP, pas une preuve indépendante de notre atelier. |
| [op1-sdk — outil de compilation](https://github.com/BertBrandstifter/op1-sdk/blob/cc62d819bf1b7abf1309718a50481a35efc024cf/docs/toolchain.md) | GCC 14.2.0, binutils 2.43.1, GDB 16.3 | Écosystème séparé; documentation macOS et simulateur patché. [Standard feature](https://github.com/BertBrandstifter/op1-sdk/blob/cc62d819bf1b7abf1309718a50481a35efc024cf/docs/feature-package.md) : manifestes, sources et tests, versions de l'API, dépendances/claims, contrôle d'origine exact. Composition de firmware sur un original fourni localement, pas une ABI interchangeable avec KNL. |

Le [harness op1r](https://github.com/pcppcp/op1r-src/tree/44b84fc7ba410a9ab317e2e3ebf1c295769ed106/synth_sdk/harness) contient des tests host par synth, effet et fonction, ainsi que des rendus de captures. C'est un modèle utile de séparation DSP/UI, pas une dépendance à copier sans examen de licence.

Les scripts Arranger épinglent les archives GNU : [script source](https://github.com/Kashkovsky/arranger/blob/f5107d2cc318264e1cc2d8b6ed70f3ca0ee97f1c/scripts/build-toolchain.sh). GCC 13.3.0 et binutils 2.42 sont cohérents avec la construction annoncée par Hollow Saint. Pour notre préparation, recouper les SHA avec les publications GNU, installer dans un dossier de travail utilisateur et capturer versions, journal, commande, empreintes. Ne pas installer au hasard une ancienne distribution Blackfin Windows. Une construction locale Linux ou WSL2 isolée est une option à qualifier; aucune modification de machine utilisateur ici.

## Contrat de l'atelier

1. **Projet source** : manifeste local propre, identifiant stable, licence choisie, SDK/canal exact, exports autorisés et ressources originales. Rejeter les chemins absolus, les extensions binaires et les fichiers propriétaires dans un paquet source.
2. **DSP host** : entrées synthétiques déterministes (silence, impulsion, sinus, bruit), valeurs min/max, transitions/paramètres, limites de tampon, mémoire, absence de clipping indésirable. Métriques et tests ASan/UBSan quand disponibles. Le test host ne prouve pas les contraintes temps réel Blackfin.
3. **Construction** : adaptateur au SDK séparé, toolchain épinglée, commandes autorisées et sans shell arbitraire. Export de métadonnées et paquet expérimental dans une sortie locale distincte. Ne pas télécharger un firmware complet.
4. **Inspection** : champs/tables et imports, identité de module, SHA, taille, contrôles et mémoire déclarés, incompatibilités. Les formats KNL, OP1P, OPMOD et feature op1-sdk restent distincts.
5. **Émulation** : qualification séparée sur backend op1emu ou Blackfin selon le format, avec fixtures libres avant toute source réelle. Registres, accès MMIO et rendu doivent être mesurés. Pas d'état de réussite simulé.
6. **Matériel** : réservé à la qualification explicite de l'opérateur. Aucun module ne doit être annoncé comme testé sur la machine lorsque seuls le build et le host sont verts.

## Ce qui a réellement été fait ici

Lecture des dépôts épinglés, scripts de build, rapports et standard des manifestes. Pas de compilation, pas de téléchargement de code tiers, pas d'acquisition de patch data, de firmware, de samples ou de dumps. Les exemples ci-dessus restent des sources de méthode sous leurs licences respectives.
