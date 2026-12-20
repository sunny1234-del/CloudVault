# CloudVault architecture

## Application request flow

```mermaid
flowchart TD
    U[User browser] --> N[Nginx / React frontend]
    N -->|/api requests| A[FastAPI backend]
    A --> D[(PostgreSQL metadata)]
    A --> S[(Local storage or Amazon S3)]
    A --> M[Authentication and authorization]
    M --> A
```

The database stores application metadata, users, folders, file records and sharing
permissions. File bytes are handled by the configured storage backend.

## Main components

| Component | Responsibility |
| --- | --- |
| React + Vite | User interface and client-side routing |
| Nginx | Static frontend delivery and API reverse proxy |
| FastAPI | Authentication, validation, business rules and API endpoints |
| PostgreSQL | Users, metadata, folders, shares and activity records |
| Local/S3 storage | File contents, depending on `STORAGE_BACKEND` |
| Alembic | Versioned database schema migrations |
| GitHub Actions | Backend checks, frontend build and Docker image build |
| Terraform | AWS reference infrastructure provisioning |
