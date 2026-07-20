# API Documentation

Detailed REST API specifications for the Jira ⇄ Rocketlane Sync Service. All endpoints support standard JSON request and response bodies unless specified otherwise.

---

## 🌐 Base URL
By default, the server runs locally on:
`http://localhost:8000` (or the port defined in your `.env` file).

---

## 🚦 Endpoints Summary

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| **GET** | `/health` | Verify API and Database status. |
| **POST** | `/initiatives` | Track a new Jira Initiative with a Partner name. |
| **GET** | `/initiatives` | List all tracked initiatives and their associated sync projects. |
| **DELETE** | `/initiatives/:initiativeKey` | Stop tracking a specific initiative. |
| **POST** | `/sync/release` | Trigger an initial sync process for a Jira Release. |
| **GET** | `/sync/:releaseKey` | Check the current synchronization status of a Jira Release. |
| **POST** | `/sync/:releaseKey/resync` | Trigger reconciliation of fields and attachments. |

---

## 🩺 System Health Check

### Get Service & DB Status
Checks whether the Express service is active and verifies database pool connectivity.

* **Endpoint**: `GET /health`
* **Headers**: None required
* **Response (200 OK)**:
```json
{
  "status": "UP",
  "database": "UP"
}
```
* **Response (503 Service Unavailable)**:
```json
{
  "status": "DOWN",
  "database": "DOWN"
}
```

---

## 📋 Tracked Initiatives API
Tracked initiatives act as high-level groupings linking specific Jira issues (under an Initiative parent key) to Rocketlane projects and assign partners.

### 1. Add Tracked Initiative
Registers a new parent initiative key.

* **Endpoint**: `POST /initiatives`
* **Request Headers**: `Content-Type: application/json`
* **Request Body**:
  * `initiativeKey` (string, required): A valid Jira issue key matching pattern `/^[A-Z]+-\d+$/` (e.g. `PROJ-10`).
  * `partnerName` (string, required): Name of the client or partner associated with the initiative.
```json
{
  "initiativeKey": "PROJ-12",
  "partnerName": "Acme Corp"
}
```
* **Response (201 Created)**:
```json
{
  "id": "e29e92a8-12cd-4fa9-8b9a-7c98de6f54b1",
  "jiraInitiativeKey": "PROJ-12",
  "partnerName": "Acme Corp",
  "createdAt": "2026-07-20T09:30:00.000Z"
}
```
* **Response (400 Bad Request)**:
```json
{
  "success": false,
  "errorCode": "VALIDATION_ERROR",
  "message": "initiativeKey must be a valid Jira issue key (e.g. PROJ-10)"
}
```

### 2. List Tracked Initiatives
Retrieves all initiatives along with the synchronization records for releases tied to them.

* **Endpoint**: `GET /initiatives`
* **Request Headers**: None
* **Response (200 OK)**:
```json
[
  {
    "id": "e29e92a8-12cd-4fa9-8b9a-7c98de6f54b1",
    "jiraInitiativeKey": "PROJ-12",
    "partnerName": "Acme Corp",
    "createdAt": "2026-07-20T09:30:00.000Z",
    "releases": [
      {
        "releaseKey": "PROJ-3222",
        "releaseName": "Beta Launch",
        "rocketlaneProjectId": "RL_123",
        "syncStatus": "COMPLETED"
      }
    ]
  }
]
```

### 3. Remove Tracked Initiative
Deletes the tracked initiative registration.

* **Endpoint**: `DELETE /initiatives/:initiativeKey`
* **Request Params**:
  * `initiativeKey` (string, required): The key of the initiative (e.g. `PROJ-12`).
* **Response (204 No Content)**: (Empty body)

---

## 🔄 Synchronization API

### 1. Trigger Sync
Triggers an automated synchronization of the specified Jira Release. This will query the Jira Release, verify the initiative, create the corresponding Rocketlane project structure, phases, and tasks, and push attachments.

* **Endpoint**: `POST /sync/release`
* **Request Headers**: `Content-Type: application/json`
* **Request Body**:
  * `releaseKey` (string, required): The target Jira release / fix version key.
  * `initiativeKey` (string, required): The parent Tracked Initiative key.
```json
{
  "releaseKey": "PROJ-3222",
  "initiativeKey": "PROJ-12"
}
```
* **Response (200 OK)**:
```json
{
  "success": true,
  "projectCreated": true,
  "phasesCreated": 2,
  "tasksCreated": 8
}
```
* **Response (400 Bad Request / 404 Not Found)**:
```json
{
  "success": false,
  "errorCode": "INITIATIVE_NOT_TRACKED",
  "message": "Initiative key PROJ-12 is not tracked. Please add it first."
}
```

### 2. Get Sync Status
Fetch the current synchronization status and mappings for a Jira release key.

* **Endpoint**: `GET /sync/:releaseKey`
* **Request Params**:
  * `releaseKey` (string, required): The Jira release key (e.g. `PROJ-3222`).
* **Response (200 OK)**:
```json
{
  "releaseKey": "PROJ-3222",
  "rocketlaneProjectId": "RL_123",
  "initiativeKey": "PROJ-12",
  "partnerName": "Acme Corp",
  "status": "COMPLETED"
}
```
* **Response (404 Not Found)**:
```json
{
  "success": false,
  "errorCode": "SYNC_NOT_FOUND",
  "message": "No sync record found for release PROJ-3222"
}
```

### 3. Resync / Reconcile
Manually triggers a full reconciliation of the synchronization status. It searches for updated titles, descriptions, due dates, assignees, or statuses on both sides, makes necessary edits in Rocketlane, and downloads/uploads any newly added attachments since the last sync.

* **Endpoint**: `POST /sync/:releaseKey/resync`
* **Request Params**:
  * `releaseKey` (string, required): The Jira release key (e.g. `PROJ-3222`).
* **Response (200 OK)**:
```json
{
  "success": true,
  "projectCreated": false,
  "phasesCreated": 0,
  "tasksCreated": 2
}
```

---

## ⚠️ Error Codes Dictionary

The sync service responds with standard errors using the format:
```json
{
  "success": false,
  "errorCode": "ERROR_CODE",
  "message": "Detailed error message here"
}
```

| HTTP Status | Error Code (`errorCode`) | Description |
| :--- | :--- | :--- |
| **400** | `VALIDATION_ERROR` | Request payload failed Zod schema checks. |
| **400** | `JIRA_PROJECT_MISMATCH` | Provided release key does not match allowed project prefix (`JIRA_PROJECT_KEY`). |
| **404** | `JIRA_RELEASE_NOT_FOUND` | Release version key was not found in Jira Cloud. |
| **404** | `INITIATIVE_NOT_TRACKED` | The specified initiative key is not registered. |
| **404** | `SYNC_NOT_FOUND` | No historical database entry found for the requested sync key. |
| **502** | `JIRA_API_ERROR` | Jira REST API call returned an error or timed out. |
| **502** | `ROCKETLANE_API_ERROR` | Rocketlane REST API call returned an error or timed out. |
| **500** | `INTERNAL_SERVER_ERROR` | An unexpected application failure occurred. |
