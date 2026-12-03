# CloudVault

A cloud storage platform: upload, organise, preview and share files securely.

Built as a full-stack, cloud and DevOps portfolio project with React, FastAPI, PostgreSQL and AWS.

**To run it, follow [SETUP.md](SETUP.md).**

## Features

| Area | What it does |
| --- | --- |
| Authentication | Register, log in, log out, forgot and reset password, Argon2id hashing, JWT access tokens, rotating refresh tokens in an httpOnly cookie, user and admin roles |
| Files | Multiple upload with progress, download, rename, move, replace content, search, sort, filter by type, inline preview (image, PDF, text, audio, video) |
| Folders | Nested folders, rename, move, breadcrumb navigation |
| Trash | Soft delete, restore, delete forever, empty Trash, automatic clean-up after 30 days |
| Sharing | Share a file with a registered user as Viewer or Editor, change or revoke access, Shared With Me and Shared By Me pages |
| Storage | Per-user quotas, live usage tracking, usage by file type |
| Admin | Platform statistics, user management, activate and deactivate accounts, quotas, upload rules, activity log |
| Profile | Update name, change password, account information, storage usage |

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router, Axios, Lucide icons |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy 2, Alembic |
| Database | PostgreSQL |
| Storage | Local filesystem or Amazon S3, behind one interface (`backend/app/storage`) |
| DevOps | Docker, Docker Compose, GitHub Actions, Terraform, AWS (EC2, RDS, S3, IAM, CloudWatch) |

## Repository structure

```text
cloudvault/
  backend/                 FastAPI application
    app/
      core/                settings, database, security, dependencies, errors
      models/              SQLAlchemy tables
      schemas/             Pydantic request and response shapes
      routers/             HTTP endpoints (auth, users, files, folders, sharing, admin)
      services/            business rules
      storage/             local and S3 storage backends
      middleware/          security headers, request logging
      utils/               safe filename handling
      cli.py               create-admin and purge-trash commands
    alembic/               database migrations
    tests/                 pytest suite
  frontend/                React application
    src/
      components/          ui, files, dashboard
      layouts/             AuthLayout, DashboardLayout
      pages/               the 11 required pages plus password reset and admin settings
      context/ hooks/ services/ routes/ utils/
  infra/terraform/         AWS infrastructure as code
  docs/                    design notes and AWS deployment guide
  .github/workflows/       CI pipeline
  docker-compose.yml       run everything locally with Docker
  docker-compose.aws.yml   production layout for EC2 + RDS + S3
```

## How a request is secured

1. Pydantic validates the input.
2. The access token identifies the user, and the user row is re-read so a deactivated account stops working at once.
3. The service checks ownership or the share permission. No access returns 404, so a file's existence is not revealed.
4. Limits are applied: file size, blocked types and the storage quota.

The frontend hides buttons for convenience only. Every rule is enforced by the API.

## Common commands

| Task | Where | Command |
| --- | --- | --- |
| Start the API | `backend/` | `uvicorn app.main:app --reload` |
| Start the web app | `frontend/` | `npm run dev` |
| Run tests | `backend/` | `pytest` |
| Lint and format | `backend/` | `ruff check .` and `ruff format .` |
| Apply migrations | `backend/` | `alembic upgrade head` |
| New migration after changing a model | `backend/` | `alembic revision --autogenerate -m "describe the change"` |
| Create an admin | `backend/` | `python -m app.cli create-admin --email you@example.com --name "Your Name"` |
| Run with Docker | repository root | `docker compose up --build` |

API documentation is generated automatically at http://localhost:8000/docs in development.

## More documentation

- [SETUP.md](SETUP.md): install and run locally
- [docs/DEPLOYMENT_AWS.md](docs/DEPLOYMENT_AWS.md): deploy to AWS with Terraform
- [docs/DESIGN.md](docs/DESIGN.md): design decisions, tokens and quality review
