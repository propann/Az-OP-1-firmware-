# Mission agent — revue indépendante des sauts indirects OP-1

## But

Auditer les candidats de tables de saut du firmware OP-1 2.46 et repérer les
prochains cas récupérables sans confondre une suite de pointeurs avec une
table prouvée. Cette mission est une revue indépendante : ne modifier aucun
fichier, plan Ghidra ou projet d’analyse.

## Sources à lire

- [`DECOMPILATION-FIRMWARE-246.md`](DECOMPILATION-FIRMWARE-246.md) — état des
  preuves, limites et candidats déjà traités.
- [`DECOMPILATION-INSIGHTS-OP1.md`](DECOMPILATION-INSIGHTS-OP1.md) — synthèse
  des structures récupérées et implications pour l’émulation.
- `tools/recover_jump_tables.py` — logique du scan et catégories de résultats.
- `tools/ghidra/plans/` — plans déjà versionnés; ne pas les réécrire.

L’atelier local contient l’export d’instructions, le désassemblage et le
rapport du scan :

- Instructions :
  `/home/azoth/Work/op1-decompile-official/notes/instructions-after-1a6d490.tsv`
- Désassemblage Blackfin :
  `/home/azoth/Work/op1-decompile-official/disasm/official-flow-bcore.txt`
- Résultat du scan :
  `/home/azoth/Work/op1-decompile-official/notes/jump-recovery-after-1a98822.json`
- Image ELF et segments :
  `/home/azoth/Work/op1-decompile-official/elf/official-flow.elf` et
  `/home/azoth/Work/op1-decompile-official/elf/official-flow.elf.json`

État actualisé : 46 plans de dispatch sont versionnés. Parmi les 50 candidats
`review_only_no_explicit_bound`, 43 ont un plan. Les sites sans plan sont
`0x19c5e78`, `0x19da38c`, `0x19da4fe`, `0x19da5d8`, `0x1a41ada`,
`0x1a58eee` et `0x1a71698`; ce dernier a déjà ses six références calculées
dans Ghidra. La documentation précise maintenant pourquoi les contrôles
proches ne prouvent pas de borne pour `0x19da38c`, `0x19da4fe`, `0x19da5d8`
et `0x1a58eee`. `0x19c5e78` et `0x1a41ada` ont aussi été examinés et
restent sans borne démontrée. Les six candidats sont documentés comme
ouverts, sans attacher de cibles non prouvées.

## Travail demandé

1. Examiner les candidats du rapport `review_only_no_explicit_bound` qui ne
   sont pas déjà documentés avec un plan dans le dépôt.
2. Pour chaque candidat prometteur, retrouver dans les instructions la valeur
   chargée comme index, toute transformation appliquée, la garde qui la borne,
   la base effective et les destinations ELF accessibles dans cette borne.
3. Vérifier si une table adjacente commence juste après les entrées retenues.
   Ne pas étendre une table au-delà de sa garde simplement parce que les mots
   suivants ressemblent à des adresses de code.
4. Relire les cas existants qui semblent ambigus, en particulier
   `0x19da38c`. Pour ce site, vérifier si le contrôle de `R0` à `0x19da362`
   borne réellement la valeur de `[P3 + 0x18]` utilisée dans `P2`.
5. Signaler toute erreur possible dans les conclusions déjà écrites, avec les
   adresses d’instructions qui soutiennent la correction.

## Format du retour

Ne produire aucune modification. Retourner d’abord au plus cinq candidats
solides, puis les ambiguïtés et corrections éventuelles. Pour chaque candidat,
donner :

- site et fonction source;
- base de table et sélecteur exact, y compris registre/champ et décalage;
- adresses de garde, comparaison et branche hors borne;
- chaque cible retenue, dans l’ordre des indices;
- preuve de la frontière de table adjacente, si elle existe;
- statut : **confirmé**, **ambigu** ou **rejeté**, avec une justification
  concise.

Ne déduire aucun sens métier d’un indice sans preuve de flot ou de chaîne
directement associée. Laisser les modifications et l’application des plans à
l’agent principal.
