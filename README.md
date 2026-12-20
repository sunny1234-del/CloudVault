<div align="center">

# ☁️ CloudVault

### Your files. Your space. Your control.

A full-stack cloud file storage platform with secure authentication, organised file management, controlled sharing, and AWS-backed object storage.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-cloudvaultt.tech-2563EB?style=for-the-badge&logo=googlechrome&logoColor=white)](https://cloudvaultt.tech)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![AWS](https://img.shields.io/badge/AWS-EC2%20%7C%20S3-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white)](https://aws.amazon.com/)

**[Open CloudVault](https://cloudvaultt.tech) · [Report an issue](../../issues) · [Deployment guide](docs/DEPLOYMENT_AWS.md)**

</div>

---

## Contents

- [Overview](#overview)
- [Highlights](#highlights)
- [Product workflow](#product-workflow)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Run locally](#run-locally)
- [Configuration](#configuration)
- [API and health checks](#api-and-health-checks)
- [Security approach](#security-approach)
- [Deployment](#deployment)
- [Development commands](#development-commands)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Overview

CloudVault is a cloud storage application built to make everyday file management straightforward. Users can upload and organise files, create folders, preview supported file types, manage deleted items, and share files with other registered users using role-based permissions.

The project is also a hands-on cloud and DevOps implementation: a React frontend, FastAPI backend, PostgreSQL metadata database, Docker-based services, and an AWS deployment using EC2 and S3.

> **Live application:** [https://cloudvaultt.tech](https://cloudvaultt.tech)

## Highlights

| Capability | What it provides |
| --- | --- |
| Authentication | Registration, login, logout, password recovery and reset, access tokens and refresh-token handling |
| File management | Multi-file upload with progress, download, rename, move, replace, search, sorting and filtering |
| File preview | Inline preview for supported image, PDF, text, audio and video files |
| Folder organisation | Nested folders, breadcrumbs, rename and move operations |
| Trash and recovery | Soft delete, restore, permanent delete, empty trash and automatic cleanup after 30 days |
| Secure sharing | Share with registered users as Viewer or Editor; update or revoke access |
| Storage insights | Per-user storage quotas, usage tracking and file-type breakdown |
| Administration | Platform statistics, user management, account activation controls, quotas, upload rules and activity log |
| Profile settings | Update profile details, change password and review account/storage information |

## Product workflow

```mermaid
flowchart LR
    A[Create account / Sign in] --> B[CloudVault dashboard]
    B --> C[Upload and organise files]
    C --> D[Create folders and preview files]
    D --> E{Need to share?}
    E -->|Yes| F[Choose Viewer or Editor]
    E -->|No| G[Manage personal storage]
    F --> H[Recipient accesses shared file]
    G --> I[Track storage and manage Trash]
    H --> I
```

## Architecture

```mermaid
flowchart TB
    U[User browser] --> FE[React + Vite frontend]
    FE --> NX[Nginx reverse proxy]
    NX --> API[FastAPI application]
    API --> AUTH[Authentication and authorisation]
    API --> DB[(PostgreSQL)]
    API --> STORE[(Storage interface)]
    STORE --> LOCAL[Local filesystem]
    STORE --> S3[(Amazon S3)]
    API --> MIG[Alembic migrations]
```

**How data is handled:** PostgreSQL stores users, file and folder metadata, sharing permissions and related application records. File contents are handled by the configured storage backend (local filesystem or Amazon S3). The API applies access checks before allowing file operations.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the component overview.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, React Router, Tailwind CSS, Axios, Lucide React |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy 2 |
| Database and migrations | PostgreSQL, Alembic |
| Object storage | Local filesystem / Amazon S3 via a storage abstraction |
| Web serving | Nginx |
| Containers | Docker, Docker Compose |
| Cloud | AWS EC2, S3, IAM; Terraform and an RDS-based reference configuration are included |
| Quality | Pytest, Ruff, GitHub Actions |

## Repository layout

```text
CloudVault/
├── backend/
│   ├── app/
│   │   ├── core/          # Settings, database, security and dependencies
│   │   ├── models/        # SQLAlchemy models
│   │   ├── schemas/       # Pydantic schemas
│   │   ├── routers/       # API routes
│   │   ├── services/      # Application/business logic
│   │   ├── storage/       # Local and S3 storage backends
│   │   └── middleware/    # Request/security middleware
│   ├── alembic/           # Database migrations
│   └── tests/             # Backend tests
├── frontend/              # React + Vite application
├── docs/                  # Architecture, design and deployment docs
├── infra/terraform/       # AWS reference infrastructure
├── .github/workflows/     # CI workflow
├── docker-compose.yml     # Local Docker environment
├── docker-compose.aws.yml # AWS EC2 + RDS + S3 reference layout
├── SETUP.md               # Detailed local setup guide
└── README.md
```

## Run locally

The quickest route is Docker. You need Docker Desktop (Windows/macOS) or Docker Engine with the Compose plugin (Linux).

```bash
# 1. Clone the repository
git clone https://github.com/sunny1234-del/CloudVault.git
cd CloudVault

# 2. Create your local environment file
# Windows PowerShell:
Copy-Item .env.docker.example .env
# macOS / Linux:
# cp .env.docker.example .env

# 3. Edit .env and set a strong POSTGRES_PASSWORD and JWT_SECRET_KEY

# 4. Build and start the application
docker compose up --build
```

Open **http://localhost:8080** when the containers are ready.

Create an administrator from a second terminal:

```bash
docker compose exec backend python -m app.cli create-admin \
  --email admin@example.com \
  --name "Admin User"
```

For manual setup, database creation, frontend development and troubleshooting, follow [SETUP.md](SETUP.md).

## Configuration

Use the example environment files as templates:

- `.env.docker.example` for the root Docker Compose setup.
- `backend/.env.example` for backend development.
- `frontend/.env.example` for frontend development.

Set your own passwords, JWT signing secret, database URLs and any required mail/storage settings in local environment files. **Never commit `.env` files, credentials, private keys, access tokens or real production secrets.**

## API and health checks

When running locally, FastAPI provides interactive API documentation at:

- Swagger UI: `http://localhost:8000/docs`
- Health endpoint: `http://localhost:8000/api/v1/health`

The public deployment health endpoint is:

- `https://cloudvaultt.tech/api/v1/health`

## Security approach

CloudVault is designed with server-side enforcement rather than relying on frontend visibility alone:

1. Request payloads are validated using Pydantic schemas.
2. Authenticated requests are associated with a user; account status is checked by the backend.
3. File ownership and share permissions are checked by the API before file operations.
4. File size, allowed file types and storage quotas are enforced server-side.
5. Passwords are stored using Argon2id hashing; token-based authentication is used for sessions.
6. The EC2 application uses an IAM role for AWS access rather than embedding long-lived AWS keys in application code.

No security design eliminates the need for ongoing review. Keep dependencies updated, restrict administrative access, protect environment files and review logs and backups as part of operations.

## Deployment

CloudVault contains multiple deployment configurations. They are not interchangeable:

| Deployment path | Configuration | Purpose |
| --- | --- | --- |
| Local Docker | `docker-compose.yml` | Local development and testing |
| AWS reference architecture | `docker-compose.aws.yml` and `infra/terraform/` | EC2 + RDS + S3 reference deployment |
| Existing live EC2 setup | Server-specific Compose and Nginx configuration | Current hosted application; verify server state before changing it |

The live application is available at [cloudvaultt.tech](https://cloudvaultt.tech). The repository's AWS reference configuration should not be assumed to match the live server. Before changing production, verify the active Compose files and environment, take database and storage backups, and prepare a rollback plan.

Detailed instructions: [AWS deployment guide](docs/DEPLOYMENT_AWS.md) · [Deployment models and safe-change checklist](docs/DEPLOYMENT_MODELS.md).

## Development commands

| Task | Command | Run from |
| --- | --- | --- |
| Start local stack | `docker compose up --build` | Repository root |
| Stop local stack | `docker compose down` | Repository root |
| Run backend tests | `pytest` | `backend/` with venv active |
| Lint backend | `ruff check .` | `backend/` |
| Format backend | `ruff format .` | `backend/` |
| Apply migrations | `alembic upgrade head` | `backend/` |
| Start frontend dev server | `npm run dev` | `frontend/` |
| Build frontend | `npm ci && npm run build` | `frontend/` |

## Roadmap

Potential next improvements for the project:

- Automated database backup verification and restore drills.
- Production monitoring, alerting and structured log retention.
- Expanded automated tests for file lifecycle and permission edge cases.
- Performance and accessibility checks for the frontend.
- Dependency and container image security scanning in CI.

## Contributing

Contributions and constructive feedback are welcome. For a change:

1. Create a feature branch from `main`.
2. Keep changes focused and add or update tests where appropriate.
3. Run the relevant backend tests and frontend build.
4. Open a pull request with a clear summary and verification notes.

Please do not include credentials, real user files, database dumps or production environment files in commits.

---

<div align="center">

**CloudVault — secure, organised file storage with control built in.**

Built as a cloud, full-stack and DevOps portfolio project.

</div>
