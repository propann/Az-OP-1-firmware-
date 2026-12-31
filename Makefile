.PHONY: help test test-web test-tools build check-tools qemu-build

help:
	@echo "make test        Tests TypeScript + laboratoire firmware"
	@echo "make build       Build de l'interface web"
	@echo "make check-tools Vérifie les outils locaux disponibles"
	@echo "make qemu-build  Construit le backend QEMU Blackfin épinglé"

test: test-web test-tools test-resources test-plugin test-drums

test-web:
	npm test

test-tools:
	python3 -m unittest tools/test_op1lab.py -v

build:
	npm run build   # tsc + vite, portable Windows/Linux (les scripts .bin ne le sont pas)

check-tools:
	./tools/check-study-tools.sh

qemu-build:
	./native/build-qemu-bfin.sh

.PHONY: test-plugin
test-plugin:
	python3 tools/op1rhythms.py --check
	python3 -m unittest tools/test_az_drive_build.py tools/test_op1rhythms.py -v

.PHONY: test-resources
test-resources:
	python3 -m unittest tools/test_op1resources.py tools/test_op1aiff.py -v

.PHONY: test-drums
test-drums:
	python3 -m unittest tools/test_op1drumstudy.py tools/test_op1padconvention.py -v
