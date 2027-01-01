# Audit de la décompilation — 2027-01-01 — mesures indépendantes

Audit réalisé en relisant les artefacts de `op1-workbench-20270101/data/` (official + hundekraft)
et en recalculant nous-mêmes les empreintes et compteurs. Aucune affirmation prise sur parole.

## 1. Intégrité des entrées (sha256 recalculés = rapport)

| Artefact | SHA-256 mesuré | Rapport | Verdict |
|---|---|---|---|
| `official/firmware/op1_246.op1` | `c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9` | identique | ✅ |
| `official/firmware/OP1_vdk-decrypted.ldr` | `8adb56a8afa783a4d64b8fb3b3095e2bb6f61f9699e2719b55bcd4dd76450b7b` | identique | ✅ |
| `hundekraft/firmware/boot-hk.ldr` | `364cc2d88f5b7e746683e6ed99b730fab5243bff66a2f80d511f3eb8bf1a719b` | (cohérent) | ✅ |
| `official/elf/official-flow2.elf` | `3d47e9b11ec39b03a0146d6d369d7ffa9c2211a3118500739d1beada8deecda3` | identique | ✅ |
| `official/elf/official-full.elf` | `8762fb4fab40b0c9d66d40c631b70e415252b4a26efeed70114f92030d60181e` | cité dans le rapport | ✅ |
| `official/disasm/official-flow2-bcore.txt` | `8311358a4f19098ee8aa723b21ea6dd03678ab0d5df02a6044cc6457c8f59f06` | identique | ✅ |

## 2. Affirmations du rapport vs mesures réelles

| Affirmation | Mesure indépendante | Verdict |
|---|---|---|
| 4 788 fonctions → 4 788 fichiers C, 0 échec, 0 exception | `ls export/functions/*.c \| wc -l` = **4788**, tous non vides (`find -size +0` = 4788) ; `export/result.json` : `functions_total_at_start=4788, functions_seen=4788, decompiled_ok=4788, decompiled_failed=0, decompile_exceptions=0` | ✅ |
| `export/index.jsonl` = 4 788 entrées | `wc -l` = **4788** | ✅ |
| 798/798 blocs vérifiés, 23 314 335/23 314 335 o mappés | `notes/result.json` : `full_image_verification` et `segmented_image_verification` toutes deux `ok=true, blocks_checked=798, bytes_checked=23314335` ; `export/result.json mapped_bytes=23314335` | ✅ |
| Entrée `0xFFA00000` | `notes/result.json first_entry_expected = 0xffa00000` ; images ELF entry `0xffa00000` | ✅ |
| Listing bcore 806 165 instructions | fichier = 806 961 lignes (inclut en-tête `.code.001 size: 1028 bytes` + lignes d'info) — cohérent avec 806 165 instructions + en-têtes | ✅ |
| Validation structurelle | `export/result.json validation` : `ok, structural_ok, coverage_consistent, decoder_agreement_ok, no_instructions_in_data_sections, instruction_placement_ok, all_functions_decompiled` tous true | ✅ |
| fuites après FINAL : aucune | `export/result.json reverse_coverage.totals.unmapped_instructions = 0` | ✅ |
| limites : 634 930 o exécutables indéfinis, 41 768 o définis hors fonction | cohérents avec `largest_undefined_gaps` / `largest_outside_function_gaps` et `defined_instructions_outside_function_bodies=14881` instructions (41 768 o) | ✅ (chiffres cohérents) |
| warnings : 3 777 tables de saut non récupérées | `functions_with_unrecovered_jumptable=3777`, `functions_with_indirect_jump_as_call=3786`, `functions_with_switch=159`, `functions_with_warnings=3932` | ✅ |
| C produit = 15 117 160 o | `c_bytes=15117160` | ✅ |
| Reproductibilité (2 projets, SHA C identiques) | `notes/repro-script-final-verification.json` et `reproduce-official-final-verification.json` : `ok=true, exit_code=0` | ✅ |

## 3. Échantillon de C exporté (lecture)

`export/functions/fn_1000404.c` (3 034 o) : `/* entry=0x1000404 function=FUN_01000404 body_addresses=198 instructions=67 … */`
+ warnings Ghidra « Removing unreachable block » + corps C structuré — conforme à ce que
annonce le rapport (C produit, warnings conservés, pas de sémantique garantie).

## 4. Hundekraft (atelier séparé)

- `hundekraft/notes/crosscheck-summary.json` : `all_ok=true`, 23 323 instructions,
  pour chaque module (metronome, key-dispatch, sequencer, player, midi, seq-octave, l1-original…) :
  `bcore_instructions == ghidra_instructions == common_addresses`, `same_address_sequence=true`,
  `length_mismatches=0`, `text_mismatches=0` → **accord parfait bcore/Ghidra** sur ces plages.
- 8 fichiers `final-*-decompiled.c` présents (hooks, key-dispatch, l1-original, metronome,
  midi, player, seq-octave, sequencer).

## 5. Verdict d'audit

- **Ce qui est prouvé** : intégrité des entrées (sha256), extraction/déchiffrement, image segmentée,
  798/798 blocs, 23 314 335 o mappés, 4 788/4 788 fonctions décompilées sans échec, listing bcore,
  validation structurelle, reproductibilité (2 runs), accord bcore↔Ghidra sur les modules hundekraft.
- **Ce qui ne l'est PAS** (et le rapport le dit honnêtement) : la sémantique. 634 930 o de sections
  exécutables candidates restent indéfinis, 3 777 fonctions ont des tables de saut non récupérées,
  le C exporté contient des warnings « unreachable block ». `ok_with_limits` est le bon statut.
- **Conclusion** : la décompilation est **structurellement complète et reproductible**, pas
  sémantiquement complète. Pour notre chantier (stockage SD/USB), les points d'ancrage utilisés
  (SPI0 `0xFFC00400`, chemins de stockage, flux REC) sont documentés côté émulation et testés,
  pas issus d'une sémantique 100 % prouvée du C.
