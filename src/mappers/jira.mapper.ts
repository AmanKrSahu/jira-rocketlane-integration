import { JiraIssue, JiraEpic, JiraTask } from '../models/jira.model';
import { adfToPlainText } from '../utils/adf-to-text';
import { env } from '../config/env';

export class JiraMapper {
  static toJiraEpic(issue: JiraIssue, tasks: JiraTask[]): JiraEpic {
    return {
      id: issue.id,
      key: issue.key,
      name: issue.fields.summary,
      tasks,
    };
  }

  static toJiraTask(issue: JiraIssue): JiraTask {
    const baseUrl = env.jira.baseUrl.replace(/\/$/, '');

    // Start date: try standard field first, then custom field fallback
    const startDate =
      issue.fields.startdate ??
      issue.fields.customfield_startdate ??
      undefined;

    return {
      id: issue.id,
      key: issue.key,
      name: issue.fields.summary,
      description: adfToPlainText(issue.fields.description),
      issueType: issue.fields.issuetype.name,
      status: issue.fields.status.name,
      statusCategory: issue.fields.status.statusCategory.key,
      assigneeEmail: issue.fields.assignee?.emailAddress,
      assigneeName: issue.fields.assignee?.displayName,
      reviewerEmail: issue.fields.customfield_reviewer?.emailAddress,
      reviewerName: issue.fields.customfield_reviewer?.displayName,
      priority: issue.fields.priority?.name,
      startDate: startDate ?? undefined,
      dueDate: issue.fields.duedate ?? undefined,
      labels: issue.fields.labels ?? [],
      attachments: issue.fields.attachment ?? [],
      jiraIssueKey: issue.key,
      jiraUrl: `${baseUrl}/browse/${issue.key}`,
    };
  }
}
