<p align="center">
  <img src="docs/assets/banniere.svg" alt="OP-1 Firmware Lab — ouvrir le cerveau d'un synthé, sans le casser" width="100%">
</p>

# 🔬 OP-1 Firmware Lab — ouvrir le cerveau d'un synthé, sans le casser

L'OP-1 est un petit synthétiseur avec lequel je fais de la musique. Un jour, une question m'a pris : **qu'est-ce qu'il y a vraiment dans sa mise à jour ?** Ce dépôt est mon établi pour la démonter proprement : vérifier son intégrité, ouvrir l'archive, lire les blocs qui démarrent le processeur (un Blackfin BF524), et commencer à comprendre ce qu'il exécute.

Règle numéro un de l'établi : **on n'écrit jamais rien dans la vraie machine.** Tout se passe sur des copies, sur l'ordinateur. Le synthé, lui, continue de faire de la musique tranquillement.

> Ce que j'en retiens pour le métier : séparer très clairement **ce qui marche** de **ce qui est encore de la recherche**. D'où le tableau ci-dessous, qui ne triche pas. Et un code inconnu arrête tout, au lieu d'être ignoré en silence : mieux vaut une erreur franche qu'un faux « tout va bien ».

## État réel

| Fonction | État |
|---|---|
| Validation du CRC32 d’un conteneur .op1 | Fonctionnel |
| Lecture de l’en-tête LZMA-Alone d’un .op1 | Fonctionnel |
| Analyse des blocs .ldr BF52x (en-tête ADI 16 octets) | Fonctionnel |
| Contrôle signature 0xAD, checksum XOR et bloc FINAL | Fonctionnel |
| Chargement des blocs LDR dans un bus mémoire virtuel | Expérimental |
| Désassemblage / exécution Blackfin | Sous-ensemble expérimental |
| Émulation complète de l’OP-1 et démarrage de OP1_vdk.ldr | Non disponible |
| Flash USB d’un OP-1 | Non disponible |

Le cœur TypeScript n’est **ni cycle-accurate, ni suffisamment complet pour
valider qu’un firmware réel démarre**. Un opcode inconnu arrête maintenant
l’exécution au lieu d’être silencieusement accepté comme un NOP.

## Pourquoi ce cadrage

Les recherches publiques indiquent que l’OP-1 original utilise un
ADSP-BF524C2, pas un BF533. De plus, un fichier .op1 n’est pas directement un
flux exécutable : op1repacker le décrit comme un CRC32 little-endian suivi
d’une archive TAR compressée en LZMA-Alone. Les fichiers te-boot.ldr et
OP1_vdk.ldr se trouvent dans l’archive extraite.

Le format des blocs LDR BF52x utilisé ici suit la structure publique
ADI_BOOT_HEADER : dBlockCode, pTargetAddress, dByteCount, puis dArgument.

## Références techniques

- [op1hacks/op1repacker](https://github.com/op1hacks/op1repacker) — format du conteneur, extraction et repack.
- [Tolsi/op1dumps](https://github.com/Tolsi/op1dumps) — identification BF524, dumps et références matérielles.
- [vapier/qemu, branche bfin](https://github.com/vapier/qemu/tree/bfin) — cœur Blackfin dérivé du GNU Simulator.
- [U-Boot ldrinfo](https://github.com/wowotechX/u-boot/blob/90e231b0fc58b6539a96a9526323f0338d8849ee/cmd/ldrinfo.c) — parcours des blocs LDR.
- [U-Boot bootrom.h](https://github.com/lentinj/u-boot/blob/415d386877df49eb051b85ef74fa59a16dc17c7d/arch/blackfin/include/asm/mach-common/bits/bootrom.h) — drapeaux et structures ADI.

Le port QEMU Blackfin existant émule une carte BF537, pas la carte OP-1 BF524.
Il constitue une bonne référence CPU, mais pas un émulateur OP-1 prêt à
compiler en WebAssembly.

## Démarrage

~~~bash
npm install
npm run test
npm run build
npm run dev
~~~

Node.js 18 ou plus récent est requis.

## Éditeur hexadécimal local

Atelier & Mods → Fondations & Rack Logiciel → Éditeur hexadécimal (local). Inspection et modification bornées d'une copie binaire, diff, annulation et export expérimental `*.bin`. Voir [la procédure](docs/LOCAL_BINARY_EDITOR.md). Les vues de démonstration ne produisent aucun firmware.

## Laboratoire firmware

La commande unifiée fonctionne avec Python 3.10+ sans paquet externe :

~~~bash
python3 tools/op1lab.py inspect mon-firmware.op1
python3 tools/op1lab.py unpack mon-firmware.op1 -o firmware/extrait
python3 tools/op1lab.py repack firmware/extrait -o firmware/reconstruit.op1
python3 tools/op1lab.py compare firmware/version-a firmware/version-b
python3 tools/op1lab.py corpus corpus -o firmware/corpus-index.json
~~~

Elle refuse les chemins TAR dangereux, valide le repack après construction et
n'écrase jamais une destination existante. Voir `docs/TOOLCHAIN.md` pour la
boîte à outils et `docs/DEVELOPER_GUIDE.md` pour intervenir sur le projet.

## Désassemblage et décompilation

Au-delà de la validation de conteneur, le dépôt sait maintenant **désassembler
le firmware complet** avec un vrai décodeur Blackfin (`bfin-elf-objdump`) et en
tirer un pseudo-C navigable :

~~~bash
python3 tools/op1dis.py all firmware/OP1_vdk.ldr -o firmware/etude
python3 tools/op1dec.py firmware/etude
~~~

Chaque octet est classé (fonction prouvée, fragment reconnu par binutils,
donnée, remplissage) et le total est vérifié. La zone L1 du R246 est chiffrée
en XTEA (8 octets sur 24) : `tools/op1l1.py` la reconstruit à partir des
versions R243/R245 où elle est en clair, avec provenance par groupe et
confiance mesurée. Méthode, preuves et limites : [docs/DECOMPILATION.md](docs/DECOMPILATION.md).

## Architecture cible

1. Conserver l’analyseur web comme banc de contrôle déterministe.
2. Intégrer un moteur CPU provenant du GNU Simulator ou du port QEMU Blackfin.
3. Ajouter un modèle de carte BF524 spécifique à l’OP-1.
4. Implémenter les périphériques depuis des traces et documents vérifiables.
5. Valider le boot par tests différentiels avec des fichiers fournis localement.

Voir [docs/ROADMAP.md](docs/ROADMAP.md) pour le plan précis et
[docs/EMULATION_STATUS.md](docs/EMULATION_STATUS.md) pour les critères.

## Sécurité

L’application ne flashe rien. Une validation CRC ou LDR réussie ne rend pas un
firmware sûr pour le matériel. Aucun firmware propriétaire n’est inclus.

Projet indépendant, non affilié à Teenage Engineering.
