# Veille communautaire — idées « plus de stockage » sur l’OP-1 original (2027-01-01)

Constat matériel documenté publiquement : OP-1 original = **ADSP-BF524 ~400 MHz**, **~64 Mo SDRAM**, **~512 Mo NAND**, port USB utilisé en **device** : mode disque `F:` en USB mass-storage *device* (Shift+COM puis T3), MIDI/audio USB device. Le BF524 sait théoriquement faire de l’USB OTG host, mais rien dans le firmware stock ni dans la communauté ne montre un host MSC actif sur l’OP-1 original.

Sources publiques consultées le 2027-01-01 : datasheet ADSP-BF52x, photos internes FCC `Z23TE2A1`, guides TE, Reddit r/OP1users, OP-Forums, GitHub `op1hacks`, `op1emu`, `op1-mod`, `op1r-src`, `opus`, `Tolsi/op1dumps`.

## Qui a eu la même idée, et où

| Idée / discussion | Source | Ce qui en ressort |
|---|---|---|
| « OP-1 Hard drive mod ? » | Reddit r/OP1users `6rjjy8` | Stockage ~512 Mo ; remplacer/agrandir le disque interne n’est pas simple ; firmware+hardware limitent. |
| « Internal Storage? » | Reddit r/OP1users `7k1ggo` | Même constat : NAND soudé, pas de slot prévu. |
| « Installer un driver 256 Go dans l’OP-1 ? » | Reddit r/OP1users `9jnlig` | Consensus : non pratique ; même avec une puce plus grosse, le firmware ne l’exploiterait pas forcément. |
| « Increase storage capacity for more user samples? » | Reddit r/OP1users `16l63x4` | Pas de mod connu ; contourner par gestion des samples / OP-1 Field qui annonce >5,7 Go. |
| USB host / MIDI host sur OP-1 | OP-Forums thread « Custom Firmware on the OP-1 » p.40-43 | Le BF524 mentionne USB OTG host, mais la variante OP-1 ne l’expose pas ; activer l’host = gros chantier firmware, non supporté. |
| Backup sans ordinateur sur la route | OP-Forums `7620` : RAVPower file hub + SD/USB | Contournement concret : hub de fichiers USB qui copie la carte interne vers SD/USB, sans ouvrir l’OP-1. |
| OP-1 comme unité de production autonome | OP-Forums `2966`, guide USB-MIDI `3374` | L’OP-1 ne sait pas être host USB MIDI tout seul sans matériel/firmware additionnel. |
| Archives firmware et notes disk mode | GitHub `op1hacks/op1-fw-archive` | Disk mode = device ; éject USB, conso USB, détection chargeur ; aucune extension de stockage. |
| Mods firmware 246 : op1-mod, op1r-src, OPUS 1/2, Hundekraft | GitHub `j3threejay/op1-mod`, `pcppcp/op1r-src`, `LizardMan245/opus`, OP-Forums `32014`, `opus-op1.pages.dev` | Ajoutent moteurs/effets/plugins via fichiers `.opmod/.op1p/.knl` copiés en mode disque ; ne changent pas la limite 512 Mo. Mémoire plugins ~6 Mo, disque fichiers 512 Mo. |
| Remplacement/réparation NAND + OTP | GitHub `Tolsi/op1dumps`, Reddit r/OP1users aide OP-1, r/AskElectronics | NAND en BGA remplaçable seulement avec station air chaud + ECC + dumps OTP ; OTP non modifiable une fois écrit ; risque de brick réel. Ne contient pas de dump copié ici. |
| Émulation | GitHub `op1emu/op1emu` | Fait tourner le firmware sur NAND émulé, USB côté hôte d’émulation ; utile pour prototyper, mais pas un mod physique. |
| Teardown / PCB | FCC `Z23TE2A1` internal photos, iFixit OP-1 | Base pour repérer test-points/broches libres avant toute soudure. |

## Synthèse

1. **Aucun mod public et fonctionnel** n’a été documenté pour ajouter un lecteur SD ou passer l’OP-1 original en USB host MSC. La communauté a surtout contouré : mode disque `F:`, gestion des samples, hub de fichiers externe type RAVPower, ou passage à l’OP-1 Field (>5,7 Go annoncés).
2. Les mods 246 (OPUS, op1r, op1-mod, Hundekraft) enrichissent le firmware et utilisent le disque USB existant, mais restent bornés par la NAND 512 Mo et la RAM plugin ~6 Mo.
3. La voie hardware « plus de stockage » reste ouverte mais inédite côté OP-1 original : **microSD en SPI** si des broches SPI/CS/3,3 V sont accessibles, ou **USB OTG host** si VBUS/ID sont câblables — dans les deux cas, il faut écrire la stack côté firmware et prototyper d’abord en émulation.
4. Remplacer la NAND est faisable en réparation BGA avec outils ECC/OTP (`Tolsi/op1dumps`), mais risqué et non recommandé pour un produit ; l’OTP ne se réécrit pas.

## Sources principales

- Datasheet ADSP-BF522/523/524/525/526/527 — Analog Devices : USB OTG, SPI, EBIU/SDRAM.
- FCC internal photos OP-1 `Z23TE2A1` : `https://fccid.io/Z23TE2A1/Internal-Photos/INTERNAL-PHOTOS-1604308`
- TE OP-1 original modules/guides : `https://teenage.engineering/products/op-1/original/modules`
- Reddit r/OP1users : `6rjjy8`, `7k1ggo`, `9jnlig`, `16l63x4`, `uxsya3` (Field >5,7 Go), `1m5q9a9` (aide réparation).
- OP-Forums : `4283` (custom firmware p.40-43), `32014` (OPUS), `7620` (backup sans PC RAVPower), `2966`, `3374`.
- GitHub : `op1hacks/op1-fw-archive`, `op1hacks/docs`, `op1emu/op1emu`, `j3threejay/op1-mod`, `pcppcp/op1r-src`, `LizardMan245/opus`, `Tolsi/op1dumps`.
- `https://opus-op1.pages.dev/` — OPUS 1/2, fichiers `.opmod/.op1p`, dossier `mods` sur le disque USB.
