# Deux chemins de stockage : SD (prioritaire) et USB MSC (plan B) — 2027-01-01

Politique : sons/presets restent en interne YAFFS2 (`/yaffs2/user/audio`, `/yaffs2/content/audio`). Les **enregistrements** vont sur stockage amovible : **`/sd/recordings/take_XXXX.wav`** si carte SD (SPI BF524), sinon **`/usb/recordings/take_XXXX.wav`** si clef USB MSC dispo, sinon REC désactivé (on ne remplit pas la NAND).

- Policy C/Python : `policy_route_recording_multi(sd, usb, take)` / `StoragePolicy.route_recording_multi` → `/sd` > `/usb` > refus.
- Émulateur : `op1emu` embarque déjà un **USB host + MSC (BOT/SCSI) + FatFs** (`web/src/storage/usb_host.cpp`, `usb_msc.cpp`, `fat_storage.cpp`) ; en copie patchée `/tmp/op1emu-run`, `ctest -R op1-usb-storage-test` → **1/1 OK**. Donc le chemin USB est testable en émulation même si le firmware stock R246 reste USB *device*.
- Hardware OP-1 : USB host nécessiterait VBUS 5 V + ID/OTG câblés + stack host dans le firmware (le stock n’en a pas) → plan B seulement ; la SD en SPI reste prioritaire si pins/3V3 OK.
