# Relevé de l'OP-1 branché (disk mode)

Mesuré le 2026-12-30 sur GAMMA (Windows 11), OP-1 en disk mode. **Lecture seule** : aucun fichier
écrit, modifié ou supprimé pendant le relevé.

## Le montage

| Élément | Valeur observée |
|---|---|
| Périphérique | `Teenage OP-1 Disk USB Device` (`USBSTOR\DISK&VEN_TEENAGE&PROD_OP-1_DISK`) |
| Lecteur | `F:` — 402 399 232 octets, bus USB, « Online » |
| Système de fichiers | FAT (lecteur amovible reconnu par Windows) |
| Espace | 270,89 Mio de contenu · 112,51 Mio libres · 71 % utilisé |

## L'arborescence réelle

```
F:\
├── album/                 2 fichiers   121,12 Mio
│   ├── side_a.aif
│   └── side_b.aif
├── tape/                  4 fichiers   121,25 Mio
│   ├── track_1.aif  track_2.aif  track_3.aif  track_4.aif
├── drum/                 19 fichiers    16,81 Mio
│   └── user/*.aif         (aftermat, boombap2, flobass7, gameboi5, …)
├── synth/                43 fichiers    11,70 Mio
│   ├── user/*.aif         (sciproph, sciproph28, sciproph40, …)
│   └── snapshot/
└── System Volume Information/
```

- **68 fichiers**, tous en `.aif` — aucun autre type rencontré.
- Les noms de batterie sont tronqués à 8 caractères (`aftermat.aif`, `gameboi5.aif`) : c'est le
  format FAT de l'appareil, pas une erreur de copie.
- Les dates du dossier `synth/` sont au **2011-12-26** : c'est l'horloge de l'appareil, pas la date
  des fichiers d'origine.

## Ce qui n'est PAS là — et c'est le point important

| Absent du montage | Conséquence |
|---|---|
| `content/` | l'arbre firmware (`op1.db`, `kerntable.db`, `display/`, `audio/factory_drum/`) n'est pas exposé |
| `plugins/` | les plugins `.knl` vivent dans `/yaffs2/plugins`, hors de cette vue |
| `*.ldr` | ni `OP1_vdk.ldr` ni `te-boot.ldr` : impossible de lire la version du core installé |
| `.op1` | aucun firmware posé sur l'appareil actuellement |

Le firmware cherche ses plugins au démarrage dans `/yaffs2/plugins` puis `/yaffs2/content`
(`ext/kennel/synth_sdk/kennel/kn_boot.c`, `DIR_PLUGINS` / `DIR_CONTENT`). Le disk mode ne montre
que la **partition utilisateur** : album, tape, drum, synth. Donc :

- **copier un `.knl` sur `F:\` ne l'installerait pas** — le chargeur ne le verrait jamais ;
- l'envoi de plugins passe par l'**USB MIDI (SysEx)** du firmware (`devupd`), comme le fait le
  Hundekraft Workshop, pas par le disque ;
- un firmware `.op1` peut en revanche être **déposé à la racine** : c'est un fichier, pas une
  installation — la suite se joue au menu de démarrage de l'appareil.

## Ce que l'application en fait

- elle reconnaît ce montage (`layout: user`) sur `album/ drum/ synth/ tape/` et affiche l'état
  mesuré : espace, dossier par dossier, fichiers récents ;
- elle **refuse** l'envoi de plugins en disk mode et explique pourquoi, au lieu d'écrire un fichier
  qui ne serait jamais lu ;
- elle accepte un montage `layout: firmware` (`content/` + `plugins/` + `.ldr`) pour les images et
  les appareils qui exposent l'arbre complet — là, l'envoi vérifié est disponible ;
- elle dépose un `.op1` à la racine avec relecture et comparaison SHA-256.

## À vérifier sur matériel, ensuite

1. Redémarrer l'OP-1 après un dépôt de `.op1` et noter la procédure exacte (touche maintenue,
   écran affiché) : rien de tout cela n'est pilotable depuis l'ordinateur.
2. Confirmer où le firmware charge réellement un plugin envoyé en SysEx (`/yaffs2/plugins`) en
   relisant l'appareil après un envoi.
3. Noter si le disk mode change de contenu selon la version du core — le relevé ci-dessus vient
   d'un appareil dont la version n'est pas lisible en disk mode.
