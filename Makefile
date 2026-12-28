GITHUB_REMOTE ?= github
PAGES_URL ?= https://jschwehn.github.io/BoxMaker/

.PHONY: help install test build publish

help:
	@echo "make install  Abhängigkeiten (npm ci)"
	@echo "make test     Tests"
	@echo "make build    Production-Build nach dist/"
	@echo "make publish  Testen, bauen, nach GitHub pushen (Pages via Actions)"

install:
	npm ci

test:
	npm test

build:
	npm run build

publish: test build
	git push $(GITHUB_REMOTE) HEAD:main
	@echo "GitHub Pages: $(PAGES_URL)"
