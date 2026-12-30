"use client";

import { useState } from "react";
import { historyFor, NOTICE_HEADER, type Message } from "@/lib/analyst";

const SUGGESTED_QUESTIONS = [
  "Who has the best save percentage this season?",
  "Which goalie is weakest around the crease?",
  "Who has the most wins this season?",
  "Which goalie is above league average in the high slot?",
]

const AnalystPage = () => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "I'm Vision, CreaseVision's analyst. Ask about any goalie's season: save percentage, GSAx, wins or where shots get past them.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Takes the question rather than reading `input`, so a suggestion can be sent the moment it's clicked.
  const sendMessage = async (text: string = input) => {
    const question = text.trim();
    if (!question || loading) return;

    const history = historyFor(messages);
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setLoading(true);

    // Shows `text` as a site notice: in place of the answer if none arrived, after it (marked
    // incomplete, so it isn't sent back as history) if one was cut off.
    const fail = (text: string) =>
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        const answering = last.role === "assistant" && !last.error;
        const rest = !answering ? prev : last.content ? [...prev.slice(0, -1), { ...last, incomplete: true }] : prev.slice(0, -1);
        return [...rest, { role: "assistant", content: text, error: true }];
      });
    const append = (chunk: string) =>
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        updated[updated.length - 1] = { ...last, content: last.content + chunk };
        return updated;
      });

    try {
      const res = await fetch("/api/analyst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history }),
      });
      if (!res.ok || !res.body) {
        // Only the route's own messages are shown as written; a platform error page could be anything.
        const ours = res.headers.has(NOTICE_HEADER) ? await res.text() : "";
        fail(ours || "Something went wrong. Please try again.");
        return;
      }

      // add empty assistant message to fill in as stream comes in
      setMessages((prev) => [...prev, { role: "assistant", content: "" }]);
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        append(decoder.decode(value, { stream: true }));
      }
      const rest = decoder.decode(); // a character split across the last two reads
      if (rest) append(rest);
    } catch {
      fail("Vision lost the connection partway through. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    // dvh, not vh: on a phone vh counts the space behind the browser's address bar and hides the input.
    <div className="flex h-[calc(100dvh-64px)] flex-col bg-paper text-ink">
      {/* Header */}
      <div className="mx-auto w-full max-w-4xl border-b border-line px-6 py-6">
        <h1 className="text-2xl font-medium tracking-tight">AI Analyst</h1>
        <p className="mt-1 text-sm text-muted">
          Answers from this season&apos;s goalie stats and expected goals
        </p>
      </div>

      {/* Messages */}
      <div className="mx-auto min-h-0 w-full max-w-4xl flex-1 space-y-4 overflow-y-auto px-6 py-6">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              role={msg.error ? "alert" : undefined}
              className={`max-w-[75%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === "user"
                  ? "bg-cocoa text-white"
                  : msg.error
                    ? "border border-dashed border-line-strong bg-paper text-muted"
                    : "bg-card border border-line text-ink"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {/* Until the first question, the suggestions sit right under the greeting instead of across an empty page. */}
        {messages.length === 1 && (
          <div>
            <p className="mb-2 text-sm text-muted">Try one of these</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="rounded-lg border border-line px-3 py-2 text-left text-sm text-ink-soft transition-colors hover:border-cocoa hover:text-ink"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        {loading && messages[messages.length - 1]?.role === "user" && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-line bg-card px-4 py-3 text-sm text-muted">
              Looking at the numbers
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="mx-auto w-full max-w-4xl border-t border-line px-6 py-4">
        <div className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Ask about a goalie"
            aria-label="Your question"
            className="min-w-0 flex-1 rounded-xl border border-line-strong bg-card px-4 py-3 text-sm text-ink placeholder-faint transition-colors focus:border-cocoa focus:outline-none"
          />
          <button
            type="button"
            onClick={() => sendMessage()}
            disabled={loading || !input.trim()}
            className="bg-cocoa hover:bg-cocoa-dark disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium px-5 py-3 rounded-xl transition-colors"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
};
export default AnalystPage;