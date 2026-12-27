<p align="center"><img src=".github/brand/cover.png" alt="nutrilens" width="100%"></p>

<div align="center">

# <img src=".github/brand/icon.svg" width="32" height="32" alt=""> nutrilens

AI-assisted nutrition tracking. Point a phone camera at a meal, get a
food-recognition prediction back in seconds, and track it against a
personal diet plan — without typing a food diary by hand. Live end to end:
register/login, photo-based meal logging with a manual-entry fallback,
diet-plan setup, and a weight/calorie progress view, all backed by a real
database.

**[Live — nutrilens.woofi-developments.at](https://nutrilens.woofi-developments.at)**

[![CI](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/ci.yml/badge.svg)](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/ci.yml)
[![Security](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/security.yml/badge.svg)](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/security.yml)
[![Container scan (Trivy)](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/container-scan.yml/badge.svg)](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/container-scan.yml)
[![Lint](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/lint.yml/badge.svg)](https://github.com/Wolfi-OwO/nutrilens/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/Wolfi-OwO/nutrilens?label=release&color=blue)](https://github.com/Wolfi-OwO/nutrilens/releases/latest)
[![Contributors](https://img.shields.io/github/contributors/Wolfi-OwO/nutrilens)](https://github.com/Wolfi-OwO/nutrilens/graphs/contributors)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
![Visitors](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Wolfi-OwO/Wolfi-OwO/main/traffic/badges/nutrilens.json)

[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.1-4baaaa.svg)](CODE_OF_CONDUCT.md)
[![Open issues](https://img.shields.io/github/issues/Wolfi-OwO/nutrilens)](https://github.com/Wolfi-OwO/nutrilens/issues)
[![Last commit](https://img.shields.io/github/last-commit/Wolfi-OwO/nutrilens)](https://github.com/Wolfi-OwO/nutrilens/commits/main)

[![application coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Wolfi-OwO/nutrilens/main/.github/badges/api-coverage.json)](./application)
[![ai-server coverage](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Wolfi-OwO/nutrilens/main/.github/badges/ai-server-coverage.json)](./ai-server)

![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Node](https://img.shields.io/badge/Node-%E2%89%A522-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime-inference-000000?logo=onnx&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-per_service-2496ED?logo=docker&logoColor=white)

![A walk through the public pages: landing page, how it works, the about page, sign-up and sign-in](organizational/screenshots/nutrilens-demo.gif)

<sub>A 25-second walk through the public pages of the live site. Full resolution: <a href="organizational/screenshots/nutrilens-demo.mp4">MP4</a>. The signed-in app (meal log, diet plan, progress) needs an account, so it is not shown here.</sub>

</div>

## Screenshots

![Landing page: log a meal from a photo, how it works, and what it is built with](organizational/screenshots/landing.png)

![About page: what the project is, what it is not, and where the nutrition data comes from](organizational/screenshots/about.png)

![Sign in with Google, Microsoft or e-mail](organizational/screenshots/login.png)

## Why it is built this way

Nutrilens is deliberately split into two independently deployable services:

- **`application`** — the primary application server (Node.js/TypeScript,
  Express, PostgreSQL). Owns users, authentication, diet plans, meal logs,
  and all persistent data.
- **`ai-server`** — a standalone AI-detection service (Python/FastAPI,
  ONNX Runtime). Owns nothing but inference: it receives a food photo,
  returns a structured prediction, and holds no user data of its own — no
  database, no persisted images, no logs containing image content (see
  [`ai-server/API.md`](ai-server/API.md)).

The API server is the only caller of the AI server, over an internal network
segment the AI server cannot be reached from publicly. A vulnerability or a
compromised dependency in the inference stack (a much larger, faster-moving
set of ML packages) is contained to a service that has no database
credentials, no user PII, and no session state. This mirrors the separation
used across this account's projects for stack isolation (see
[`cli-image-upscaler`](https://github.com/Wolfi-OwO/cli-image-upscaler) for
the same principle applied to a single binary's AI extras).

A food photo goes to `ai-server` — a real food-recognition model behind a
timeout/retry/circuit-breaker policy, so an
AI-server outage degrades to manual meal logging rather than blocking the
user.

`application` (serving the built `application/client` from the same container) and
`ai-server` run behind Caddy on a Contabo VPS, via
`docker-compose.prod.yml` at `/opt/nutrilens`. That replaced the original
Azure PaaS hosting in the 2026-09 migration. Images are built in CI and pushed
to the private GitHub Container Registry
(see [`.github/workflows/release.yml`](.github/workflows/release.yml)).

[`prototype/`](prototype/) is retired — a static, hardcoded-data
walkthrough kept only as a historical reference for the original design
pass; every page it mocked is now a real, backend-wired page under
`application/client`. Still ahead: observability (M7), a hardening pass (M8), and
an admin dashboard (M9) — none of it required for the app to work, all of it
scoped as post-v0.0.1 follow-up. See the [issue tracker](../../issues) and
[milestones](../../milestones) for sequencing, and
[`organizational/`](organizational/) for use cases, activity diagrams,
requirements, and ADRs.

## Tech stack

| Component  | Stack                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------ |
| Frontend   | React, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query                              |
| API server | Node.js, TypeScript, Express, PostgreSQL, zod                                                    |
| AI server  | Python, FastAPI, ONNX Runtime (food-recognition model)                                           |
| Infra      | Docker per service, Contabo VPS (Caddy + `docker-compose.prod.yml`), private GHCR for images     |

`application`'s HTTP API is RESTful at Richardson Maturity Model level 3 —
correct verbs/status codes, `_links` (HATEOAS) on every JSON representation,
and a `GET /api` hypermedia entry point.

## Getting started

```bash
cp .env.example .env
docker compose --env-file .env -f infrastructure/docker-compose.yml up
```

Brings up Postgres, `application` (migrated and listening on :8080), and
`ai-server` (internal-only, no published port — reachable from `application`
as `http://ai-server:8000`) together. Each service also has its own
`docker-compose.yml` for developing it in isolation
(`infrastructure/docker-compose.yml`, `ai-server/docker-compose.yml`).

`application/client` isn't containerized yet — run it separately:

```bash
cp application/client/.env.example application/client/.env
npm run dev --workspace=@nutrilens/frontend
```

## Project structure

```text
organizational/   Use cases, activity diagrams, requirements, ADRs, deploy docs
prototype/     Retired — historical, hardcoded-data prototype, no backend calls
application/client/    Production frontend (React/Vite/TypeScript)
application/         Main application server (Node.js/TypeScript)
ai-server/   Isolated AI-detection service (Python/FastAPI)
e2e/              End-to-end + accessibility tests (Playwright), run against
                  the real docker-compose stack — not one app on its own

```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). `main` is protected — all changes
land through a pull request from a branch created off an issue, gated on CI
(lint, typecheck, tests, coverage thresholds), an end-to-end + accessibility
suite against the real running stack, CodeQL, Trivy, and secret scanning all
passing.

## Security

See [SECURITY.md](SECURITY.md) for how to report a vulnerability.

## License

[MIT](LICENSE)
