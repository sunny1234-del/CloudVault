# CloudVault: setup guide

This guide gets CloudVault running on your own computer. Pick **one** of the two routes.

| | Route A: Docker | Route B: Manual |
| --- | --- | --- |
| Best for | Seeing the app run quickly | Developing and learning the code |
| You install | Docker Desktop only | Python, Node.js, PostgreSQL |
| Start command | `docker compose up --build` | Two terminals: `uvicorn` and `npm run dev` |
| App address | http://localhost:8080 | http://localhost:5173 |

All commands are run in a terminal. In VS Code open one with **Terminal > New Terminal**.

---

## Route A: run everything with Docker

### A1. Install

| Tool | Version | Check it works |
| --- | --- | --- |
| Docker Desktop (Windows, macOS) or Docker Engine + Compose plugin (Linux) | Current | `docker --version` and `docker compose version` |

On Windows, Docker Desktop needs WSL 2. The installer offers to enable it.

### A2. Create the settings file

In the `cloudvault` folder (the one containing `docker-compose.yml`):

```bash
# Windows (PowerShell)
Copy-Item .env.docker.example .env

# macOS / Linux
cp .env.docker.example .env
```

Open `.env` and set both values:

- `POSTGRES_PASSWORD`: any password made of letters and numbers.
- `JWT_SECRET_KEY`: a long random value. If you have Python: `python -c "import secrets; print(secrets.token_urlsafe(64))"`. Otherwise type 60 or more random letters and numbers.

### A3. Start

```bash
docker compose up --build
```

The first run downloads images and installs packages, which takes a few minutes. When the log shows `Uvicorn running`, open **http://localhost:8080**.

### A4. Create your admin account

In a second terminal, in the same folder:

```bash
docker compose exec backend python -m app.cli create-admin --email admin@example.com --name "Admin User"
```

You are asked to type a password twice. Then log in on the website with that email.

### A5. Stop

Press `Ctrl + C`, then:

```bash
docker compose down        # stop and keep your data
docker compose down -v     # stop and DELETE the database and uploaded files
```

---

## Route B: manual setup for development

### B1. Install these tools

| Tool | Version | Used for | Check it works |
| --- | --- | --- | --- |
| Python | 3.12 or newer | Backend | `python --version` (macOS/Linux: `python3 --version`) |
| Node.js | 20 or newer (LTS) | Frontend | `node --version` and `npm --version` |
| PostgreSQL | 16 or newer (15 is the minimum) | Database | `psql --version` |
| Git | Any recent | Version control | `git --version` |
| VS Code | Latest | Editor | It opens |
| Postman | Latest (optional) | Trying the API by hand | It opens |

Notes for the installers:

- **Python on Windows:** tick **"Add python.exe to PATH"** on the first installer screen.
- **PostgreSQL:** remember the password you set for the `postgres` user. Keep the default port `5432`.
- **PostgreSQL on Windows:** if `psql` is "not recognized", add `C:\Program Files\PostgreSQL\16\bin` to your PATH, or use the **SQL Shell (psql)** app from the Start menu.

Helpful VS Code extensions: Python, Pylance, Ruff, Tailwind CSS IntelliSense, ES7+ React snippets.

### B2. Create the databases

Open the PostgreSQL shell as the admin user:

- Windows: Start menu > **SQL Shell (psql)**, press Enter for each default, then type the `postgres` password.
- macOS / Linux: `psql -U postgres` (on some Linux systems: `sudo -u postgres psql`).

Run these three lines, with your own password (letters and numbers only keeps things simple):

```sql
CREATE USER cloudvault_user WITH PASSWORD 'YourPassword123';
CREATE DATABASE cloudvault_db OWNER cloudvault_user;
CREATE DATABASE cloudvault_test OWNER cloudvault_user;
```

Type `\q` to leave. `cloudvault_db` is for development. `cloudvault_test` is used only by the automated tests.

### B3. Set up the backend

Run these in the `cloudvault/backend` folder.

