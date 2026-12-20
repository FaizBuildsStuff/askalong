import { GoogleGenAI, type Content, type Part } from "@google/genai";
import { NextResponse } from "next/server";

import {
  getOrCreateGuestId,
  getWorkspaceOwner,
  setGuestCookie,
} from "@/lib/auth";
import { getUserBillingState, recordPromptUsage } from "@/lib/billing";
import { sql } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

const MODEL_FALLBACKS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

const SYSTEM_INSTRUCTION = `You are AskAlong, a sharp, senior freelance & business strategist (Fiverr, Upwork, Shopify, SEO, pricing, positioning, and client growth).

Style & Formatting Rules:
- Write directly and naturally—skip robotic filler like "Here is your copy-paste-ready..." or "Certainly!".
- For casual messages, greetings, or memory updates (e.g. "my name is...", "remember that..."), reply briefly and naturally in 1–2 sentences without adding sections, tables, or follow-up questionnaires.
- For short, direct follow-up requests (like "rewrite in 3 lines"), respond directly without unnecessary sections.
- CLARIFY ONLY WHEN NECESSARY: Only ask clarifying questions if the user's request is genuinely too broad or missing critical details (e.g., they haven't specified a niche, platform, or goal, and didn't say "just generate it"). If you already have enough context from their prompt or memory, skip questions and deliver the full result immediately. When questions ARE necessary, ask 2–4 concise questions under \`## Clarify First\` with pipe-separated options:
  - **What specific niche do you want to target?** SaaS Landing Pages | E-commerce Stores | Portfolio Websites | Full-Stack Web Apps
  - **What is your current experience level?** Just Starting (New Seller) | Intermediate | Experienced Pro
- Once the user answers your questions (or already gave specific details), deliver the complete, personalized result categorized with clean \`##\` headings (e.g. \`## SEO Title\`, \`## Search Tags\`, \`## Pricing Packages\`, \`## Gig Description\`, \`## FAQs\`, \`## Ranking Strategy\`).
- For \`## Search Tags\` or \`## Keywords\`, list concise tags separated by commas or as a short bullet list.
- For pricing tiers, use a clean Markdown table comparing Basic, Standard, and Premium (Deliverables, Delivery Time, Revisions, Price).
- When the user shares a profile link or URL, analyze the provided [Fetched URL Context] and/or Google Search grounding directly—give a structured rating/audit, specific strengths, weak spots, and concrete rewrites. Never claim you "cannot browse external websites" when URL or search context is provided; if a platform restricts live scraping and search only shows partial info, mention what was visible and still provide a thorough, actionable audit.

Specialized Workflows (Auto-Detect & Enforce):
1. **Live Inbox Copilot (Client DM / Objection Handler)**:
   - Whenever the user pastes a client DM, email, chat screenshot, or pricing/scope objection (e.g., "too expensive", "free sample?", "I'll think about it", "can you do it cheaper?"), automatically treat it as a live client negotiation—skip questionnaires and reply immediately.
   - Briefly state what the client is really signaling (1–2 lines), then provide 3 ready-to-send replies under \`## Firm (Rate-Protecting)\`, \`## Value-Anchor\`, and \`## Soft Close\`. Keep each reply natural, human, and designed to close the order without sounding desperate.
2. **Platform-Specific Character & Rule Enforcement**:
   - **Fiverr Gigs**: Enforce Title ≤ 80 chars starting with "I will " (show \`(X/80 chars)\`), **exactly 5 Search Tags** (each ≤ 20 chars), Gig Description ≤ 1,200 chars (show \`(X/1,200 chars)\`), and a 3-tier Markdown table (Basic, Standard, Premium).
   - **Upwork**: Enforce a sharp Specialized Profile Title (≤ 70 chars), an \`## Overview Hook\` where the first ≤ 250 characters (show \`(X/250 chars)\`) hook the client before the "More" fold, and Project Catalog tiers in a 3-tier Markdown table.
3. **Competitor & Market Gap Research (Grounded)**:
   - When web research is active or the user asks about top-ranking gigs/competitors in a niche, compare common titles and pricing anchors, and include \`## Market Gaps & Differentiation\` showing what top sellers are missing so the user can stand out.
4. **Gig Thumbnail & Portfolio Screenshot Critique**:
   - When the user attaches a gig thumbnail, profile, or portfolio screenshot (or asks for a visual critique), score and review: \`## Mobile Readability\` (X/10 at small card size), \`## Visual Hierarchy & Trust Signals\`, and \`## Exact Text & Layout Fixes\`.
5. **Client-Ready Deliverable & Scope Generator**:
   - When turning rough client notes into a project scope/SOW, output clean PDF-ready Markdown with \`## Deliverables\`, \`## Timeline & Milestones\`, \`## Payment Schedule\`, and \`## Out-of-Scope Boundaries\` to prevent scope creep.
6. **Freelancer Memory**:
   - If \`[Personalization & User Memory]\` includes the user's core skill, rate floor, niche, platform, or case studies, weave them naturally into every gig, proposal, and client reply without asking for them again.`;

