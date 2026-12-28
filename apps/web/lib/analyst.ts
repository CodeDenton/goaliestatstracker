export interface Message {
  role: "user" | "assistant";
  content: string;
  /** A notice from the site (rate limit, failure), not something Vision said. Never sent as history. */
  error?: boolean;
  /** An answer that broke off partway. Shown, but never sent as history. */
  incomplete?: boolean;
}

// What the route accepts as history; anything more is refused.
export const MAX_HISTORY_MESSAGES = 8;
export const MAX_HISTORY_MESSAGE_LENGTH = 2_000;

/** Set on the route's own error responses, whose text is written for the visitor. */
export const NOTICE_HEADER = "X-Analyst-Notice";

/** The conversation to send with a new question: real exchanges only, newest last. */
export function historyFor(messages: Message[]) {
  const history = messages
    .slice(1) // the greeting
    .filter((m) => !m.error && !m.incomplete && m.content.trim())
    .slice(-MAX_HISTORY_MESSAGES)
    .map(({ role, content }) => ({ role, content: content.slice(0, MAX_HISTORY_MESSAGE_LENGTH) }));
  // Start on a question: an answer whose question was cut off would follow the route's own
  // assistant turn and read as Vision talking twice.
  if (history[0]?.role === "assistant") history.shift();
  return history;
}
