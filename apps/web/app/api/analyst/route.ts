import { NextRequest } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { checkRateLimit } from "@vercel/firewall";

// Two Vercel Firewall rules (see README): a per-minute limit against bursts, and a 10-minute cap so one
// visitor can't keep spending all day (10 minutes is the longest window the Vercel plan allows). Both must exist; a missing one makes the Analyst refuse.
// Checked in order, and each check counts a hit, so a request the minute limit turns away never
// reaches the 10-minute one and doesn't use up that allowance.
const RATE_LIMITS = [
  { id: "analyst-chat", message: "Too many questions at once. Please wait a minute and try again.", retryAfter: "60" },
  { id: "analyst-10min", message: "You've asked a lot of questions in a short time. Please take a break and try again in a few minutes." },
] as const;
const UNAVAILABLE = "The Analyst is temporarily unavailable. Please try again later.";
const MAX_REQUEST_BYTES = 16 * 1024;
const MAX_QUESTION_LENGTH = 1_000;
const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_MESSAGE_LENGTH = 2_000;

type ConversationMessage = {
  role: "user" | "assistant";
  content: string;
};

type LocalizedName = { default: string };

type ShotLocationSummary = {
  locationCode: string;
  savePctg: number;
  savePctgPercentile: number;
  savePctgLeagueAvg: number;
  goalsAgainst: number;
  goalsAgainstLeagueAvg: number;
};

type ShotLocationDetail = {
  area: string;
  savePctg: number;
  savePctgPercentile: number;
  saves: number;
  savesPercentile: number;
};

type GoaliePayload = {
  player: {
    firstName: LocalizedName;
    lastName: LocalizedName;
    team: { commonName: LocalizedName };
    gamesPlayed: number;
    wins: number;
    losses: number;
    overtimeLosses: number;
    goalsAgainstAvg: number;
    savePctg: number;
  };
  shotLocationSummary?: ShotLocationSummary[];
  shotLocationDetails?: ShotLocationDetail[];
};

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

/** The first limit that turns this request away, or null when every limit lets it through. */
async function rateLimitResponse(req: NextRequest): Promise<Response | null> {
  for (const limit of RATE_LIMITS) {
    let result: Awaited<ReturnType<typeof checkRateLimit>>;
    try {
      result = await checkRateLimit(limit.id, { request: req });
    } catch (error) {
      // Fail closed: the expensive upstream request must not run if its protection is unavailable.
      console.error(`Analyst rate-limit check ${limit.id} failed`, error);
      return new Response(UNAVAILABLE, { status: 503 });
    }
    if (result.error === "not-found") {
      console.error(`Analyst rate-limit rule ${limit.id} is not configured`);
      return new Response(UNAVAILABLE, { status: 503 });
    }
    if (result.rateLimited) {
      const headers: Record<string, string> = { "Cache-Control": "no-store" };
      if ("retryAfter" in limit) headers["Retry-After"] = limit.retryAfter;
      return new Response(limit.message, { status: 429, headers });
    }
  }
  return null;
}

/**
 * The body as text, or null once it passes MAX_REQUEST_BYTES. Counted while reading, because
 * Content-Length is the client's word and can be missing (chunked) or wrong.
 */
