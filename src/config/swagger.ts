export const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'Jira → Rocketlane Sync API',
    version: '1.0.0',
    description: [
      'Synchronizes Jira releases into Rocketlane project structure.',
      '',
      '**Hierarchy mapping:**',
      '- Jira Initiative → tracked registry (gate for syncs)',
      '- Jira Release → Rocketlane Project',
      '- Jira Epic → Rocketlane Phase',
      '- Jira Task / Story → Rocketlane Task (with Jira native link for real-time sync)',
    ].join('\n'),
    contact: { name: 'Joveo Engineering' },
  },
  servers: [{ url: 'http://localhost:8000', description: 'Local' }],
  tags: [
    { name: 'Health', description: 'Service health check' },
    {
      name: 'Initiatives',
      description:
        'Manage tracked Jira initiatives. An initiative must be registered here before any of its releases can be synced.',
    },
    {
      name: 'Sync',
      description:
        'Trigger and monitor Jira → Rocketlane synchronisation. The initiative must be tracked first.',
    },
  ],
  paths: {

    // ── Health ───────────────────────────────────────────────────────────
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        responses: {
          200: {
            description: 'Service and database are UP',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/HealthResponse' },
                example: { status: 'UP', database: 'UP' },
              },
            },
          },
          503: {
            description: 'Database is unreachable',
            content: {
              'application/json': {
                example: { status: 'DOWN', database: 'DOWN' },
              },
            },
          },
        },
      },
    },

    // ── Initiatives ──────────────────────────────────────────────────────
    '/initiatives': {
      post: {
        tags: ['Initiatives'],
        summary: 'Register a Jira initiative for tracking',
        description:
          'Adds an initiative to the tracked list. Only releases belonging to a tracked initiative can be synced.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/AddInitiativeRequest' },
              example: {
                initiativeKey: 'PROJ-10',
                partnerName: 'Workday',
              },
            },
          },
        },
        responses: {
          201: {
            description: 'Initiative registered successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Initiative' },
                example: {
                  id: 'uuid-xxx',
                  jiraInitiativeKey: 'PROJ-10',
                  partnerName: 'Workday',
                  createdAt: '2024-01-15T10:00:00.000Z',
                },
              },
            },
          },
          400: { $ref: '#/components/responses/ValidationError' },
          409: {
            description: 'Initiative already tracked',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  errorCode: 'INITIATIVE_ALREADY_TRACKED',
                  message: 'Initiative PROJ-10 is already being tracked',
                },
              },
            },
          },
        },
      },

      get: {
        tags: ['Initiatives'],
        summary: 'List all tracked initiatives',
        description: 'Returns every tracked initiative along with all releases that have been synced under it.',
        responses: {
          200: {
            description: 'List of tracked initiatives',
            content: {
              'application/json': {
                schema: {
                  type: 'array',
                  items: { $ref: '#/components/schemas/InitiativeWithReleases' },
                },
                example: [
                  {
                    id: 'uuid-xxx',
                    jiraInitiativeKey: 'PROJ-10',
                    partnerName: 'Workday',
                    createdAt: '2024-01-15T10:00:00.000Z',
                    releases: [
                      {
                        releaseKey: 'PROJ-3222',
                        releaseName: 'Client Test',
                        rocketlaneProjectId: 'rl-proj-123',
                        syncStatus: 'COMPLETED',
                      },
                    ],
                  },
                ],
              },
            },
          },
        },
      },
    },

    '/initiatives/{initiativeKey}': {
      delete: {
        tags: ['Initiatives'],
        summary: 'Remove an initiative from tracking',
        description: 'Stops tracking the initiative. Existing sync records are preserved.',
        parameters: [
          {
            name: 'initiativeKey',
            in: 'path',
            required: true,
            description: 'Jira issue key of the initiative (e.g. PROJ-10)',
            schema: { type: 'string', example: 'PROJ-10' },
          },
        ],
        responses: {
          204: { description: 'Initiative removed — no content returned' },
          404: {
            description: 'Initiative not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  errorCode: 'INITIATIVE_NOT_FOUND',
                  message: 'Initiative PROJ-10 is not tracked',
                },
              },
            },
          },
        },
      },
    },

    // ── Sync ─────────────────────────────────────────────────────────────
    '/sync/release': {
      post: {
        tags: ['Sync'],
        summary: 'Trigger sync for a Jira release',
        description: [
          'Syncs a Jira release into Rocketlane:',
          '1. Validates the initiative is tracked',
          '2. Creates the Rocketlane project if it does not exist',
          '3. Creates phases from Jira epics',
          '4. Creates tasks from Jira tasks/stories with all fields mapped',
          '5. Links each Rocketlane task to its Jira ticket (enables native real-time sync)',
          '6. Uploads Jira attachments to Rocketlane task files',
          '',
          'Safe to call multiple times — fully idempotent.',
        ].join('\n'),
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TriggerSyncRequest' },
              example: {
                releaseKey: 'PROJ-3222',
                initiativeKey: 'PROJ-10',
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Sync completed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SyncResult' },
                example: {
                  success: true,
                  projectCreated: true,
                  phasesCreated: 2,
                  tasksCreated: 4,
                },
              },
            },
          },
          400: { $ref: '#/components/responses/ValidationError' },
          403: {
            description: 'Initiative is not in the tracked list',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  errorCode: 'INITIATIVE_NOT_TRACKED',
                  message:
                    'Initiative PROJ-10 is not in the tracked list. Add it via POST /initiatives before syncing.',
                },
              },
            },
          },
          404: {
            description: 'Jira release not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  errorCode: 'JIRA_RELEASE_NOT_FOUND',
                  message: 'Release PROJ-3222 not found',
                },
              },
            },
          },
          502: {
            description: 'Upstream API error (Jira or Rocketlane)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
        },
      },
    },

    '/sync/{releaseKey}': {
      get: {
        tags: ['Sync'],
        summary: 'Get sync status for a release',
        parameters: [
          {
            name: 'releaseKey',
            in: 'path',
            required: true,
            description: 'Jira release key (e.g. PROJ-3222)',
            schema: { type: 'string', example: 'PROJ-3222' },
          },
        ],
        responses: {
          200: {
            description: 'Current sync status for this release',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SyncStatus' },
                example: {
                  releaseKey: 'PROJ-3222',
                  rocketlaneProjectId: 'rl-proj-123',
                  initiativeKey: 'PROJ-10',
                  partnerName: 'Workday',
                  status: 'COMPLETED',
                },
              },
            },
          },
          404: {
            description: 'No sync record found for this release',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
                example: {
                  success: false,
                  errorCode: 'SYNC_NOT_FOUND',
                  message: 'No sync record found for release PROJ-3222',
                },
              },
            },
          },
        },
      },
    },

    '/sync/{releaseKey}/resync': {
      post: {
        tags: ['Sync'],
        summary: 'Resync (reconcile) a release',
        description: [
          'Re-runs the full sync for an already-synced release:',
          '- Creates any missing phases or tasks added to Jira since the last sync',
          '- Updates field changes (name, status, assignee, priority, due date, start date)',
          '- Uploads any new Jira attachments',
          '- Skips entities that are already in sync (idempotent)',
          '',
          'No `initiativeKey` needed — it is stored from the original sync.',
        ].join('\n'),
        parameters: [
          {
            name: 'releaseKey',
            in: 'path',
            required: true,
            description: 'Jira release key (e.g. PROJ-3222)',
            schema: { type: 'string', example: 'PROJ-3222' },
          },
        ],
        responses: {
          200: {
            description: 'Resync completed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SyncResult' },
                example: {
                  success: true,
                  projectCreated: false,
                  phasesCreated: 0,
                  tasksCreated: 1,
                },
              },
            },
          },
          404: {
            description: 'Release has never been synced',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorResponse' },
              },
            },
          },
          502: { description: 'Upstream API error' },
        },
      },
    },
  },

  // ── Reusable components ────────────────────────────────────────────────────
  components: {
    schemas: {
      HealthResponse: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['UP', 'DOWN'] },
          database: { type: 'string', enum: ['UP', 'DOWN'] },
        },
      },

      AddInitiativeRequest: {
        type: 'object',
        required: ['initiativeKey', 'partnerName'],
        properties: {
          initiativeKey: {
            type: 'string',
            example: 'PROJ-10',
            description: 'Jira issue key of the Initiative (must match pattern [A-Z]+-\\d+)',
          },
          partnerName: {
            type: 'string',
            example: 'Workday',
            description: 'Human-readable partner name (1:1 mapping with initiative)',
          },
        },
      },

      Initiative: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          jiraInitiativeKey: { type: 'string', example: 'PROJ-10' },
          partnerName: { type: 'string', example: 'Workday' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },

      InitiativeWithReleases: {
        allOf: [
          { $ref: '#/components/schemas/Initiative' },
          {
            type: 'object',
            properties: {
              releases: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    releaseKey: { type: 'string', example: 'PROJ-3222' },
                    releaseName: { type: 'string', example: 'Client Test' },
                    rocketlaneProjectId: { type: 'string', example: 'rl-proj-123' },
                    syncStatus: {
                      type: 'string',
                      enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED'],
                    },
                  },
                },
              },
            },
          },
        ],
      },

      TriggerSyncRequest: {
        type: 'object',
        required: ['releaseKey', 'initiativeKey'],
        properties: {
          releaseKey: {
            type: 'string',
            example: 'PROJ-3222',
            description: 'Jira release key to sync (must start with the configured project key)',
          },
          initiativeKey: {
            type: 'string',
            example: 'PROJ-10',
            description: 'Jira initiative key — must be registered via POST /initiatives first',
          },
        },
      },

      SyncResult: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          projectCreated: {
            type: 'boolean',
            example: true,
            description: 'true if a new Rocketlane project was created, false if it already existed',
          },
          phasesCreated: {
            type: 'integer',
            example: 2,
            description: 'Number of new Rocketlane phases created in this sync run',
          },
          tasksCreated: {
            type: 'integer',
            example: 4,
            description: 'Number of new Rocketlane tasks created in this sync run',
          },
        },
      },

      SyncStatus: {
        type: 'object',
        properties: {
          releaseKey: { type: 'string', example: 'PROJ-3222' },
          rocketlaneProjectId: { type: 'string', example: 'rl-proj-123' },
          initiativeKey: { type: 'string', nullable: true, example: 'PROJ-10' },
          partnerName: { type: 'string', nullable: true, example: 'Workday' },
          status: {
            type: 'string',
            enum: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED'],
            example: 'COMPLETED',
          },
        },
      },

      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          errorCode: {
            type: 'string',
            example: 'INITIATIVE_NOT_TRACKED',
            description: 'Machine-readable error code',
          },
          message: {
            type: 'string',
            example: 'Initiative PROJ-10 is not in the tracked list.',
            description: 'Human-readable error description',
          },
        },
      },
    },

    responses: {
      ValidationError: {
        description: 'Request body failed validation',
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorResponse' },
            example: {
              success: false,
              errorCode: 'VALIDATION_ERROR',
              message: 'initiativeKey is required, partnerName is required',
            },
          },
        },
      },
    },
  },
};
