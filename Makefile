SERVICES ?=
FOLLOW ?=

.PHONY: install dev up logs stop build test lint

install:
	corepack pnpm install

dev:
	corepack pnpm dev -- $(SERVICES)

up:
	docker compose down
	corepack pnpm run prepare:up -- $(SERVICES)
	docker compose up -d --build $(SERVICES)

logs:
	corepack pnpm logs -- $(if $(FOLLOW),--follow,) $(SERVICES)

stop:
	corepack pnpm stop -- $(SERVICES)

build:
	corepack pnpm build

test:
	corepack pnpm test

lint:
	corepack pnpm lint