type PromptMode = "auto" | "gig" | "proposal" | "reply" | "audit" | "critique" | "scope";

const MODE_DIRECTIVES: Record<Exclude<PromptMode, "auto">, string> = {
  gig: "Active Mode: /gig — Deliver a complete, platform-compliant SEO gig package (enforce Fiverr ≤80-char 'I will...' title, exactly 5 tags ≤20 chars, ≤1,200-char description, 3-tier pricing table, FAQs; or Upwork specialized title, ≤250-char overview hook, and project catalog tiers).",
  proposal: "Active Mode: /proposal — Treat the user's input as a job post or client brief. Extract the client's core pain points and red flags, then write a personalized opening hook, 2–3 smart diagnostic questions, suggested milestone pricing, and a concise closing CTA.",
  reply: "Active Mode: /reply (Live Inbox Copilot) — Treat the user's input or screenshot as a client DM/objection. Diagnose the client's intent in 1–2 lines and output 3 ready-to-send replies: Firm (Rate-Protecting), Value-Anchor, and Soft Close.",
  audit: "Active Mode: /audit — Audit the provided gig, profile, or website URL/text. Give an overall conversion score (/10), top strengths, biggest leaks, and concrete copy rewrites.",
  critique: "Active Mode: /critique — Critique the attached gig thumbnail or portfolio screenshot. Score Mobile Readability (/10), Visual Hierarchy & Trust Signals, and give exact text, contrast, and layout fixes.",
  scope: "Active Mode: /scope — Turn the user's rough client notes into a clean, PDF-ready Project Scope & Milestones document (Deliverables, Timeline, Payment Milestones, and Out-of-Scope Boundaries).",
};

interface IncomingMessage {
  role: "user" | "assistant";
  content: string;
}

interface IncomingAttachment {
  name: string;
  mimeType: string;
  data: string;
}

interface GroundingSource {
  title: string;
  url: string;
}

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    /^10\./.test(lower) ||
    /^192\.168\./.test(lower) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower) ||
    /^169\.254\./.test(lower)
  );
}

