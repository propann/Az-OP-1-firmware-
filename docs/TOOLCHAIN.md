# Boîte à outils d'étude

`make check-tools` indique ce qui est présent. Aucune dépendance optionnelle
n'est téléchargée automatiquement.

| Besoin | Outil | Statut / usage |
|---|---|---|
| Conteneur OP-1 | `tools/op1lab.py` | Intégré, stdlib, strict, testé |
| Référence repack | [op1repacker](https://github.com/op1hacks/op1repacker) | MIT, référence des paramètres LZMA |
| Identification | `file`, `xxd`, `strings`, `sha256sum` | Outils système recommandés |
| Archives | Python `tarfile`/`lzma`, `tar`, `xz` | Inspection croisée |
| Différences | `diff`, `diffoscope` | Comparaison fichiers/arborescences |
| Recherche de signatures | [binwalk](https://github.com/ReFirmLabs/binwalk) | Optionnel; valider ses extractions |
| Analyse ELF | GNU `readelf`, `objdump` | Utile aux artefacts ELF; un LDR n'est pas un ELF |
| Désassemblage Blackfin | GNU Binutils Blackfin historique | À figer en conteneur; disponibilité moderne variable |
| Émulation CPU | [vapier/qemu `bfin`](https://github.com/vapier/qemu/tree/bfin) | Backend retenu, fork expérimental |
| Analyse interactive | [radare2](https://github.com/radareorg/radare2), [Rizin](https://github.com/rizinorg/rizin) | Vérifier le support Blackfin de la version installée |
| Reverse engineering | [Ghidra](https://github.com/NationalSecurityAgency/ghidra) | Libre; Blackfin exige un module processeur tiers à valider |
| Alternative IDA | [Blackfin IDA Pro Plugin](https://github.com/op1hacks/Blackfin-IDA-Pro-Plugin) | Plugin GPL-2.0; IDA reste propriétaire |
| Données matérielles | [Tolsi/op1dumps](https://github.com/Tolsi/op1dumps) | Source de recherche sans licence déclarée; ne rien vendoriser |

## Installation de base Debian/Ubuntu

```bash
sudo apt install python3 git make file xxd xz-utils binutils diffutils
```

`pkg-config`, GLib et les paquets de compilation exigés par la version QEMU
épinglée sont contrôlés dans `native/build-qemu-bfin.sh`. Utiliser le script et
ne pas remplacer silencieusement la branche par un QEMU récent dépourvu de la
cible Blackfin.

## Outils à ne pas confondre

- `strings` et Binwalk trouvent des indices, pas des preuves de contrôle de flux.
- Un désassembleur Blackfin ne fournit pas la carte de la machine OP-1.
- Un repack structurellement valide n'est pas certifié installable.
- Les dumps NAND/OTP peuvent contenir des données uniques ou propriétaires.
- Aucun outil optionnel n'autorise à publier le firmware étudié.

## Chaîne bfin-elf : recette vérifiée le 2026-12-30

`tools/build_az_drive.py --mode cross` exige **exactement** gcc `13.3.0`, cible
`bfin-elf`, `ld` `2.42`. Aucune distribution ne fournit cette combinaison : il
faut la construire, ce que fait `native/build-bfin-toolchain.sh`.

Point important, contrairement à une idée répandue : **aucun patch n'est
nécessaire**. GCC 13.3.0 configure et compile encore pour `bfin-elf` (la cible a
été annoncée obsolète, mais elle est présente et fonctionnelle). Constat mesuré
sur Debian 13 / GCC hôte 14.2 : binutils 1 min, GCC 9 min, C + libgcc seulement.

    native/build-bfin-toolchain.sh                      # télécharge et construit
    ARCHIVES_DIR=/chemin/archives native/build-bfin-toolchain.sh   # archives déjà là

Piège vérifié : `export MAKEINFO=true` (recette d'origine) **ne suffit pas**. Les
Makefiles de binutils écrasent la variable et la compilation meurt sur
`doc/bfd.info: Error 127` faute de `makeinfo`. Le script passe donc
`MAKEINFO=true` sur la ligne de commande de `make`.

Mesure du 2026-12-30 sur DELTA (Debian 13) : la chaîne construite vit dans `/opt/bfin-elf`,
`bfin-elf-gcc (GCC) 13.3.0`, `bfin-elf-ld` 2.42, `libgcc.a` sous
`/opt/bfin-elf/lib/gcc/bfin-elf/13.3.0/`. Elle a servi telle quelle à empaqueter un vrai plugin
(`plugins/rythmes` → **21 620 octets**, image 17 248 octets, 219 relocations), vérifié identique
octet pour octet à un lien `bfin-elf-ld` aux deux bases de `tools/kennel/test_plugin_format.py`.
Le `.knl` obtenu est relu par l'atelier (`knlFormat.validateKnl` → `ok`). Détail :
`docs/PLUGIN-RYTHMES.md`, section « Le `.knl` ».

## Poste isolé (sans git ni réseau)

`native/build-qemu-bfin.sh` sait fonctionner hors-ligne ; trois choses doivent
être fournies à la main, car meson et le clone git ne peuvent rien télécharger :

| Élément | Pourquoi | Variable |
|---|---|---|
| archive de source QEMU au commit épinglé | pas de `git clone` possible | `QEMU_SRC_ARCHIVE` |
| `subprojects/keycodemapdb`, `slirp`, `berkeley-softfloat-3` | meson les récupère par git | `SUBPROJECTS_DIR` |
| `meson`, `ninja`, `pkg-config`, en-têtes GLib et pixman | `./configure` en a besoin | paquets système |

    QEMU_SRC_ARCHIVE=/chemin/qemu-ae8fe9a.tar.gz \
    SUBPROJECTS_DIR=/chemin/subprojects \
    OP1_SKIP_QEMU_TESTS=1 native/build-qemu-bfin.sh

`OP1_SKIP_QEMU_TESTS=1` neutralise `subdir('tests')` : `tests/fp` réclame un
`berkeley-softfloat-3` dont l'archive amont n'expose pas `meson.build`, alors
que l'émulateur bfin n'en dépend pas. `OP1_CONFIGURE_ONLY=1` s'arrête après
`./configure`, pour valider une recette sans payer la compilation.

Vérifié de bout en bout sur Debian 13 isolée : `qemu-system-bfin` 8.2.50 listant
`op1-bf524`, et `build_az_drive.py --mode cross` en `status: pass`.
