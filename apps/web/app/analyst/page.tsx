"use client";

import { useState } from "react";
import { historyFor, NOTICE_HEADER, type Message } from "@/lib/analyst";

const AnalystPage = () => {

  const suggestedQuestions = [
  "Who has the best save percentage this season?",
  "Which goalie is weakest around the crease?",
  "Who has the most wins this season?",
  "Which goalie is above league average in the high slot?",
];

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hey! I'm the CreaseVision AI Analyst. Ask me anything about NHL goalie performance this season.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  

  const sendMessage = async () => {
    const question = input.trim();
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
    <div className="h-[calc(100vh-64px)] bg-paper text-ink flex flex-col">
      {/* Header */}
      <div className="border-b border-line px-6 py-6 max-w-4xl mx-auto w-full">
        <h1 className="text-2xl font-semibold tracking-tight">AI Analyst</h1>
        <p className="text-sm text-muted mt-1">
          Ask anything about NHL goalie performance this season
        </p>
      </div>

      {/* Messages */}
     <div className="flex-1 overflow-y-auto px-6 py-6 max-w-4xl mx-auto w-full space-y-4 min-h-0">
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
        {loading && (
          <div className="flex justify-start">
            <div className="bg-card border border-line rounded-2xl px-4 py-3 text-sm text-muted">
              Analyzing...
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-line px-6 py-4 max-w-4xl mx-auto w-full">
       {/* Suggested Questions */}
        {messages.length === 1 && (
          <div className="mb-3">
            <p className="text-xs text-muted mb-2">Try asking...</p>
            <div className="flex flex-wrap gap-2">
              {suggestedQuestions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setInput(q);
                    sendMessage();
                  }}
                  className="text-sm bg-card hover:border-cocoa border border-line text-ink-soft hover:text-ink px-4 py-2 rounded-xl transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Who has the best save percentage this season?"
            className="flex-1 bg-card border border-line-strong rounded-xl px-4 py-3 text-sm text-ink placeholder-faint focus:outline-none focus:border-cocoa transition-colors"
          />
          <button
            onClick={sendMessage}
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