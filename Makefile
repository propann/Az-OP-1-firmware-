.PHONY: help test test-web test-tools build check-tools qemu-build

help:
	@echo "make test        Tests TypeScript + laboratoire firmware"
	@echo "make build       Build de l'interface web"
	@echo "make check-tools Vérifie les outils locaux disponibles"
	@echo "make test-disasm Tests du désassemblage / décompilation BF52x"
	@echo "make qemu-build  Construit le backend QEMU Blackfin épinglé"

test: test-web test-tools test-resources test-plugin test-disasm

test-web:
	./node_modules/.bin/vitest run

test-tools:
	python3 -m unittest tools/test_op1lab.py -v

build:
	./node_modules/.bin/tsc
	./node_modules/.bin/vite build

check-tools:
	./tools/check-study-tools.sh

qemu-build:
	./native/build-qemu-bfin.sh

.PHONY: test-plugin
test-plugin:
	python3 -m unittest tools/test_az_drive_build.py -v

.PHONY: test-resources
test-resources:
	python3 -m unittest tools/test_op1resources.py tools/test_op1aiff.py -v

# Désassemblage BF52x : les tests qui exigent bfin-elf-objdump sont ignorés
# proprement quand la chaîne bfin-elf n'est pas construite (BFIN_OBJDUMP).
.PHONY: test-disasm
test-disasm:
	python3 -m unittest tools/test_op1dis.py tools/test_op1dec.py tools/test_op1l1.py -v
