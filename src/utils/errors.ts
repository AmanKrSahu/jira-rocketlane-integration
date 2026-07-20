export class AppError extends Error {
  constructor(
    public readonly errorCode: string,
    message: string,
    public readonly statusCode: number = 500
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class JiraReleaseNotFoundError extends AppError {
  constructor(releaseKey: string) {
    super('JIRA_RELEASE_NOT_FOUND', `Release ${releaseKey} not found`, 404);
  }
}

export class JiraProjectMismatchError extends AppError {
  constructor(projectKey: string) {
    super('JIRA_PROJECT_MISMATCH', `Project key ${projectKey} is not allowed`, 400);
  }
}

export class RocketlaneApiError extends AppError {
  constructor(message: string) {
    super('ROCKETLANE_API_ERROR', message, 502);
  }
}

export class JiraApiError extends AppError {
  constructor(message: string) {
    super('JIRA_API_ERROR', message, 502);
  }
}

export class SyncAlreadyInProgressError extends AppError {
  constructor(releaseKey: string) {
    super('SYNC_IN_PROGRESS', `Sync already in progress for release ${releaseKey}`, 409);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message, 400);
  }
}

export class InitiativeNotTrackedError extends AppError {
  constructor(initiativeKey: string) {
    super(
      'INITIATIVE_NOT_TRACKED',
      `Initiative ${initiativeKey} is not in the tracked list. Add it via POST /initiatives before syncing.`,
      403
    );
  }
}

export class InitiativeAlreadyTrackedError extends AppError {
  constructor(initiativeKey: string) {
    super('INITIATIVE_ALREADY_TRACKED', `Initiative ${initiativeKey} is already being tracked`, 409);
  }
}

export class InitiativeNotFoundError extends AppError {
  constructor(initiativeKey: string) {
    super('INITIATIVE_NOT_FOUND', `Initiative ${initiativeKey} is not tracked`, 404);
  }
}
