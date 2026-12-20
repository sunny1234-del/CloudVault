# CloudVault deployment models

This repository contains a local Docker setup and an AWS reference setup. They are
not interchangeable without reviewing their environment variables, networking,
storage and persistence settings.

## 1. Local Docker

File: `docker-compose.yml`

- PostgreSQL runs as the `db` service.
- FastAPI runs as `backend`.
- Nginx serves the built React app as `frontend`.
- Local uploads and PostgreSQL data use named Docker volumes.

Start it with:

```bash
cp .env.docker.example .env
docker compose up --build -d
docker compose ps
```

On Windows PowerShell, use `Copy-Item .env.docker.example .env`.

## 2. AWS reference architecture

Files: `docker-compose.aws.yml` and `infra/terraform/`

This path expects an external PostgreSQL database (RDS), S3 object storage,
CloudWatch Logs and the AWS infrastructure described in
[DEPLOYMENT_AWS.md](DEPLOYMENT_AWS.md).

Do not use this file as a drop-in replacement for a deployment that uses a
PostgreSQL container on the EC2 instance. Its database, logging and environment
requirements are different.

## 3. Existing EC2 installation

Before changing an already-running server, record its current state:

```bash
docker compose ps
docker compose config
docker volume ls
sudo nginx -t
sudo systemctl status nginx
```

Also record the exact Compose files and environment-file names used to start the
containers. Never print or share the contents of `.env` files; they contain secrets.

Before deploying a change:

1. Confirm the EC2 instance and application are healthy.
2. Back up the PostgreSQL database and verify that the backup file exists.
3. Confirm uploaded objects remain available in S3.
4. Review the Compose diff and the rendered configuration locally.
5. Deploy during a planned maintenance window.
6. Verify login, upload, download, sharing and `/api/v1/health`.
7. Keep the previous image/tag and backup available for rollback.

Do not run `docker compose down -v` on production. The `-v` option removes named
volumes and can destroy the database and locally stored uploads.

## 4. Production change policy

- Do not commit `.env`, `.env.aws`, credentials, private keys or database dumps.
- Prefer the EC2 instance role for AWS access instead of long-lived access keys.
- Do not expose PostgreSQL publicly.
- Restrict SSH to a trusted source address, or use AWS Systems Manager.
- Review Terraform plans before applying them.
- Do not run Terraform apply/destroy or deploy workflows as part of ordinary CI.
- Test changes on a feature branch and merge only after review.
