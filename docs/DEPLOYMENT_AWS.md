# Deploying CloudVault to AWS

This guide takes the application from your laptop to AWS: files in S3, the database on RDS, and the app in Docker on one EC2 server.

> **Status:** the Terraform files and this procedure were written and reviewed but have not been run against a live AWS account. Read every `terraform plan` before you apply it, and expect to adjust small details.

> **Cost:** these resources are not all free. An EC2 `t3.micro`, an RDS `db.t4g.micro`, an Elastic IP and S3 storage are billed outside the free tier. Run `terraform destroy` when you finish testing.

## What gets created

| Resource | Purpose | Security measure |
| --- | --- | --- |
| S3 bucket | File contents | All public access blocked, encrypted at rest, reached only with short-lived presigned URLs |
| IAM role and instance profile | Lets the server use S3 and CloudWatch | Limited to this one bucket and log group; no access keys anywhere |
| RDS PostgreSQL 16 | Metadata | Not publicly accessible, accepts connections only from the app server, encrypted, 7 days of backups |
| EC2 (Amazon Linux 2023) | Runs Nginx and the API in Docker | No SSH port; you connect with Session Manager; IMDSv2 required |
| Security groups | Network rules | Ports 80 and 443 to the server, 5432 only from the server to the database |
| CloudWatch log group and CPU alarm | Logs and monitoring | 30-day log retention |

## Before you start

| Tool | Check |
| --- | --- |
| An AWS account with an IAM user or SSO login allowed to create these resources | `aws sts get-caller-identity` |
| AWS CLI v2, configured with `aws configure` | `aws --version` |
| Terraform 1.6 or newer | `terraform version` |
| Session Manager plugin for the AWS CLI | `session-manager-plugin` |
| The code pushed to a GitHub repository | |

## Step 1: create the infrastructure

In `infra/terraform`:

```bash
# Windows (PowerShell)
Copy-Item terraform.tfvars.example terraform.tfvars
$env:TF_VAR_db_password = 'ChooseAStrongPassword123'

# macOS / Linux
cp terraform.tfvars.example terraform.tfvars
export TF_VAR_db_password='ChooseAStrongPassword123'
```

Edit `terraform.tfvars`: set `aws_region` and `app_origin` (the address people will use, for example `https://vault.example.com`). Use letters and numbers for the database password.

```bash
terraform init      # downloads the AWS provider
terraform plan      # shows what will be created; read it
terraform apply     # creates it (type "yes"); RDS takes about 10 minutes
```

Note the four outputs: `app_public_ip`, `app_instance_id`, `s3_bucket_name`, `db_endpoint`.

## Step 2: connect to the server

```bash
aws ssm start-session --target <app_instance_id>
sudo su - ec2-user
```

## Step 3: get the code and configure it

```bash
cd /opt/cloudvault
git clone https://github.com/YOUR_USERNAME/cloudvault.git .
```

Create `/opt/cloudvault/.env.aws` with these values:

```text
PUBLIC_URL=https://vault.example.com
AWS_REGION=ap-south-1
S3_BUCKET_NAME=<s3_bucket_name output>
DATABASE_URL=postgresql+psycopg://cloudvault_user:<db password>@<db_endpoint output>/cloudvault_db
JWT_SECRET_KEY=<output of: python3 -c "import secrets; print(secrets.token_urlsafe(64))">
```

Then protect the file: `chmod 600 .env.aws`.

For a stricter setup, store these values in AWS Systems Manager Parameter Store as SecureString parameters and write the file from them at deploy time.

## Step 4: start the application

```bash
docker compose -f docker-compose.aws.yml --env-file .env.aws up -d --build
docker compose -f docker-compose.aws.yml --env-file .env.aws ps
```

The backend container runs `alembic upgrade head` against RDS before it starts. Create the first admin:

```bash
docker compose -f docker-compose.aws.yml --env-file .env.aws exec backend \
  python -m app.cli create-admin --email you@example.com --name "Your Name"
```

## Step 5: add HTTPS (required for production)

In production mode the refresh cookie is marked `Secure`, so the browser only sends it over HTTPS. You need a domain name. Two common ways:

| Option | How | Notes |
| --- | --- | --- |
| Application Load Balancer + ACM certificate | Request a free certificate in ACM, create an ALB with an HTTPS listener that forwards to the instance on port 80, point your domain at the ALB | The standard AWS approach; the ALB has an hourly cost |
| Reverse proxy with Let's Encrypt on the instance | Put Caddy or Nginx with Certbot in front of the frontend container on port 443, point your domain at the Elastic IP | No extra AWS cost; you maintain certificate renewal |

**Quick test without a domain:** add `APP_ENV=staging` and `COOKIE_SECURE=false` to `.env.aws`, set `PUBLIC_URL=http://<app_public_ip>`, and restart. Traffic is then unencrypted, so use this only to confirm the deployment works and never with real data.

## Step 6: verify

| Check | Expected |
| --- | --- |
| `curl http://localhost/api/v1/health` on the server | `{"status":"ok", ...}` |
| Upload a file in the app | An object appears in the S3 bucket under `<user id>/` |
| Download or preview it | The browser loads it from an S3 URL that expires after 5 minutes |
| CloudWatch > Log groups > `/cloudvault/app` | `backend` and `frontend` streams with request lines |
| Open the S3 object URL without the signature | Access denied |

## Updating the application

```bash
cd /opt/cloudvault
git pull
docker compose -f docker-compose.aws.yml --env-file .env.aws up -d --build
```

To automate this from GitHub Actions, add a deploy job that uses OIDC to assume an AWS role and runs those commands through `aws ssm send-command`. Do not store long-lived AWS keys in GitHub secrets.

## Backup and recovery

| Data | Protection | How to restore |
| --- | --- | --- |
| Database | RDS automatic daily backups, kept 7 days, with point-in-time recovery | RDS console > Automated backups > Restore to point in time, then point `DATABASE_URL` at the new instance |
| Files | S3 stores objects across several availability zones | For protection against accidental deletion, enable bucket versioning and add a rule that expires old versions |
| Infrastructure | Terraform code in Git | `terraform apply` recreates it |

Practise one database restore before you rely on it. A backup that has never been restored is not yet a recovery plan.

## Removing everything

```bash
terraform destroy
```

The S3 bucket must be empty first. Empty it in the console or with `aws s3 rm s3://<bucket> --recursive`.
