# Audit de l'émulation OP-1 original — 30 décembre 2026

Base examinée : `e1fb935d6bd5ac00359a56ae29a63b6bcf035ef5`. Cœur QEMU épinglé :
`vapier/qemu@ae8fe9a85080fab503230411af068507af91a36c`.
Audit statique et contre-tests isolés, pas un correctif ni un résultat de boot réel.
Ne pas publier le LDR local, les octets du firmware, les images de NAND,
les clés ou OTP ; aucune intervention matérielle dans cette mission.

## Symptôme enregistré

Le [dernier commit](https://github.com/propann/Az-OP-1-firmware-/commit/e1fb935d6bd5ac00359a56ae29a63b6bcf035ef5)
rapporte que l'extension de la fenêtre L1 a supprimé l'erreur de chargement
à 0xFFA10000. Le moteur atteint ensuite `unhandled exception type=33`,
PC 0x00000006, SP 0xFF807FB8. Dans le
[définitions CPU du fork](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/target/bfin/cpu.h#L22-L47),
33 décimal = 0x21 (instruction non définie). Le
[handler](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/target/bfin/helper.c#L34-L48)
abandonne sur toute exception système ; ce n'est pas la preuve que
l'instruction correcte manque au décodeur.

## P0 : chargeur avant périphériques

| Constat prouvé par le code | Impact / test discriminant |
|---|---|
| `op1_bf524_init` appelle `bfin_common_init` AVANT son chargeur LDR. [Upstream](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/bfin/bfin_boards.c#L99-L145) tente ELF puis charge le fichier brut en SDRAM à 0 si ELF échoue. | Double chargement ; l'en-tête peut être pris pour des instructions. Séparer création CPU/mémoire/périphériques et chargement ELF/brut, conserver les machines BF537 inchangées. Vérifier mémoire à 0 sur une fixture dont aucun bloc ne cible 0. |
| Le [patch OP-1](../native/patches/qemu-op1-bf524.patch) fait `env->pc = target` sur FINAL et retourne immédiatement. Les parseurs TS et Python reproduisent ce choix. | Aucun fondement pour assimiler FINAL à point d'entrée ; `op1emu` démarrage LDR utilise FIRST pour choisir le PC. Vérifier FIRST/IGNORE/INIT/FINAL selon ADI et séquence de DXE. Ne jamais fixer PC arbitrairement à 0 ou 0xFFA00000. |
| FINAL est testé avant lecture du payload. Python/TS déclarent un payload de taille 0 pour FINAL, et laissent les octets de fin. | Un FINAL avec données est perdu et sa troncature peut être déclarée valide. Lire/valider/charger la charge utile avant de traiter la fin. Distinguer padding/trailers documentés des suffixes inconnus. |
| FILL utilise `argument & 0xff` (C/TS), et C alloue `count` sans limite. | Un motif 0x12345678 répété sur 8 octets doit être confronté à ADI et au modèle de référence, qui applique des mots 32 bits. Tester aussi FILL+FINAL, IGNORE+FILL et tailles hors limites, pas de gigantesque allocation. |
| INIT est reconnu dans l'inventaire mais non exécuté dans notre chargeur. | La séquence d'initialisation peut être indispensable. Un plan de chargement doit représenter les phases DXE/INIT, ou refuser explicitement les combinaisons non prises en charge. |
| Le fork reset CPU remet PC à 0xEF000000. | Vérifier le PC réellement observé après reset et juste avant la première instruction ; conserver l'entrée dans la logique de reset machine pour le mode LDR direct, sans confondre reset matériel et lancement de test. |

Hypothèse prioritaire : 0x00000006 est compatible avec un PC initial bas et
l'exécution d'octets de l'en-tête brut. On doit comparer première instruction,
mémoire à l'adresse 0 et PC initial après reset avant de conclure. Une
branche de l'application peut aussi atteindre une adresse basse ; ne pas
présenter cette hypothèse comme prouvée.

Références : [manuel ADI BF52x, chapitre 17](https://www.analog.com/media/en/dsp-documentation/processor-manuals/ADSP-BF52x_hwr_rev1.2.pdf),
[guide loader ADI, section 3](https://www.analog.com/media/en/dsp-documentation/software-manuals/cces-loaderutilities-manual.pdf),
[chargeur op1emu](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/src/loader/ldr.cpp),
[exécution des DXE](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/gui/main.cpp#L41-L81).
Ce dernier est une référence de comportement, pas une spécification stricte :
son analyseur accepte notamment des trailers, et ne valide pas les checksums
de signature dans l'exemple de test. Ne pas recopier ses lacunes.

## P1 : mémoire et interruptions

La [figure 3 de la datasheet ADI](https://www.analog.com/media/en/technical-documentation/data-sheets/ADSP-BF522_BF523_BF524_BF525_BF526_BF527.pdf#page=5)
décrit trois segments L1 instruction :
- A : 0xFFA00000–0xFFA07FFF (32 Kio)
- B : 0xFFA08000–0xFFA0BFFF (16 Kio)
- réservé : 0xFFA0C000–0xFFA0FFFF (16 Kio)
- SRAM/cache : 0xFFA10000–0xFFA13FFF (16 Kio)

La fenêtre continue de 80 Kio autorise à tort une zone réservée de 16 Kio.
La carte de référence [op1emu CPU](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/src/cpu/cpu.cpp#L140-L148)
distingue les trois parties ; elle modélise 128 Mio de SDRAM alors que
nous avons 64 Mio. La [fiche officielle Teenage Engineering OP-1 original](https://teenage.engineering/products/op-1/original/modules)
confirme 64 MB de SDRAM basse consommation (12 ns) et 512 MB de flash NAND.
Conserver donc 64 Mio comme profil mémoire cible ; les 128 Mio d'op1emu
sont un choix d'émulation, pas une preuve de capacité physique.

Le fork QEMU modèle effectivement MMU/EVT/trace, mais son initialiseuse
de périphériques système est décrite comme spécifique BF537 et se limite
à PLL/SIC/UART. Pas de modèle complet OP-1, ni de SD RAM/EBIU, DMA,
timers, NAND, GPIO, USB, PPI, SPORT ni codec fidèlement reliés.
Son handler interrompt l'exécution sur toute exception système.
Après validation P0, tester vecteurs, IRQ, masques, retour d'exception,
puis première MMIO qui bloque. Éviter les registres fictifs toujours prêts.

Le cœur TS est une fixture, pas le moteur natif : `memoryBus.ts` ne couvre
que la première banque L1 instruction et une partie des L1 data, et renvoie
zéro pour des MMIO inconnues ; `op1VirtualMachine.ts` marque booté après
chargement avant une seule instruction. Séparer loaded/running/boot_ok
et afficher explicitement les sorties de démo.

## P2 : ne pas réinventer l'émulateur complet

[op1emu/op1emu](https://github.com/op1emu/op1emu/tree/264957068266078e5da1d6d298a6e900375aab47)
(MIT racine, licences des dépendances à vérifier) est spécialisé OP-1
original ; son architecture prévoit mémoire, DMA, GPIO, timers, NAND,
audio SPORT, affichage PPI, frontend headless, WASM. Son auteur rapporte
avoir atteint le menu synthé et obtenu de l'audio avec firmware R246
légalement fourni et environnement complet ; nous ne l'avons pas vérifié
sur notre machine. Voir [état NAND](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/docs/nand-provisioning.md).
Un firmware de mise à jour .op1 seul n'est pas une image NAND bootable ;
conserver ces deux scénarios séparés. N'utiliser que fichiers locaux
autorisés, sans obtenir ni publier des données protégées.

Recommandation : essayer op1emu en parallèle comme backend externe,
pas copier son arbre dans le dépôt. QEMU reste laboratoire de CPU et
comparaison différentielle. Utiliser uniquement des fixtures synthétiques
pour la qualification initiale ; op1emu possède
[des tests de parser](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/tests/ldr_parser_test.cpp)
et [un smoke LDR](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/tests/ldr_smoke.py).
Pas de backend de production déclaré avant démarrage reproductible et
sorties provenant réellement du firmware.

## Ordre de mission Vibe — sur le poste ayant déjà construit QEMU

1. Lire AGENTS.md ; fetch main, relever SHA et binaire QEMU existant,
   versions, SHA-256 du binaire. Dossier de recette distinct. Pas de
   recompilation globale avant vérification du cache.
2. Sur un LDR synthétique signé/checksummé : FIRST et FINAL à des adresses
   distinctes, FINAL avec charge utile, FINAL tronqué, FILL non uniforme,
   INIT, IGNORE, limites mémoire et trous réservés. Prouver rouge sur les
   parseurs anciens, vert sur les nouveaux. La fixture en cours ne teste
   que FIRST/FINAL de même adresse avec FINAL vide.
3. Corriger le pipeline natif et les parseurs, documenter précisément les
   modes LDR pris en charge. Capturer une trace de chargement par bloc,
   source offset/destination/taille/flags et décision d'entrée.
4. Recette démarrage `-S` sur fixture, monitor ou GDB : PC après reset,
   mémoire à 0 et à l'entrée, 10–100 premières instructions, état EVT.
   Prouver qu'un non-ELF n'est plus copié à 0 par le loader générique.
   Tester machine BF537 séparément. Activer `-d in_asm,cpu,int,guest_errors,unimp`
   en fenêtre courte avec timeout et log privé, pas de trace illimitée.
5. Avec le te-boot.ldr personnel déjà disponible sur le poste, comparer
   ancien/nouveau au premier défaut. Rapporter seulement empreinte, offsets
   et flags de blocs, PC/exception, et catégorie MMIO. Ne pas envoyer les
   octets issus du firmware, traces opaques volumineuses ou données privées.
6. Si exception 33 persiste après validation de l'entrée, confirmer
   opcode/PC localement avec le désassembleur bfin-elf et op1emu/bcore,
   puis distinguer erreur de décodage, mémoire, reset et exception légitime.
   Ne pas convertir l'opcode en NOP et ne pas falsifier la réussite.
7. Qualification op1emu externe : tests synthétiques et mode headless au
   commit épinglé, compte rendu des dépendances et états. Interface
   versionnée pour run/pause/step, états, logs, framebuffer et son
   exclusivement émis par le backend réel. Aucun flash, aucune clé/dump,
   aucun changement de projet Mother ou de production.

Livraison : branche dédiée, tests et rapport avant/après, aucune fusion
automatique. Le jalon P0 est atteint quand le chargeur s'exécute correctement
sur plusieurs fixtures indépendantes, pas seulement quand une faute change.

## Contre-tests exécutés le 30 décembre

Fixtures entièrement synthétiques, headers ADI 16 octets avec XOR correct,
source main `e1fb935`. Python appelle `tools.op1lab.parse_ldr`, TS appelle
`LdrParser.parse/loadIntoMemory` dans Vitest ; C compile la fonction
`op1_load_bf52x_ldr` extraite textuellement du patch avec un harnais qui
journalise les appels `address_space_write`, sans lancer QEMU ni exécuter
la moindre instruction Blackfin. Référence : `ldr.cpp/.h` non modifiés,
récupérés au commit op1emu épinglé, compilés avec C++17 et appelés sur les
mêmes fichiers. Le test Vitest de diagnostic passe parce qu'il constate le
comportement existant, ce n'est pas une validation du chargeur.

| Fixture | Python | TS / C (résultats identiques) | op1emu |
|---|---|---|---|
| FIRST 0xFFA00000 DATA 4 octets, FINAL 0xFF900000 DATA 4 | valide, 4 trailing, hash FINAL nul, entrée FF900000 | valide, 4 octets de FIRST chargés, FINAL ignoré, PC FF900000 | les deux charges utiles lues |
| Même, FINAL tronqué à 1 octet | valide, 1 trailing, hash FINAL nul | valide, aucune écriture FINAL | refus |
| FIRST, FILL 8 octets arg 0x12345678, FINAL vide | valide | 78 78 78 78 78 78 78 78 | 78 56 34 12 78 56 34 12 |
| FIRST puis FILL+FINAL, arg identique | valide | FILL entièrement ignoré, PC FF800000 | 8 octets générés comme motif 32 bits |
| FIRST à 0xFFA00000, FINAL vide à 0 | valide, entrée 0 | valide, PC 0 | parser lit les blocs, exécuteur choisit FIRST |

Les données arbitraires de ces tests ne sont pas un programme exécutable ;
aucun fichier du synthétiseur n'a été lu. Les cas confirment
l'insuffisance du traitement de FINAL et FILL, et le choix d'entrée
effectivement erroné sur la fixture FIRST/FINAL distincte. La double
copie QEMU et l'exception de te-boot restent à reproduire dans le
vrai moteur.

Génération indépendante des headers en Python :
```python
import struct
def header(flags, address, count, argument=0):
    b = bytearray(struct.pack("<IIII", 0xAD000000 | flags, address, count, argument))
    b[2] = 0
    for i, x in enumerate(b):
        if i != 2:
            b[2] ^= x
    return bytes(b)
first = header(0x4000, 0xFFA00000, 4) + bytes.fromhex("11223344")
final = header(0x8000, 0xFF900000, 4) + bytes.fromhex("55667788")
fill = header(0x0100, 0xFF800000, 8, 0x12345678)
cases = {
    "final-data": first + final,
    "final-truncated": first + final[:-3],
    "fill-pattern": first + fill + header(0x8000, 0xFFA00000, 0),
    "fill-final": first + header(0x8100, 0xFF800000, 8, 0x12345678),
    "final-empty": first + header(0x8000, 0, 0),
}
```

Suite urgente : introduire des tests de régression rouges sur ces
fixtures avant de corriger les trois implémentations. Le reste de la
qualification native exige le binaire existant sur le poste Vibe.


## Complément d'audit — mémoire physique et format de travail NAND

Source fabricant : [Teenage Engineering, OP-1 original — hardware](https://teenage.engineering/products/op-1/original/modules).
Il ne faut pas confondre RAM de travail (volatile), stockage intégré NAND
(non volatile) et SRAM interne du BF524.

| Ressource | Profil OP-1 original | Effet attendu dans le laboratoire |
|---|---|---|
| SDRAM externe | 64 Mo officiels | 64 Mio mappés de 0 jusqu'à 0x03FFFFFF ; 0x04000000 hors RAM. Le profil de référence op1emu mappe 128 Mio, ne pas recopier cette valeur sans raison. |
| SRAM instruction L1 | 64 Kio effectivement mappés (32 + 16 + 16), avec trou de 16 Kio | Pas de fenêtre contiguë 80 Kio ; tester accès au dernier octet de chaque zone et refus du trou. |
| SRAM données L1 | Deux banques de 32 Kio chacune, dont partie SRAM/cache selon contrôle | Cartographier séparément les plages, ne pas simuler un cache absent par un changement de mémoire globale. |
| Scratch SRAM | 4 Kio | 0xFFB00000–0xFFB00FFF. |
| NAND | 512 Mo officiels ; le modèle MT29F4G08 (4 Gbit) d'op1emu emploie 262 144 pages de 2048 octets + 64 octets auxiliaires OOB | 536 870 912 octets de données + 16 777 216 d'OOB = 553 648 128 octets (528 Mio). L'image attendue par op1emu a deux zones séparées, pas des pages alternées data/OOB. |

Source géométrie : [op1emu documentation NAND](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/docs/nand-provisioning.md#L1-L12). Le fabricant
[Micron](https://www.micron.com/products/storage/nand-flash/slc-nand/part-catalog/part-detail/mt29f4g08abbdahc-it-d)
confirme la famille 4 Gbit, x8 et technologie SLC. Le suffixe d'une puce
particulière et son boîtier ne sont pas prouvés pour tous les OP-1 : pas de
recommandation d'achat/remplacement de chip sans relever le marquage réel.
Aucune lecture, création ou publication d'une image de NAND personnelle
n'est nécessaire pour les essais de structure ; fixtures de pages synthétiques.

### P0 bis — preuve statique du chargement différé et du risque au reset

Le [chargeur générique QEMU](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/core/loader.c#L119-L141)
ne fait pas seulement une copie brute immédiate : `load_image_targphys_as`
programme l'image via `rom_add_file_fixed_as`. La
[fonction rom_reset](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/core/loader.c#L1250-L1300)
copie ce contenu enregistré dans la mémoire au reset. La
[finalisation machine](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/core/machine.c#L1577-L1602)
enregistre ces opérations puis déclenche le reset inaugural.

**Conséquence** : le flux LDR générique à l'adresse zéro peut être appliqué
*après* les écritures décodées de notre chargeur. Si un bloc veut charger la
SDRAM basse, il risque aussi de voir sa charge utile écrasée au reset. Ce
n'est donc pas qu'un problème de bon PC. En revanche, la trace effective
du poste Vibe n'est pas disponible et ne prouve pas encore qu'il y a eu
écrasement de ce bloc du firmware précis.

Contre-test natif isolé à faire en plus des cinq précédents :

1. Utiliser uniquement une fixture synthétique à données connues, avec un
   bloc DATA dans la SDRAM basse de marqueur différent de l'en-tête brut,
   FIRST/FINAL distincts et une boucle minimale valide si le CPU est lancé.
2. Journaliser les écritures du chargeur OP-1 et vérifier à l'arrêt initial
   (`-S`) avec le moniteur la SDRAM basse, la zone d'entrée et le PC.
3. Vérifier `loader_write_rom` via `-trace help`, puis activer l'événement
   s'il est disponible. La
   [déclaration d'événement](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/core/trace-events#L2)
   donne adresse et taille et permet de distinguer l'écriture du ROM loader
   du chargement LDR direct. Sur la machine OP-1 fixée, aucune copie
   générique à zéro attribuée au fichier LDR ne doit subsister.
4. Redémarrer la fixture et vérifier mêmes états au second reset. Ne pas
   masquer un échec en forçant manuellement le PC. Vérifier que les
   machines BF537 historiques gardent leur fonctionnement ELF/brut.
   Le CPU Blackfin est initialisé au reset à 0xEF000000 selon
   [cpu.c](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/target/bfin/cpu.c#L42-L73) ;
   la finalisation machine ne couvre que les appareils reliés à son
   arbre de bus. L'état CPU effectivement restauré doit être mesuré,
   pas déduit du seul appel de reset.

Un autre constat statique : le C teste FILL avant IGNORE, donc une
combinaison des deux atteint l'écriture mémoire en C (tant que FINAL
n'est pas présent), alors que TS la saute. Il faut refuser les
combinaisons non documentées ou leur donner un contrat commun
indépendamment du traitement de FINAL/INIT. Ne pas inventer la sémantique
d'un drapeau.

### P1 bis — périphériques annoncés mais réellement factices

| Composant dans le fork QEMU épinglé | Constat statique concret | Test/ordre de correction |
|---|---|---|
| [SIC](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/bfin/bfin_sic.c#L62-L100) | Les écritures ne font que tracer, les lectures retournent zéro ; aucun traitement des masques, source IRQ et réveil. | Test avec fixture qui écrit/lit IMASK0/IMASK1 ; oracle ADI et op1emu. Tester IRQ avec un timer synthétique, assertion puis acquittement. |
| [MMU](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/bfin/bfin_mmu.c#L78-L110) et [CPLB/TLB](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/target/bfin/helper.c#L50-L72) | Les MMIO CPLB ignorent les écritures et renvoient zéro ; le helper donne une translation identique, n'interprète pas les tables. | Tester registres et permissions indépendamment du boot ; signaler un accès non supporté plutôt que déclarer MMU fonctionnelle. |
| [PLL](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/bfin/bfin_pll.c#L41-L99) | CHIPID fixé à 0x1234, état PLL constant au reset, pas d'évolution démontrée du verrouillage. | Ne pas placer des constantes supposées pour franchir les boucles ; confronter aux valeurs/reset et transitions documentées BF524. |
| [EVT](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/bfin/bfin_evt.c#L20-L72) | Registres vecteurs présents en stockage, mais pas de lien démontré avec exécution du handler. L'exception système reste un abort. | Fixture avec vecteur connu, vérification de prise en compte et retour d'interruption ; la simple relecture d'un registre ne suffit pas. |

**Attention au traçage SIC lui-même** : le tableau des noms de SIC
du fork contient 10 entrées (indices 0 à 9). Or
[mmr_name(off)](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/hw/bfin/bfin_devices.h#L13-L22)
indexe sans contrôle de bornes sur `off/4`, tandis que la structure
BF52x comporte un deuxième groupe. L'offset 0x4C de SIC_IMASK1
est indice 19. Il est donc dans la plage déclarée de MMIO,
mais hors du tableau utilisé pour le nom de trace ; risque statique
de lecture hors limites du processus hôte (aucun crash reproduit).
Avant d'activer la trace SIC détaillée, borner la résolution de noms
et nommer les deux banques, sinon afficher l'adresse seule.
Référence de comportement du second groupe :
[op1emu SIC](https://github.com/op1emu/op1emu/blob/264957068266078e5da1d6d298a6e900375aab47/src/cpu/sic.cpp#L22-L67).
La [documentation ADI, chapitre 4](https://www.analog.com/media/en/dsp-documentation/processor-manuals/ADSP-BF52x_hwr_rev1.2.pdf)
décrit également les deux séries de masques, pending et routage des
interruptions.

**Preuve manquante dans les logs existants** : `-d guest_errors,unimp`
n'est pas équivalent à l'activation des événements trace. Les
[événements bfin_reg_memory_read/write](https://github.com/vapier/qemu/blob/ae8fe9a85080fab503230411af068507af91a36c/trace-events#L33-L35)
sont explicitement séparés : le read donne adresse/nom/largeur, sans
valeur lue ; le write ajoute la valeur. Après sécurisation des noms,
vérifier leur disponibilité via `-trace help` puis activer les
événements dans une session bornée. Pour un read il faut instrumenter
la valeur retournée, associer le PC à chaque accès, et enregistrer les
codes d'arrêt. Ne pas conclure « aucune MMIO » sur absence de message
dans la sortie actuelle.

Ces constats proviennent directement du code épinglé et des
spécifications ; aucun QEMU complet, firmware, dump ou OP-1 physique
n'a été exécuté pour ce complément. La prochaine cible est d'abord
le chargeur/initialisation validés en natif, ensuite la première
exception ou MMIO distincte. Un faux succès de lecture MMIO à zéro
ne constitue pas un progrès.
