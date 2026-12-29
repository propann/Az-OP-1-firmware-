# OP1hacks/docs : référence historique et exploitation dans l'atelier

Source proposée par l'opérateur : [op1hacks/docs](https://github.com/op1hacks/docs/tree/05e13a28859bd021fe660245c731b3ad786911bd), branche master, dernier push observé le 6 septembre 2022. Aucun fichier LICENSE détecté à cette révision. Référence documentaire plutôt que code/texte à recopier dans le projet. Les informations ci-dessous ont été synthétisées et comparées à nos références plus récentes. Cible OP-1 original, pas Field.

## Utilité par domaine

| Document historique | Donnée/recommandation utile | Statut dans Az-OP-1-firmware- |
|---|---|---|
| [README](https://github.com/op1hacks/docs/blob/05e13a28859bd021fe660245c731b3ad786911bd/README.md) | Conteneur CRC32 + LZMA + TAR; ressources UI, bases et chargeurs séparés | Corroboration du format, déjà traité par op1lab; arborescence d'ancien firmware, ne pas présumer que toutes les entrées existent dans un R246 modifié |
| [hardware.md](https://github.com/op1hacks/docs/blob/05e13a28859bd021fe660245c731b3ad786911bd/hardware.md) | Référence BF524C2; distinction entre panneau physique et espace logique exposé | Source partielle; ne pas en déduire une géométrie framebuffer exacte |
| [svg.md](https://github.com/op1hacks/docs/blob/05e13a28859bd021fe660245c731b3ad786911bd/svg.md) | Le rendu embarqué est plus exigeant qu'un navigateur; chemins, précision, styles et transformations à vérifier | Préparer un validateur SVG conservateur, sur copies locales, sans prétendre au rendu matériel |
| [lfo.md](https://github.com/op1hacks/docs/blob/05e13a28859bd021fe660245c731b3ad786911bd/lfo.md) | Paramètres et encodages historiques; certaines valeurs sont signées | Ne pas transposer ces tables anciennes à Hundekraft; lire le manifeste/service du module et documenter version + origine |
| [keys.md](https://github.com/op1hacks/docs/blob/05e13a28859bd021fe660245c731b3ad786911bd/keys.md) | Raccourcis du clavier stock par mode, encodeurs + Shift | Référence UX à comparer aux déclarations de contrôles des plugins, sans envoyer de commandes à un appareil |
| [boot-menu.md](https://github.com/op1hacks/docs/blob/05e13a28859bd021fe660245c731b3ad786911bd/boot-menu.md) | Historique du menu te-boot, version 225 / 2.13 | Guide actuel [Teenage Engineering](https://teenage.engineering/guides/op-1/original/te-boot) prioritaire pour appareil réel; notre outil reste hors matériel |

Le document contient aussi des observations anciennes sur le chiffrement et la structure des chargeurs. On les conserve comme références externes; aucun accès OTP, secret, extraction de code propriétaire ou contournement n'est nécessaire pour l'atelier de plugins autonome.

## Explorateur de ressources : découpage proposé

Les catégories doivent rester dérivées des chemins réellement recensés par l'analyseur, jamais inventées. Les exemples ci-dessous sont de simples noms/structures historiques :

- contenu graphique : `content/display/`, SVG, éléments de police et couleurs ;
- bases : `content/op1_factory.db`, `op1.db`, `tape.db`, `kerntable.db` ;
- ressources audio de synthé/drum et presets : `content/audio/` (inventaire de types et tailles, aucune collecte de samples tiers) ;
- chargeurs : `OP1_vdk.ldr`, `te-boot.ldr` (analyse structurelle distincte et non qualificative) ;
- autres fichiers : catégorie inconnue conservée, jamais masquée ou réécrite.

SQLite : ouvrir une copie ou en lecture seule, inspecter schéma et types; exporter un rapport sans contenu privé par défaut. Ne pas retenir des noms de tables comme un contrat universel. Le README historique mentionne notamment le champ folder des presets, mais seul le schéma effectivement présent dans une copie locale peut le confirmer sur un firmware précis. Toute édition ultérieure doit être transactionnelle sur une nouvelle copie, avec contrôle d'intégrité et diff.

## Validation des écrans

[op1hacks/op1svg](https://github.com/op1hacks/op1svg/tree/50a3b01ebb74fd07b33d91c08b1e59e11494801d) est un normaliseur historique MIT; sa documentation décrit la limitation de précision décimale, le filtrage des balises/styles et la normalisation des tracés. Ne pas importer automatiquement ce programme ou supposer toutes les formes supportées. Une nouvelle validation doit être indépendante, conservatrice et testée :

1. Lire SVG local borné, sans réseau, sans DTD/entités externes, scripts ou chargement distant; vérifier XML et ID uniques, contrôler références internes et dimensions.
2. Prévisualiser le dessin original dans un contexte sûr, séparer la validation XML, le sous-ensemble embarqué documenté et la preuve de rendu.
3. Signaler ou proposer une normalisation sur copie, jamais écraser l'original. Les chemins à coordonnées multiples, transformations complexes, précision au-delà de quatre décimales et éléments incertains méritent des fixtures séparées.
4. Faire un aperçu en 320 × 160 selon le contrat SDK (espace graphique logique), mais ne pas le confondre avec la définition physique de la dalle, l'orientation ou le stride de son framebuffer. La documentation historique donne d'autres dimensions pour la dalle/zone visible, et les outils modernes ont des dimensions de capture propres. Vérifier la révision avant un adapter de raster.
5. Pour un plugin Hundekraft, tester le dessin contre le SDK exact et les IDs du code, puis vérifier un rendu natif/émulé indépendamment. Aucun SVG stock original n'est repris.

## Corroboration avec le SDK stable 3.3.3

Le SDK source stable vérifié au SHA publié contient `ext/kennel/docs/screen-art.md`. Son guide natif R246 retient un sous-ensemble plus strict que le vieux document : lignes, cercles, polylignes, groupes et tracés M/L/Z ; convertir ou aplatir les courbes, ellipses, transformations, opacité et texte avant un rendu natif. Un tracé à plusieurs contours a produit des artefacts dans l'émulation rapportée par les auteurs; préférer un contour par tracé et viser moins de 256 sommets. Les coordonnées logiques 320×160 sont adaptées à différentes tailles de panneaux, dont 376×188 et 400×200. Le guide de plugin suggère de garder le SVG sous 8 Kio pour limiter le coût, pas une limite universelle de format KNL. Le contenu a été lu dans l'archive SDK vérifiée en scratch, sans réutiliser ses ressources graphiques. Une validation logicielle doit toujours préciser le moteur visé et ne pas annoncer un rendu matériel non testé.

## Suite

Ce dossier complète [l'audit Hundekraft](HUNDEKRAFT-INTEGRATION-2026-12-29.md) et [l'atelier intégré](PLATEFORME-FIRMWARE.md) : le catalogue/planificateur et la fabrication de plugins n'éliminent pas l'intérêt d'un explorateur de contenu, d'un inspecteur SQLite et d'un éditeur SVG fiable. Ils doivent partager le même workspace et les rapports vérifiés d'op1lab. L'analyse historique ne change pas les tests existants ni le code de l'appareil.


## Ressources étudiées localement

La plateforme expose désormais [inspection locale des ressources](PLATEFORME-FIRMWARE.md#ressources--inspection-locale-structurée) : inventaire indicatif par chemin/extension, métadonnées SQLite (aucune ligne, aucun DDL/default, vues/virtual/shadow ignorés), diagnostics conservateurs SVG (UTF-8, IDs, fragments, éléments et paths non pris en charge). Aucun rendu de fichier non fiable ni garantie R246. Source SHA-256 et rapport JSON schema 1 importés localement. Les formats AIF, presets et LDR ne sont pas analysés par ce CLI ; ils restent des domaines séparés.