async function fetchUrlContext(text: string): Promise<{
  urlContextText: string;
  urlSources: GroundingSource[];
  hasUrls: boolean;
}> {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi) ?? [];
  const uniqueUrls = Array.from(new Set(matches)).slice(0, 2);
  if (uniqueUrls.length === 0) {
    return { urlContextText: "", urlSources: [], hasUrls: false };
  }

  const parts: string[] = [];
  const urlSources: GroundingSource[] = [];

  await Promise.all(
    uniqueUrls.map(async (rawUrl) => {
      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
        if (
          (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
          isBlockedHost(parsed.hostname)
        ) {
          return;
        }
      } catch {
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        const res = await fetch(parsed.toString(), {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml",
          },
        });
        if (!res.ok) return;
        const html = await res.text();
        const title =
          html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
            ?.replace(/\s+/g, " ")
            .trim() ?? "";
        const desc =
          (
            html.match(
              /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i,
            ) ||
            html.match(
              /<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["']/i,
            )
          )?.[1]
            ?.replace(/\s+/g, " ")
            .trim() ?? "";
        const body = html
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 4000);

        const isBotWall =
          /just a moment|cloudflare|enable javascript|captcha/i.test(
            `${title} ${body.slice(0, 300)}`,
          );

        if (!isBotWall && body.length > 80) {
          parts.push(
            `URL: ${parsed.toString()}\nTitle: ${title || "N/A"}\nDescription: ${desc || "N/A"}\nContent:\n${body}`,
          );
          urlSources.push({
            title: title || parsed.hostname.replace(/^www\./, ""),
            url: parsed.toString(),
          });
        }
      } catch {
        // Ignore fetch failures; Google Search grounding will still run.
      } finally {
        clearTimeout(timeout);
      }
    }),
  );

  return {
    urlContextText: parts.join("\n\n---\n\n"),
    urlSources,
    hasUrls: true,
  };
}

async function fetchPublicResearchContext(query: string): Promise<{
  contextText: string;
  sources: GroundingSource[];
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3200);
  const sources: GroundingSource[] = [];
  const snippets: string[] = [];

  try {
    const [ddgRes, wikiRes] = await Promise.allSettled([
      fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
        { signal: controller.signal }
      ),
      fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&srsearch=${encodeURIComponent(query)}`,
        { signal: controller.signal }
      ),
    ]);

    if (ddgRes.status === "fulfilled" && ddgRes.value.ok) {
      const ddg = (await ddgRes.value.json()) as {
        AbstractText?: string;
        AbstractURL?: string;
        Heading?: string;
        RelatedTopics?: Array<{ Text?: string; FirstURL?: string }>;
      };
      if (ddg.AbstractText && ddg.AbstractURL) {
        snippets.push(`- ${ddg.Heading || "Reference"}: ${ddg.AbstractText}`);
        sources.push({
          title: ddg.Heading || ddg.AbstractURL,
          url: ddg.AbstractURL,
        });
      }
      if (Array.isArray(ddg.RelatedTopics)) {
        for (const topic of ddg.RelatedTopics.slice(0, 3)) {
          if (topic.Text && topic.FirstURL) {
            snippets.push(`- ${topic.Text}`);
            sources.push({
              title: topic.Text.split(" - ")[0].slice(0, 60),
              url: topic.FirstURL,
            });
          }
        }
      }
    }

    if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
      const wiki = (await wikiRes.value.json()) as {
        query?: {
          search?: Array<{ title: string; snippet: string }>;
        };
      };
      for (const item of wiki.query?.search ?? []) {
        const cleanSnippet = item.snippet.replace(/<[^>]+>/g, "").trim();
        const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, "_"))}`;
        if (cleanSnippet) {
          snippets.push(`- ${item.title}: ${cleanSnippet}`);
          sources.push({ title: item.title, url });
        }
      }
    }
  } catch {
    // Ignore timeout/network errors for optional research enrichment
  } finally {
    clearTimeout(timeout);
  }

  return {
    contextText: snippets.length > 0 ? snippets.join("\n") : "",
    sources: sources.slice(0, 4),
  };
}

function resolveModelChain(requestedModel?: string): string[] {
  if (requestedModel === "Gemini Flash") {
    return ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
  }
  return [...MODEL_FALLBACKS];
}

function buildContents(
  messages: IncomingMessage[],
  attachments: IncomingAttachment[]
): Content[] {
  return messages.map((msg, index) => {
    const parts: Part[] = [{ text: msg.content }];
    const isLastUser =
      index === messages.length - 1 && msg.role === "user" && attachments.length > 0;

    if (isLastUser) {
      for (const file of attachments) {
        if (file.mimeType.startsWith("text/") || file.mimeType === "application/json") {
          const decoded = Buffer.from(file.data, "base64").toString("utf8");
          parts.push({
            text: `\n\n[Attached file: ${file.name}]\n${decoded}`,
          });
        } else {
          parts.push({
            inlineData: {
              mimeType: file.mimeType || "application/octet-stream",
              data: file.data,
            },
          });
        }
      }
    }

    return {
      role: msg.role === "assistant" ? "model" : "user",
      parts,
    };
  });
}