**1. Create and activate a virtual environment** (keeps this project's packages separate):

```bash
# Windows (PowerShell)
python -m venv .venv
.venv\Scripts\Activate.ps1

# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
```

Your prompt now starts with `(.venv)`. You must activate it again in every new terminal.

**2. Install the packages:**

```bash
pip install -r requirements-dev.txt
```

**3. Create the settings file:**

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# macOS / Linux
cp .env.example .env
```

Open `backend/.env` and change three lines:

- `DATABASE_URL`: replace `your_password` with the password from step B2.
- `TEST_DATABASE_URL`: the same password.
- `JWT_SECRET_KEY`: paste the output of `python -c "import secrets; print(secrets.token_urlsafe(64))"`.

**4. Create the database tables:**

```bash
alembic upgrade head
```

This runs the migration in `alembic/versions/` and creates all eight tables.

**5. Create your admin account:**

```bash
python -m app.cli create-admin --email admin@example.com --name "Admin User"
```

**6. Start the API:**

```bash
uvicorn app.main:app --reload
```

Check it:

- http://localhost:8000/api/v1/health should show `{"status":"ok","environment":"development"}`.
- http://localhost:8000/docs shows every endpoint (Swagger UI), where you can try them.

Leave this terminal running.

### B4. Set up the frontend

Open a **second** terminal in the `cloudvault/frontend` folder:

```bash
npm install
npm run dev
```

Open **http://localhost:5173**. Register a user, or log in as the admin you created.

No frontend `.env` file is needed. Vite forwards every `/api` request to `http://localhost:8000` (see `vite.config.js`).

### B5. Run the automated tests

In the backend terminal (virtual environment active, in `cloudvault/backend`):

```bash
pytest
```

The tests use the `cloudvault_test` database and a temporary folder, never your real data.

### B6. Every day after that

Terminal 1, in `cloudvault/backend`:

```bash
.venv\Scripts\Activate.ps1      # Windows.  macOS / Linux: source .venv/bin/activate
alembic upgrade head            # only needed after pulling new migrations
uvicorn app.main:app --reload
```

Terminal 2, in `cloudvault/frontend`:

```bash
npm run dev
```

---

## Things to try once it runs

1. Register a second user in a private browser window.
2. As the first user: upload files, create nested folders, move, rename, preview, trash and restore.
3. Share a file with the second user as Viewer, then as Editor, and see what each can do.
4. As admin: open **Admin Dashboard**, deactivate the second user, change a quota, block a file extension.
5. Forgot password: request a reset. In development the reset link is printed in the **backend terminal**.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| PowerShell says running scripts is disabled when activating `.venv` | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, then activate again |
| `password authentication failed for user "cloudvault_user"` | The password in `DATABASE_URL` does not match the one from step B2 |
| Your database password contains `@`, `:`, `/` or `#` | Those break the URL. Use letters and numbers, or URL-encode them (`@` becomes `%40`) |
| `syntax error at or near "NULLS"` during `alembic upgrade head` | Your PostgreSQL is older than version 15. Install 16 |
| `Address already in use` on port 8000 or 5173 | Another program uses the port. Stop it, or run `uvicorn app.main:app --reload --port 8001` and change the port in `frontend/vite.config.js` |
| The website says it cannot reach the server | The backend terminal is not running, or it stopped with an error. Read its last lines |
| `ModuleNotFoundError` when starting the API | The virtual environment is not active, or `pip install` was not run inside it |

## What has and has not been tested

This project was written in an environment with no internet access, so the Python and JavaScript packages could not be installed there. Be aware of what that means:

- **Checked:** all Python code compiles and passes the Ruff linter with no undefined names. All frontend files pass a syntax and import check, and every page was rendered once on a server with stand-in libraries. The filename-safety and local-storage code passed direct tests.
- **Not yet run:** the API against a real PostgreSQL, the 37 automated tests in `backend/tests`, the real frontend build, the Docker images, and the Terraform configuration.

So the first thing to do after setup is run `pytest` and click through the app. If something fails, copy the full error message and it can be fixed quickly.
