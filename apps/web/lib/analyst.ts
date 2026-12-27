export interface Message {
  role: "user" | "assistant";
  content: string;
  /** A notice from the site (rate limit, failure), not something Vision said. Never sent as history. */
  error?: boolean;
}

// The route accepts at most this many earlier messages, so only the most recent are sent.
const MAX_HISTORY_MESSAGES = 8;

/** The conversation to send with a new question: real exchanges only, newest last. */
export function historyFor(messages: Message[]) {
  return messages
    .slice(1) // the greeting
    .filter((m) => !m.error && m.content.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map(({ role, content }) => ({ role, content }));
}