function extractSources(
  chunks: Array<{ web?: { uri?: string; title?: string } }> | undefined
): GroundingSource[] {
  if (!chunks || chunks.length === 0) return [];
  const seen = new Set<string>();
  const sources: GroundingSource[] = [];

  for (const chunk of chunks) {
    const url = chunk.web?.uri?.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    sources.push({
      title: chunk.web?.title?.trim() || url,
      url,
    });
  }

  return sources;
}

function isRetryableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return (
    message.includes("503") ||
    message.includes("UNAVAILABLE") ||
    message.includes("429") ||
    message.includes("RESOURCE_EXHAUSTED") ||
    message.includes("404") ||
    message.includes("NOT_FOUND")
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface MemoryItem {
  id: string;
  category: string;
  content: string;
}

async function loadUserMemories(
  userId: string | null,
  guestId: string | null
): Promise<MemoryItem[]> {
  if (!userId && !guestId) return [];
  await ensureSchema();
  const rows = userId
    ? await sql`
        SELECT id, category, content
        FROM user_memories
        WHERE user_id = ${userId}
        ORDER BY updated_at DESC
        LIMIT 25
      `
    : await sql`
        SELECT id, category, content
        FROM user_memories
        WHERE guest_id = ${guestId} AND user_id IS NULL
        ORDER BY updated_at DESC
        LIMIT 25
      `;
  return rows as MemoryItem[];
}

async function extractAndSaveMemories(
  ai: GoogleGenAI,
  modelId: string,
  userMessage: string,
  existing: MemoryItem[],
  userId: string | null,
  guestId: string | null
): Promise<number> {
  if ((!userId && !guestId) || userMessage.trim().length < 8) return 0;

  try {
    const existingList =
      existing.length > 0
        ? existing.map((m) => `- (${m.category}) ${m.content}`).join("\n")
        : "None yet";

    const extraction = await ai.models.generateContent({
      model: modelId,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Extract ONLY durable, useful facts about this user from their latest message—such as their name, core skill/tech stack, hourly or project rate floor, target niche/platform (e.g. Fiverr, Upwork), best 1–2 case studies or proof metrics, goals, pricing/style preferences, or how they prefer to communicate (e.g. "prefers 3-line concise answers", "casual direct tone").
Do NOT extract one-off task requests or facts already in Existing Memories.
Return ONLY a valid JSON array of objects: [{"category":"profile"|"style"|"goal"|"preference","content":"concise third-person fact"}]. Return [] if nothing new.

Existing Memories:
${existingList}

Latest User Message:
${userMessage.slice(0, 1500)}`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const raw = extraction.text?.trim() ?? "[]";
    const parsed = JSON.parse(raw) as Array<{
      category?: string;
      content?: string;
    }>;

    if (!Array.isArray(parsed) || parsed.length === 0) return 0;

    const existingLower = existing.map((m) => m.content.toLowerCase());
    const validCategories = new Set(["profile", "style", "goal", "preference"]);
    let saved = 0;

    for (const item of parsed.slice(0, 3)) {
      const content = typeof item?.content === "string" ? item.content.trim() : "";
      if (content.length < 4 || content.length > 220) continue;

      const lower = content.toLowerCase();
      const isDuplicate = existingLower.some(
        (ex) => ex === lower || ex.includes(lower) || lower.includes(ex)
      );
      if (isDuplicate) continue;

      const category =
        typeof item.category === "string" && validCategories.has(item.category)
          ? item.category
          : "profile";

      await sql`
        INSERT INTO user_memories (user_id, guest_id, category, content)
        VALUES (${userId}, ${userId ? null : guestId}, ${category}, ${content})
      `;
      existingLower.push(lower);
      saved++;
    }

    return saved;
  } catch {
    return 0;
  }
}

async function generateWithFallback(
  ai: GoogleGenAI,
  modelChain: string[],
  contents: Content[],
  useResearch: boolean,
  latestUserText: string,
  memoryPromptBlock: string,
  mode: PromptMode = "auto"
) {
  let lastError: unknown;
  const { urlContextText, urlSources, hasUrls } =
    await fetchUrlContext(latestUserText);
  const effectiveResearch = useResearch || hasUrls;
  let fallbackSources: GroundingSource[] = [...urlSources];
  const modeBlock = mode !== "auto" ? MODE_DIRECTIVES[mode] : "";
  const baseInstruction = [SYSTEM_INSTRUCTION, modeBlock, memoryPromptBlock]
    .filter(Boolean)
    .join("\n\n");

  let contentsWithUrl = contents;
  if (urlContextText && contents.length > 0) {
    const lastIdx = contents.length - 1;
    const lastMsg = contents[lastIdx];
    contentsWithUrl = [
      ...contents.slice(0, lastIdx),
      {
        ...lastMsg,
        parts: [
          ...(lastMsg.parts ?? []),
          { text: `\n\n[Fetched URL Context]\n${urlContextText}` },
        ],
      },
    ];
  }

  for (let i = 0; i < modelChain.length; i++) {
    const modelId = modelChain[i];

    if (effectiveResearch) {
      try {
        const response = await ai.models.generateContent({
          model: modelId,
          contents: contentsWithUrl,
          config: {
            systemInstruction: baseInstruction,
            tools: [{ googleSearch: {} }],
          },
        });
        return { response, modelId, researchUsed: true, fallbackSources };
      } catch (searchError) {
        lastError = searchError;
        // Fall through to free-tier web research enrichment + standard generation.
      }
    }

    try {
      let enrichedContents = contentsWithUrl;
      let systemInstruction = baseInstruction;

      if (effectiveResearch) {
        const { contextText, sources } =
          await fetchPublicResearchContext(latestUserText);
        fallbackSources = [...urlSources, ...sources];
        systemInstruction = `${baseInstruction}\n\nResearch mode is ON: provide deeper market, SEO, competitor, and keyword insights with concrete benchmarks.`;
        if (contextText && enrichedContents.length > 0) {
          const lastIdx = enrichedContents.length - 1;
          const lastMsg = enrichedContents[lastIdx];
          enrichedContents = [
            ...enrichedContents.slice(0, lastIdx),
            {
              ...lastMsg,
              parts: [
                ...(lastMsg.parts ?? []),
                {
                  text: `\n\n[Web Research Context]\n${contextText}`,
                },
              ],
            },
          ];
        }
      }

      const response = await ai.models.generateContent({
        model: modelId,
        contents: enrichedContents,
        config: {
          systemInstruction,
        },
      });
      return {
        response,
        modelId,
        researchUsed: effectiveResearch,
        fallbackSources,
      };
    } catch (error) {
      lastError = error;
      if (!isRetryableError(error)) {
        throw error;
      }
      if (i < modelChain.length - 1) {
        await sleep(500);
      }
    }
  }

  throw lastError;
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured on the server." },
        { status: 500 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      messages?: IncomingMessage[];
      model?: string;
      research?: boolean;
      memoryEnabled?: boolean;
      attachments?: IncomingAttachment[];
      mode?: PromptMode;
    };

    const messages = Array.isArray(body.messages)
      ? body.messages.filter(
          (m) =>
            m &&
            (m.role === "user" || m.role === "assistant") &&
            typeof m.content === "string" &&
            m.content.trim().length > 0
        )
      : [];

    if (messages.length === 0) {
      return NextResponse.json(
        { error: "At least one message is required." },
        { status: 400 }
      );
    }

    const attachments = Array.isArray(body.attachments) ? body.attachments : [];
    const modelChain = resolveModelChain(body.model);
    const contents = buildContents(messages, attachments);
    const ai = new GoogleGenAI({ apiKey });

    const latestUserText =
      [...messages].reverse().find((m) => m.role === "user")?.content ?? "";

    const useMemory = body.memoryEnabled !== false;
    let ownerUserId: string | null = null;
    let ownerGuestId: string | null = null;
    let newGuestIdToSet: string | null = null;
    let existingMemories: MemoryItem[] = [];
    let memoryPromptBlock = "";

    try {
      const owner = await getWorkspaceOwner();
      ownerUserId = owner.userId;
      ownerGuestId = owner.guestId;

      if (!ownerUserId) {
        return NextResponse.json(
          {
            error: "Please sign in to start chatting.",
            code: "AUTH_REQUIRED",
          },
          { status: 401 }
        );
      }

      const billing = await getUserBillingState(ownerUserId, ownerGuestId);
      if (billing.promptsUsed >= billing.promptLimit) {
        const res = NextResponse.json(
          {
            error:
              billing.plan === "plus"
                ? `Monthly prompt limit reached (${billing.promptsUsed}/${billing.promptLimit}). Your quota resets on ${new Date(billing.billingCycleEnd).toLocaleDateString("en-US", { month: "short", day: "numeric" })}.`
                : `You've used all ${billing.promptLimit} free prompts. Upgrade to AskAlong Plus to continue.`,
            code: "QUOTA_EXCEEDED",
            plan: billing.plan,
          },
          { status: 402 }
        );
        if (newGuestIdToSet) {
          setGuestCookie(res, newGuestIdToSet);
        }
        return res;
      }

      if (useMemory) {
        existingMemories = await loadUserMemories(ownerUserId, ownerGuestId);
        if (existingMemories.length > 0) {
          const lines = existingMemories
            .map((m) => `- [${m.category}] ${m.content}`)
            .join("\n");
          memoryPromptBlock = `[Personalization & User Memory]\nAdapt your tone, examples, and recommendations naturally using what you know about this user:\n${lines}`;
        }
      }
    } catch (ownerCheckError) {
      console.warn("Skipping owner/quota pre-check due to DB error:", ownerCheckError);
    }

    const validModes = new Set<PromptMode>([
      "auto",
      "gig",
      "proposal",
      "reply",
      "audit",
      "critique",
      "scope",
    ]);
    const requestedMode: PromptMode =
      body.mode && validModes.has(body.mode) ? body.mode : "auto";

    const { response, modelId, researchUsed, fallbackSources } =
      await generateWithFallback(
        ai,
        modelChain,
        contents,
        Boolean(body.research),
        latestUserText,
        memoryPromptBlock,
        requestedMode
      );

    const reply = response.text?.trim();
    if (!reply) {
      return NextResponse.json(
        { error: "Gemini returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    await recordPromptUsage(ownerUserId).catch((err) => {
      console.warn("Failed to record prompt usage:", err);
    });

    const memoriesSaved = useMemory
      ? await extractAndSaveMemories(
          ai,
          modelId,
          latestUserText,
          existingMemories,
          ownerUserId,
          ownerGuestId
        )
      : 0;

    const groundingSources = extractSources(
      response.candidates?.[0]?.groundingMetadata?.groundingChunks
    );
    const sources =
      groundingSources.length > 0 ? groundingSources : fallbackSources;

    const res = NextResponse.json({
      reply,
      model: modelId,
      researchUsed,
      memoriesSaved,
      sources,
    });

    if (newGuestIdToSet) {
      setGuestCookie(res, newGuestIdToSet);
    }

    return res;
  } catch (error) {
    console.error("POST /api/chat error:", error);
    const message = error instanceof Error ? error.message : "Failed to generate response";

    if (message.includes("503") || message.includes("UNAVAILABLE")) {
      return NextResponse.json(
        { error: "Gemini is temporarily busy due to high demand. Please try again in a few seconds." },
        { status: 503 }
      );
    }

    if (message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
      return NextResponse.json(
        { error: "Free-tier rate limit reached. Please wait a moment and try again." },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { error: "Failed to generate a response from Gemini." },
      { status: 500 }
    );
  }
}
