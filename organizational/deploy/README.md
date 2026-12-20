# nutrilens: production deployment

nutrilens runs as two containers (the API and the frontend) plus a PostgreSQL container on the Contabo VPS, behind Caddy. It used to run on Azure Container Apps with Azure Database for PostgreSQL; that setup is retired and its runbook was removed.

## How a release reaches production

1. Publishing a GitHub Release starts `release.yml`: generated release notes, tests, image build.
2. Images are pushed to the private GitHub Container Registry (`ghcr.io/wolfi-owo/nutrilens-*`) with OCI labels for version, source, licence and revision. The push uses the workflow's `GITHUB_TOKEN`.
3. `deploy.yml` rolls out to staging first and runs `staging-check.yml`, then waits for approval on the `production` environment.
4. The roll-out SSHes in with a key restricted to a forced command, which runs the app's `deploy.sh` on the VPS: pull the tagged image, start the idle blue/green slot, require `/readyz` to answer 200 three times in a row, switch Caddy, remove the old slot. A slot that never becomes ready leaves the old one serving.

## Data and backups

See [data-and-storage.md](./data-and-storage.md) and [database-backup-restore.md](./database-backup-restore.md).

## Operations

- [post-release-checklist.md](./post-release-checklist.md): what to check after a release.
- [observability.md](./observability.md): log schema and trace ids.
- [load-testing.md](./load-testing.md): the one stress test that was run and what it found.
- Liveness `/livez`, readiness `/readyz`, public status page `status.woofi-developments.at`.
