# Installer un plugin par USB MIDI (protocole `devupd`)

> État au 2026-12-30. Le **transport est écrit et testé hors matériel** ; l'interface ne l'appelle
> pas encore et **rien n'a été envoyé à l'appareil**. Ce fichier dit ce qui est vrai, ce qui est
> supposé, et ce qu'il reste à faire.

Un plugin ne s'installe pas en copiant un fichier sur `F:` : le mode disque n'expose pas
`/yaffs2/plugins`. Le chemin réel est l'update par SysEx du firmware Hundekraft, celui que la page
*Your plugins* de l'atelier Hundekraft utilise. Le protocole est décrit côté appareil dans
`docs/inventory.md` du SDK et côté hôte dans `tools/op1push.py`.

## La trame

Dans les deux sens :

```
F0 00 20 76 7D  cmd  seq_lo  seq_hi  <charge utile en 7 bits>  F7
```

- `00 20 76` = Teenage Engineering, `7D` = sous-identifiant de l'update ;
- `seq` sur 14 bits, incrémenté à chaque message, renvoyé tel quel dans la réponse ;
- la charge utile est empaquetée en 7 bits : un octet de poids forts par groupe de 7 octets
  (`pack7` / `unpack7`) ;
- une réponse porte `cmd | 0x40` et commence par l'octet d'état : `0 ok, 1 format, 2 state,
  3 path, 4 size, 5 offset, 6 crc, 7 io, 8 full, 9 wait key`.

| cmd | Sens | Charge utile | Réponse |
|---|---|---|---|
| 1 `HELLO` | hôte → appareil | — | u32 version (1), u8 capacités (facultatif) |
| 2 `BEGIN` | hôte | u32 taille, u32 CRC-32, chemin, NUL | état |
| 3 `DATA` | hôte | u32 décalage, octets | état, u32 octets écrits |
| 4 `END` | hôte | — | état |
| 5 `COMMIT` | hôte | — | 9 tant que la touche n'est pas pressée, puis 0 |
| 6 `ABORT` | hôte | — | état (staging vidé) |

Un chemin de plugin accepté par l'appareil : `plugins/<fichier>.knl` ou `.op1p`, un seul niveau,
pas de nom caché, pas de `te-boot`, au plus 63 caractères.

## Ce que fait notre code

`src/studio/devupd.ts` — le protocole seul, sans port MIDI ni horloge :

| Élément | Rôle |
|---|---|
| `pack7`, `unpack7` | l'empaquetage 7 bits |
| `buildDevupdMessage(cmd, seq, payload)` | un message complet |
| `parseDevupdReply(message)` | une réponse, ou `null` si ce n'est pas la nôtre |
| `beginPayload(size, crc, path)` | la charge utile de `BEGIN` |
| `pluginPathAllowed(path)` | les chemins que l'appareil prend |
| `DevupdSession` | la session : `start()`, `onReply()`, `onTimeout()`, `status` |

La session suit `op1push.py` : `HELLO`, `ABORT` (staging vidé), puis par fichier `BEGIN`,
`DATA` pipelinés (fenêtre 8, 192 octets par bloc), `END`, et enfin `COMMIT`. Une réponse `5` à un
`DATA` veut dire « trou » : l'appareil donne le nombre d'octets écrits et on repart de là. Un
silence prolongé renvoie ce qui n'est pas confirmé, pas la fenêtre entière. Après huit essais sans
réponse, la session échoue avec une raison lisible.

## Ce qui est prouvé, et comment

`npm test` (fichier `src/studio/devupd.test.ts`, 11 tests) :

| Preuve | Comment |
|---|---|
| trames conformes au host de référence | vecteurs calculés avec `tools/op1push.py` du SDK 3.3.3 : `pack7`, `HELLO`, `ABORT`, `BEGIN` d'un vrai fichier |
| lecture d'une réponse, refus du reste | `parseDevupdReply` sur une réponse, une requête, la demande d'identité |
| dépôt complet de deux fichiers | appareil simulé : taille et CRC vérifiés, octets reçus identiques à l'envoi |
| reprise après un bloc perdu | le bloc 2 disparaît, la session repart de l'octet confirmé et finit `done` |
| refus de chemin | `BEGIN` → état 3, la session échoue en le disant |
| silence total | huit essais puis échec explicite |
| annulation sur l'appareil | `COMMIT` → 9, puis 2 : la session dit « annulé », pas « envoyé » |

Ce qui **n'est pas** prouvé : aucun message n'a été écrit sur un port MIDI réel, aucun appareil
n'a répondu. Le comportement du firmware (fenêtre réelle, délai de réponse, taille maximale
tolérée par son entrée USB) est celui de sa documentation et du host de référence, pas une mesure.

## Ce qu'il reste à faire

1. **Brancher le port** : `DevupdSession` a besoin d'un écrivain (`output.send`) et d'un lecteur
   (messages entrants, filtrés par `parseDevupdReply`), plus d'un minuteur pour `onTimeout()`.
   L'écran doit dire où l'on en est (fichier, octets, état) et **ne jamais écrire « installé »**
   avant le `COMMIT` à 0 : c'est l'appareil qui redémarre et applique, pas nous.
2. **Vérifier la taille des messages sur l'appareil.** `op1push.py` envoie 192 octets par `DATA`
   (233 octets avec la trame) ; `docs/inventory.md` note que l'entrée USB de l'appareil s'arrête
   sur les SysEx de plus de 96 octets pour les commandes d'inventaire. À confirmer par une mesure
   avant de conclure, et `maxData` est un réglage de la session.
3. **Un essai opérateur**, avec un `.knl` dont on connaît le CRC-32 :
   `plugins/rythmes.knl` fait 47 336 octets, CRC-32 `0xC83AA83C`. Sur l'appareil : choisir
   [T1] pour appliquer, puis vérifier que le plugin apparaît dans les séquenceurs.
4. **Ne pas confondre** ce CRC-32 (le fichier entier, celui de `BEGIN`) avec le CRC de l'en-tête
   `KNPL` (`0xC009E6BA` pour le même fichier), qui couvre l'image chargée.

Aucune de ces étapes n'autorise à écrire dans l'OTP ni à flasher le cœur : l'update de plugin ne
touche que `/yaffs2/plugins`.
