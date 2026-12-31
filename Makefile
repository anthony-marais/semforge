SHELL := /bin/bash
ROOT := $(abspath .)
ATELIER := $(ROOT)/deploy/atelier
ifeq ($(wildcard /var/run/docker.sock),)
export DOCKER_HOST ?= unix://$(HOME)/.docker/desktop/docker.sock
endif
COMPOSE := docker compose -f $(ATELIER)/compose.yml --env-file $(ATELIER)/atelier.env
export PYTHONPATH := $(ROOT)/data-plane/src

.PHONY: up up-plane up-assistant down reset status logs test recette recette-erp recette-oracle contracts migrate seed backup purge attack

up-assistant:
	$(COMPOSE) --profile assistant up -d model
	@echo "local model is up on :11434; set ASSISTANT_MODEL_URL and DISCOVERY_MODEL_URL to http://model:11434/v1"

up: up-plane migrate seed
	@mkdir -p .run
	@if [ ! -f .env ]; then cp $(ATELIER)/atelier.env .env; fi
	@echo "atelier services are up; start the app with: npm run dev"

up-plane:
	$(COMPOSE) --profile recette up -d postgres-control postgres-plane recette-db seaweedfs
	@echo "waiting for postgres"
	@for i in $$(seq 1 40); do $(COMPOSE) exec -T postgres-plane pg_isready -U postgres -d plane && $(COMPOSE) exec -T postgres-control pg_isready -U semforge -d control && break; sleep 1; done
	$(MAKE) plane-venv
	$(MAKE) migrate-plane
	$(COMPOSE) up -d --build plane-api plane-worker

plane-venv:
	cd data-plane && uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -e . httpx pyjwt cryptography psycopg pyyaml

migrate: migrate-plane migrate-app

migrate-plane:
	set -a && source $(ATELIER)/atelier.env && set +a && \
	PLANE_BOOTSTRAP_DATABASE_URL=postgresql://postgres:atelier-plane@localhost:5432/plane \
	PLANE_DATABASE_URL=postgresql://postgres:atelier-plane@localhost:5432/plane \
	PYTHONPATH=$(ROOT)/data-plane/src data-plane/.venv/bin/python -m data_plane.cli migrate

migrate-app:
	set -a && source $(ATELIER)/atelier.env && set +a && npx prisma migrate deploy || npx prisma db push

seed:
	npx prisma db push
	npx tsx scripts/seed-atelier.ts || true

down:
	$(COMPOSE) down

reset:
	@if [ "$(CONFIRM)" != "1" ]; then echo "CONFIRM=1 required"; exit 1; fi
	$(COMPOSE) down -v
	rm -rf .run

status:
	$(COMPOSE) ps
	@curl -fsS http://localhost:8080/healthz || true
	@echo
	@curl -fsS http://localhost:3000/api/health || true
	@echo

logs:
	$(COMPOSE) logs -f $(s)

test:
	npm run test:unit
	cd data-plane && PYTHONPATH=src .venv/bin/pytest -q tests

backup:
	mkdir -p .run/backups
	$(COMPOSE) exec -T postgres-plane pg_dump -U postgres -d plane -Fc > .run/backups/plane.dump
	$(COMPOSE) exec -T postgres-control pg_dump -U semforge -d control -Fc > .run/backups/control.dump
	@echo "backup written to .run/backups"

purge:
	set -a && source $(ATELIER)/atelier.env && set +a && \
	data-plane/.venv/bin/python -m data_plane.cli purge

attack:
	set -a && source $(ATELIER)/atelier.env && set +a && \
	cd data-plane && PYTHONPATH=src .venv/bin/pytest -q tests/attack

recette-oracle:
	python3 recette/editeur-saas/generate.py --check

recette:
	$(COMPOSE) --profile recette up -d recette-db
	@for i in $$(seq 1 30); do $(COMPOSE) --profile recette exec -T recette-db pg_isready -U recette -d editeur && break; sleep 1; done
	set -a && source $(ATELIER)/atelier.env && set +a && \
	RECETTE_DATABASE_URL=postgresql://recette:atelier-recette@localhost:5436/editeur \
	data-plane/.venv/bin/python recette/editeur-saas/generate.py --load
	set -a && source $(ATELIER)/atelier.env && set +a && \
	RECETTE_PG_HOST=localhost RECETTE_PG_PORT=5436 \
	data-plane/.venv/bin/python recette/editeur-saas/run.py

recette-erp:
	$(COMPOSE) --profile recette up -d recette-db
	@for i in $$(seq 1 30); do $(COMPOSE) --profile recette exec -T recette-db pg_isready -U recette -d editeur && break; sleep 1; done
	set -a && source $(ATELIER)/atelier.env && set +a && \
	unset DISCOVERY_MODEL_URL && \
	RECETTE_DATABASE_URL=postgresql://recette:atelier-recette@localhost:5436/editeur \
	data-plane/.venv/bin/python recette/mini-erp/generate.py --load
	set -a && source $(ATELIER)/atelier.env && set +a && \
	unset DISCOVERY_MODEL_URL && \
	RECETTE_PG_HOST=localhost RECETTE_PG_PORT=5436 \
	data-plane/.venv/bin/python recette/mini-erp/run.py

contracts:
	@mkdir -p contracts/vectors
	curl -fsS http://localhost:8080/openapi.json > contracts/plane-api.openapi.json
	python3 -c 'import json,pathlib; pathlib.Path("contracts/vectors/jwt.json").write_text(json.dumps({"alg":"EdDSA","aud":"data-plane","ttl_max_s":300,"roles":["admin","editor","reader"]}, indent=2)+"\n")'
	python3 -c 'import json,pathlib; pathlib.Path("contracts/vectors/events.json").write_text(json.dumps({"header":"X-Semforge-Signature","alg":"EdDSA","fields":["event_id","tenant","type"]}, indent=2)+"\n")'

eval-assistant:
	set -a && source $(ATELIER)/atelier.env && set +a && \
	data-plane/.venv/bin/python recette/editeur-saas/eval_assistant.py

spike-serenedb:
	set -a && source $(ATELIER)/atelier.env && set +a && \
	data-plane/.venv/bin/python recette/editeur-saas/spike_serenedb.py
