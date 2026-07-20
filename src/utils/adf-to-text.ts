import { JiraAdfContent, JiraAdfDocument } from '../models/jira.model';

/**
 * Converts an Atlassian Document Format (ADF) document into plain text.
 * Used to extract Jira description text to pass to Rocketlane.
 */
export function adfToPlainText(doc?: JiraAdfDocument | null): string {
  if (!doc) return '';
  return extractText(doc.content ?? []).trim();
}

function extractText(nodes: JiraAdfContent[]): string {
  return nodes.map(nodeToText).join('');
}

function nodeToText(node: JiraAdfContent): string {
  switch (node.type) {
    case 'text':
      return node.text ?? '';

    case 'paragraph':
    case 'blockquote':
      return extractText(node.content ?? []) + '\n';

    case 'heading':
      return extractText(node.content ?? []) + '\n';

    case 'bulletList':
    case 'orderedList':
      return extractText(node.content ?? []);

    case 'listItem':
      return '• ' + extractText(node.content ?? []).trimStart();

    case 'codeBlock':
      return extractText(node.content ?? []) + '\n';

    case 'rule':
      return '---\n';

    case 'hardBreak':
      return '\n';

    case 'mention':
      return (node.attrs?.['text'] as string) ?? '';

    case 'inlineCard':
    case 'blockCard':
      return (node.attrs?.['url'] as string) ?? '';

    default:
      return extractText(node.content ?? []);
  }
}
