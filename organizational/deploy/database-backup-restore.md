# nutrilens: database backup and restore

The database is the `nutrilens-db` PostgreSQL container on the VPS (database `nutrilens_production`). It was moved there from Azure Database for PostgreSQL in the 2026-09 migration.

## Backup

`nutrilens-db-backup.timer` runs `/opt/nutrilens/backup-db.sh` daily at about 03:20:

1. `pg_dump -Fc` inside the container, gzipped.
2. The dump is encrypted with GPG to a public key; the private key is not on the VPS.
3. The encrypted file is uploaded to the Contabo object storage under `backups/nutrilens/`. A plain local copy stays in `/opt/nutrilens/backups`.
4. Copies older than `RETENTION_DAYS` are deleted locally and in the bucket.

## Restore

1. Download the newest `nutrilens-<timestamp>.dump.gz.gpg` from `backups/nutrilens/` in the bucket.
2. Decrypt it with the private key (kept off the server) and gunzip it.
3. Restore into a scratch database first and compare row counts of `users`, `meal_logs`, `diet_plans` and `weight_entries` with production:

   ```bash
   createdb -U postgres nutrilens_restore_check
   pg_restore -U postgres -d nutrilens_restore_check --no-owner nutrilens-<timestamp>.dump
   ```

4. Only then restore into production, with the API stopped.

A restore from the local plain copy needs no key and was rehearsed on 2026-12-19.
