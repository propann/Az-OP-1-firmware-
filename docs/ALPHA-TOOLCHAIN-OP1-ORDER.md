# Mission de qualification Blackfin — poste Linux durable

Le module AZ Drive est déjà testé sur hôte et son adaptateur a été compilé en syntaxe avec les véritables en-têtes Hundekraft stable 3.3.3. La génération d'un paquet KNL est encore non qualifiée : absence de GCC Blackfin dans le cloud. Le cloud utilisé pour cette session a réinitialisé plusieurs fois ses fichiers de travail; une construction de 30–90 min n'y est pas raisonnablement durable. Aucune modification de machine ni installation n'a été exécutée.

## Ordre à transmettre au poste de compilation (ALPHA si l'opérateur le choisit)

1. Lire AGENTS.md dans Az-OP-1-firmware-, récupérer la tête PR #2. Contrôler que les sources AZ Drive et le wrapper local sont présents. Ne toucher à aucun autre projet ni service. Réserver un dossier de travail utilisateur distinct, avec au moins 5 Gio libres, et un budget CPU choisi ; ne pas lancer pendant une visioconférence.
2. Vérifier `cc`, `make`, `curl`, `xz`, GMP, MPFR, MPC, zlib. Le [script de référence Arranger épinglé](https://github.com/Kashkovsky/arranger/blob/f5107d2cc318264e1cc2d8b6ed70f3ca0ee97f1c/scripts/build-toolchain.sh) documente la construction **C / libgcc seulement**. Ne pas installer au hasard une ancienne chaîne ou utiliser sudo sans autorisation. S'il manque des dépendances, les signaler avec leurs noms.
3. Dans un checkout source séparé de Arranger au SHA `f5107d2cc318264e1cc2d8b6ed70f3ca0ee97f1c`, lire le script et vérifier le périmètre : `BUILD_DIR` neuf dédié, pas de réutilisation d'un dossier existant avec des données. Le script efface ses répertoires de compilation et ses préfixes incomplets ; ne jamais pointer vers le système ou le dépôt principal. Les archives GNU officielles sont binutils 2.42 et GCC 13.3.0. Contrôler leurs signatures officielles si la chaîne de confiance GNU est configurée; le script compare en plus les hashes ci-dessous (calculés par l'auteur, signatures non vérifiées dans sa note). Ne pas contourner un contrôle d'intégrité.
4. Lancer uniquement la construction de toolchain — aucun firmware/SDK modifié — avec une limite de concurrence adaptée. Exemple dans le checkout Arranger après audit :
```bash
BUILD_DIR="$HOME/op1-build/toolchain-stage" JOBS=4 bash scripts/build-toolchain.sh
```
   Les préfixes attendus après succès sont `$HOME/op1-build/toolchain-stage/toolchain/bfin` et `.../bfin-gcc`. Capturer la durée, la version de gcc, ld, la cible et les logs. Ne rien flasher.

   - SHA-256 binutils 2.42 : `f6e4d41fd5fc778b06b7891457b3620da5ecea1006c6a4a41ae998109f85a800`
   - SHA-256 gcc 13.3.0 : `0845e9621c9543a13f484e94584a49ffc0129970e9914624235fc1d061a0c083`
5. Pour AZ Drive, récupérer uniquement l'[archive SDK source stable correspondant à 3.3.3](https://github.com/Hundekraft/op1-workshop/blob/72cbf4b81df0bc92f7226392599f63ab73b6691f/source/hundekraft-3.3.3-source.tar.gz) dans le dossier utilisateur de recherche. SHA attendu `325cf5e1e14277d631a9280667f8952a9ac50f229cab70e3780f6f27e4d84725`. Ne pas décompresser ni publier l'intégralité des ressources ou patch data ; le wrapper vérifie et ne sélectionne que les fichiers SDK de construction. Il ne faut pas fournir un original R246 à cette opération.

6. Depuis le checkout Az-OP-1-firmware- :
```bash
make test-plugin
python3 tools/build_az_drive.py --mode cross \
  --sdk "$HOME/op1-build/hundekraft-3.3.3-source.tar.gz" \
  --toolchain "$HOME/op1-build/toolchain-stage/toolchain" \
  --output "$HOME/op1-build/az_drive.knl" > "$HOME/op1-build/build-report.json"
```

Le fichier de destination doit être absent. Le rapport doit être généré par le véritable CLI, avec mode cross, SDK vérifié, host pass, syntaxe pass, cross pass, nom/taille/SHA-256 du paquet. Un échec doit laisser l'artefact nul et ne pas être présenté comme un build réussi. Importer le rapport JSON dans le cockpit. Le paquet et le rapport restent locaux; aucun binaire SDK, musique, firmware ou clé dans Git. Seul un rendu de rapport anonymisé et les preuves de build documentaires peuvent être publiés. Cette recette ne constitue ni une preuve de compatibilité physique ni une autorisation d'installation.

## Référence

[Chaînes comparées](PLUGIN-TOOLCHAIN-RECETTES-2026-12-29.md). Le script Arranger est externe GPL, utilisé comme source de méthode dans un checkout distinct; son code n'est pas incorporé à notre dépôt. Le projet Arranger annonce une recette macOS validée et un chemin Linux documenté; les deux ne sont pas une preuve de qualification sur notre poste. En cas d'échec, transmettre une erreur précise et arrêter avant tout transfert matériel.
