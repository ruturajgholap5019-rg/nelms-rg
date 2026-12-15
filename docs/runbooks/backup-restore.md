# PostgreSQL Backup and Restore Runbook

## Safety and ownership

- Use an authorized database operator and confirm the exact source host,
  database, backup destination, and restore target before running commands.
- Backups contain academic and identity data. Store them encrypted, restrict
  access, follow the institution's approved retention policy, and never commit
  a backup into the repository.
- Set recovery point and recovery time objectives with the institution; NCLMS
  does not infer retention or availability requirements.
- Use PostgreSQL client tools compatible with the server major version. Do not
  place passwords in command arguments or shell history; use the interactive
  password prompt or an approved protected password file.

## Create and inspect a backup

Run in PowerShell after setting the four connection/destination variables to
approved values:

```powershell
$DbHost = "127.0.0.1"
$DbPort = "5432"
$DbName = "nclms_dev"
$DbUser = "postgres"
$BackupFile = "C:\secure-backups\nclms-YYYYMMDD-HHMMSS.dump"

pg_dump --host $DbHost --port $DbPort --username $DbUser --dbname $DbName `
  --format=custom --no-owner --no-acl --file $BackupFile --password
if ($LASTEXITCODE -ne 0) { throw "pg_dump failed with exit code $LASTEXITCODE" }

Get-FileHash -Algorithm SHA256 $BackupFile
pg_restore --list $BackupFile
if ($LASTEXITCODE -ne 0) { throw "Backup archive inspection failed" }
```

Record the checksum and backup time in the approved operations record without
recording credentials. A successful `pg_dump` and archive listing do not prove
that a backup is restorable; perform the restore drill below.

## Restore drill

Select a new, empty, uniquely named disposable database on an approved
non-production PostgreSQL instance. Confirm it does not already exist. Never
use `--clean`, `--if-exists`, or an existing database as a restore destination.

```powershell
$RestoreDb = "nclms_restore_verify"
$RestoreOwner = "postgres"

createdb --host $DbHost --port $DbPort --username $DbUser --password `
  --maintenance-db postgres --template template0 --owner $RestoreOwner $RestoreDb
if ($LASTEXITCODE -ne 0) { throw "Could not create the new restore database" }

pg_restore --host $DbHost --port $DbPort --username $DbUser --password `
  --dbname $RestoreDb --no-owner --no-acl --exit-on-error $BackupFile
if ($LASTEXITCODE -ne 0) { throw "pg_restore failed with exit code $LASTEXITCODE" }

psql --host $DbHost --port $DbPort --username $DbUser --password `
  --dbname $RestoreDb --set ON_ERROR_STOP=1 `
  --command 'SELECT current_database(), count(*) AS applied_migrations FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL;'
if ($LASTEXITCODE -ne 0) { throw "Restored database verification failed" }
```

Compare migration state with the source, then run the application's Prisma
migration status and health/readiness checks against the restored database
using an isolated process environment. Do not overwrite the operator's
existing `.env` file. Record tool versions, source/target identifiers, checksum,
duration, migration result, and any corrective action.

After evidence is recorded, remove only the exact disposable database created
for this drill, and only after confirming `$RestoreDb` is not a production or
shared database. Keep or delete the backup according to the approved retention
policy; do not remove an existing backup as cleanup.

## Local verification performed for Phase 12

The repository's synthetic, disposable loopback `nclms_dev` database was backed
up with PostgreSQL 18 tools, the archive was inspected, and it was restored to
a uniquely named temporary database. Applied migration state and selected
public table counts were compared. The temporary restore database and temporary
archive were removed after verification. This local drill does not establish
managed-service backup retention, encryption, disaster recovery, or production
RPO/RTO.