async function readBody(req: NextRequest): Promise<string | null> {
  const declared = Number(req.headers.get("content-length"));
  if (declared > MAX_REQUEST_BYTES) return null;
  if (!req.body) return "";

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_REQUEST_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** Just the text of Claude's answer, as it streams. */
async function* answerText(stream: AsyncIterable<Anthropic.MessageStreamEvent>) {
  for await (const chunk of stream) {
    if (chunk.type === "content_block_delta" && chunk.delta.type === "text_delta") yield chunk.delta.text;
  }
}

export async function POST(req: NextRequest) {
  const limited = await rateLimitResponse(req);
  if (limited) return limited;

  const text = await readBody(req);
  if (text === null) {
    return new Response("Request is too large.", { status: 413 });
  }

  try {
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return new Response("Invalid request.", { status: 400 });
    }
    if (!body || typeof body !== "object") {
      return new Response("Invalid request.", { status: 400 });
    }

    const { question, history } = body as { question?: unknown; history?: unknown };
    if (
      typeof question !== "string" ||
      question.trim().length === 0 ||
      question.length > MAX_QUESTION_LENGTH ||
      !Array.isArray(history) ||
      history.length > MAX_HISTORY_MESSAGES ||
      !history.every(
        (message): message is ConversationMessage =>
          Boolean(message) &&
          typeof message === "object" &&
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string" &&
          message.content.length <= MAX_HISTORY_MESSAGE_LENGTH,
      )
    ) {
      return new Response("Invalid request.", { status: 400 });
    }

    const goaliesRes = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/goalies`, {
      next: { revalidate: 86400 }, // the nightly refresh changes it once a day
    });
    if (!goaliesRes.ok) {
      return new Response("Goalie data is temporarily unavailable.", { status: 503 });
    }
    const goalies = (await goaliesRes.json()) as GoaliePayload[];

    const goalieContext = goalies.map((g) => ({
      name: `${g.player.firstName.default} ${g.player.lastName.default}`,
      team: g.player.team.commonName.default,
      gamesPlayed: g.player.gamesPlayed,
      wins: g.player.wins,
      losses: g.player.losses,
      overtimeLosses: g.player.overtimeLosses,
      goalsAgainstAvg: g.player.goalsAgainstAvg,
      savePctg: g.player.savePctg,
      shotLocationSummary: g.shotLocationSummary?.map((s) => ({
        locationCode: s.locationCode,
        savePctg: s.savePctg,
        savePctgPercentile: s.savePctgPercentile,
        savePctgLeagueAvg: s.savePctgLeagueAvg,
        goalsAgainst: s.goalsAgainst,
        goalsAgainstLeagueAvg: s.goalsAgainstLeagueAvg,
      })),
      shotLocationDetails: g.shotLocationDetails?.map((d) => ({
        area: d.area,
        savePctg: d.savePctg,
        savePctgPercentile: d.savePctgPercentile,
        saves: d.saves,
        savesPercentile: d.savesPercentile,
      })),
    }));

    const conversationHistory = [
      {
        role: "user" as const,
        // Compact JSON: indentation is about a third of the tokens and tells the model nothing.
        content: `Here is the current NHL goalie data:\n\n${JSON.stringify(goalieContext)}`,
      },
      {
        role: "assistant" as const,
        content: "Got it! I have the full goalie dataset loaded. What would you like to know?",
      },
      ...history.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
      {
        role: "user" as const,
        content: question,
      },
    ];

    const stream = await client.messages.stream({
      model: "claude-haiku-4-5",
      max_tokens: 1024,
      system: `You are a passionate and conversational NHL goalie expert named Vision. 
  You love talking hockey and make stats feel exciting and accessible. 
  You speak directly and clearly showcase stats. 
  Use the goalie data provided to back up your points but keep it simple and clear. 
  Keep responses concise and short. Do not use any markdown formatting, bullet points, or asterisks in your responses. Plain text only. Round save percentage's to decimal with 3 decimals, 86.49% becomes 0.865`,
      messages: conversationHistory,
    });

    // Wait for the first piece of text before answering, so a failure at the start (overloaded,
    // out of credits) still gets a proper error response instead of a broken 200.
    const texts = answerText(stream)[Symbol.asyncIterator]();
    const first = await texts.next();

    const encoder = new TextEncoder();
    const readable = new ReadableStream({
      async start(controller) {
        try {
          if (!first.done) controller.enqueue(encoder.encode(first.value));
          for (let next = await texts.next(); !next.done; next = await texts.next()) {
            controller.enqueue(encoder.encode(next.value));
          }
          controller.close();
        } catch (error) {
          // The 200 is already sent, so the only signal left is to break the stream: the page
          // reads that as a failed answer instead of a short one.
          console.error("Analyst answer failed partway", error);
          controller.error(error);
        }
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Transfer-Encoding": "chunked",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Analyst request failed", error);
    return new Response("Something went wrong", { status: 500 });
  }
}
