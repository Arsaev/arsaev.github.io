SHELL := /bin/bash

.PHONY: run art-encrypt art-password
run: art-password

art-encrypt:
	@read -r -s -p 'Current unlock passphrase: ' ART_PASSPHRASE || exit 1; \
	printf '\n'; \
	printf '%s' "$$ART_PASSPHRASE" | node scripts/art-encrypt.mjs

art-password:
	@read -r -s -p 'Current unlock passphrase: ' ART_CURRENT || exit 1; \
	printf '\n'; \
	read -r -s -p 'New unlock passphrase: ' ART_NEW || exit 1; \
	printf '\n'; \
	read -r -s -p 'Confirm new passphrase: ' ART_CONFIRM || exit 1; \
	printf '\n'; \
	printf '%s\n%s\n%s' "$$ART_CURRENT" "$$ART_NEW" "$$ART_CONFIRM" | node scripts/art-encrypt.mjs --replace-password
