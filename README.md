# Jira ⇄ Rocketlane Sync Service


<img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" /> <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" /> <img src="https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express.js" /> <img src="https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" /> <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" /> <img src="https://img.shields.io/badge/Swagger-85EA2D?style=for-the-badge&logo=swagger&logoColor=black" alt="Swagger" /> <img src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />

A production-ready, highly robust Node.js + TypeScript synchronization engine designed to bridge Jira Release streams and Rocketlane project structures. It enables automated, idempotent mapping of Jira releases into projects, epics into project phases, and tasks into task lists complete with field reconciliation and attachment sync.

---

## 🌟 Key Features

- **Automated Sync Pipeline**: Synchronizes Jira Releases directly into corresponding Rocketlane projects.
- **Hierarchical Domain Mapping**: Maps Jira Release ➔ Rocketlane Project, Epic ➔ Phase, and Tasks/Stories ➔ Tasks.
- **Idempotency & Reconciliations**: Safe to run repeatedly; handles entity renames, creates missing entities, and prevents duplicate records.
- **Attachment Propagation**: Automatically downloads attachments from Jira tasks and uploads them to synced Rocketlane tasks.
- **Initiative & Partner Grouping**: Allows mapping releases under central "Tracked Initiatives" linked to custom partner names.
- **Modern Tech Stack**: Fully typed with TypeScript, validated configurations with Zod, database mapping with Prisma ORM, and automated docs with Swagger UI.

---

## 📐 Architecture & Project Structure

The project implements **Clean Architecture** patterns with strict dependency injection to decouple routing, database adapters, integrations, and business logic.

```
src/
 ├── controllers/        HTTP API layer (Express request/response handling)
 ├── services/           Core business logic (Sync processing, Initiatives)
 ├── repositories/       Database operations (Prisma DB access wrappers)
 ├── integrations/       Third-party clients
 │    ├── jira/          Jira Cloud REST API client
 │    └── rocketlane/    Rocketlane REST API client
 ├── models/             Domain models and typings
 ├── mappers/            Data converters and status/priority maps
 ├── dtos/               Zod validation schemas and DTO typings
 ├── middleware/         Global error handling and winston logging middleware
 ├── config/             Zod-validated environment loading, database pool configuration
 ├── utils/              Winston logger instance, custom error hierarchy, retry decorators
 └── server.ts           App bootstrap and listener startup
```

---

## 🔄 Entity & Field Mapping Logic

### Hierarchy Sync
```
Jira Release (Fix Version) ────➔  Rocketlane Project
   └── Jira Epic           ────➔     └── Rocketlane Phase
        └── Jira Task      ────➔          └── Rocketlane Task
```

### Task Field Mapping
| Jira Task Field | Rocketlane Task Field | Notes / Mapping Logic |
|:---|:---|:---|
| `summary` | `taskName` | Syncs task title. |
| `description` | `taskDescription` | Syncs task description. |
| `status` | `status` | Normalized using a status mapping dictionary. |
| `priority` | `priority` | Normalized using a priority mapping dictionary. |
| `startDate` | `startDate` | Syncs start date. |
| `dueDate` | `dueDate` | Syncs due date. |
| `assignee` | `assigneeEmail` | Maps Jira assignee email to Rocketlane owner. |
| `key` (Jira Issue Key) | Link / Integration | Linked via Rocketlane Jira Integration. |
| `attachments` | Task Files | Idempotently downloads and re-uploads attachments. |

---

## 📦 Prerequisites

- **Node.js** 20.x or higher
- **PostgreSQL** 15.x or higher (or run via Docker Compose)
- **Jira Cloud** account with email and API Token
- **Rocketlane** account with API Key and workspace access

---

## 🚀 Setup & Installation

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/AmanKrSahu/jira-rocketlane-integration.git
cd jira-rocketlane-integration
npm install
```

### 2. Configure Environment Variables
Copy the template and fill in your values:
```bash
cp .env.example .env
```

Ensure all variables are populated:
```env
PORT=8000
NODE_ENV=development

# Jira Credentials & Targets
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_EMAIL=your-email@example.com
JIRA_API_TOKEN=your-jira-api-token
JIRA_PROJECT_KEY=PROJ
JIRA_PROJECT_NAME=Jira Project Name

# Rocketlane Settings
ROCKETLANE_BASE_URL=https://api.rocketlane.com
ROCKETLANE_API_KEY=your-rocketlane-api-key
ROCKETLANE_DEFAULT_OWNER_EMAIL=your-email@yourcompany.com
ROCKETLANE_WORKSPACE_API_URL=https://your-workspace.api.rocketlane.com
ROCKETLANE_JIRA_INTEGRATION_ID=your-integration-id

# Database Config
DB_HOST=localhost
DB_PORT=5432
DB_NAME=jira_rocketlane
DB_USER=postgres
DB_PASSWORD=postgres
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/jira_rocketlane

# Sync Tuning
SYNC_BATCH_SIZE=50
SYNC_RETRY_COUNT=3
```

### 3. Run Database Migrations
Deploy the Prisma schema to the database:
```bash
npm run prisma:migrate
```

### 4. Start the Application

**Development Mode (Hot Reloading):**
```bash
npm run dev
```

**Production Mode:**
```bash
npm run build
npm start
```

---

## 🐳 Docker Deployment

The application includes fully dockerized support for deploying both the PostgreSQL database and the API service in one step:

```bash
# Start the full stack in background
docker-compose up -d

# Force a rebuild of the application image
docker-compose up -d --build

# Shutdown the container stack
docker-compose down
```

---

## 🌐 API Documentation

The full API documentation including request payloads, response bodies, and error code references is located in [docs/api_documentation.md](docs/api_documentation.md).

Additionally, when running the application locally, you can view and test the interactive API documentation via Swagger UI at:
`http://localhost:8000/api-docs`

---

## 🧪 Testing

The codebase includes an extensive suite of unit and integration tests written in Jest:

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate code coverage reports
npm run test:coverage
```

---

## 🚀 Need Help?

Feel free to connect or reach out!

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/amankrsahu) &nbsp; [![Instagram](https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white)](https://www.instagram.com/itz.amansahu/) &nbsp; [![Discord](https://img.shields.io/badge/Discord-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.com/users/539751578866024479)
