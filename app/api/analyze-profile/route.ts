import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const MODEL_FALLBACKS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  if (
    /^10\./.test(lower) ||
    /^192\.168\./.test(lower) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower) ||
    /^169\.254\./.test(lower)
  ) {
    return true;
  }
  return false;
}

function detectPlatform(urlStr: string): string {
  const lower = urlStr.toLowerCase();
  if (lower.includes("fiverr.com")) return "Fiverr";
  if (lower.includes("upwork.com")) return "Upwork";
  if (lower.includes("github.com")) return "GitHub";
  if (lower.includes("linkedin.com")) return "LinkedIn";
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    return "YouTube";
  }
  if (lower.includes("behance.net")) return "Behance";
  if (lower.includes("dribbble.com")) return "Dribbble";
  return "Portfolio / Website";
}

function extractReadableText(html: string): {
  title: string;
  description: string;
  bodyText: string;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch =
    html.match(
      /<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i,
    ) ||
    html.match(
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([\s\S]*?)["']/i,
    );

  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    title: titleMatch?.[1]?.replace(/\s+/g, " ").trim() ?? "",
    description: descMatch?.[1]?.replace(/\s+/g, " ").trim() ?? "",
    bodyText: stripped.slice(0, 6000),
  };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<
          string,
          unknown
        >;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured" },
        { status: 500 },
      );
    }

    const body = (await request.json()) as {
      url?: string;
      pastedText?: string;
    };

    const rawUrl = typeof body.url === "string" ? body.url.trim() : "";
    const pastedText =
      typeof body.pastedText === "string" ? body.pastedText.trim() : "";

    if (!rawUrl && !pastedText) {
      return NextResponse.json(
        { error: "Please provide a profile URL or bio text." },
        { status: 400 },
      );
    }

    let normalizedUrl = rawUrl;
    if (normalizedUrl && !/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = `https://${normalizedUrl}`;
    }

    let parsedUrl: URL | null = null;
    if (normalizedUrl) {
      try {
        parsedUrl = new URL(normalizedUrl);
        if (
          (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") ||
          isBlockedHostname(parsedUrl.hostname)
        ) {
          return NextResponse.json(
            { error: "Please enter a valid public http(s) URL." },
            { status: 400 },
          );
        }
      } catch {
        return NextResponse.json(
          { error: "Invalid URL format." },
          { status: 400 },
        );
      }
    }

    const platform = parsedUrl
      ? detectPlatform(parsedUrl.toString())
      : "Profile";

    let liveExtract: {
      title: string;
      description: string;
      bodyText: string;
    } | null = null;
    let sourceMode: "live" | "search" | "pasted" = pastedText
      ? "pasted"
      : "search";

    if (parsedUrl) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(parsedUrl.toString(), {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml",
          },
        });
        if (res.ok) {
          const html = await res.text();
          const extracted = extractReadableText(html);
          const looksLikeBotWall =
            /just a moment|cloudflare|enable javascript|captcha/i.test(
              `${extracted.title} ${extracted.bodyText.slice(0, 400)}`,
            );
          if (!looksLikeBotWall && extracted.bodyText.length > 120) {
            liveExtract = extracted;
            sourceMode = "live";
          }
        }
      } catch {
        // Fallback to search / pasted text
      } finally {
        clearTimeout(timeout);
      }
    }

    const ai = new GoogleGenAI({ apiKey });

    const contextBlocks: string[] = [];
    if (parsedUrl) {
      contextBlocks.push(`Target URL: ${parsedUrl.toString()}`);
      contextBlocks.push(`Detected Platform: ${platform}`);
    }
    if (liveExtract) {
      contextBlocks.push(
        `Live Page Title: ${liveExtract.title || "N/A"}\nMeta Description: ${liveExtract.description || "N/A"}\nExtracted Page Content:\n${liveExtract.bodyText}`,
      );
    }
    if (pastedText) {
      contextBlocks.push(`User-Provided Profile/Bio Text:\n${pastedText}`);
    }

    const prompt = `You are a senior freelance & personal brand conversion auditor.
Analyze and rate this ${platform} profile based on the information below.
${!liveExtract && parsedUrl ? "Note: Direct HTML fetch was restricted by the platform, so use Google Search to look up any publicly indexed details about this exact URL/username AND combine with any user-provided bio text. Be honest about what was observable." : ""}

${contextBlocks.join("\n\n")}

Return ONLY valid JSON (no markdown fences) matching this exact schema:
{
  "overallScore": <integer 0-100>,
  "grade": "<A+|A|A-|B+|B|B-|C+|C|D>",
  "platform": "${platform}",
  "summary": "<2 sentence honest assessment of the profile>",
  "categories": [
    { "name": "Headline & Positioning", "score": <0-25>, "maxScore": 25, "feedback": "<1 concise sentence>" },
    { "name": "Clarity & Trust Signals", "score": <0-25>, "maxScore": 25, "feedback": "<1 concise sentence>" },
    { "name": "SEO & Discoverability", "score": <0-25>, "maxScore": 25, "feedback": "<1 concise sentence>" },
    { "name": "Conversion & CTA", "score": <0-25>, "maxScore": 25, "feedback": "<1 concise sentence>" }
  ],
  "strengths": ["<strength 1>", "<strength 2>", "<strength 3>"],
  "improvements": ["<actionable fix 1>", "<actionable fix 2>", "<actionable fix 3>", "<actionable fix 4>"],
  "rewrittenBio": "<A high-converting rewritten headline + 3-4 line bio tailored to their niche>"
}`;

    let rawResponse = "";
    let lastError: unknown = null;

    for (const modelName of MODEL_FALLBACKS) {
      // 1. Try with Google Search grounding when live HTML wasn't available
      if (!liveExtract && parsedUrl) {
        try {
          const result = await ai.models.generateContent({
            model: modelName,
            contents: prompt,
            config: { tools: [{ googleSearch: {} }] },
          });
          const candidate = result.text ?? "";
          if (extractJsonObject(candidate)) {
            rawResponse = candidate;
            break;
          }
        } catch (err) {
          lastError = err;
        }
      }

      // 2. Fallback to standard JSON generation without googleSearch tool
      try {
        const result = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: { responseMimeType: "application/json" },
        });
        const candidate = result.text ?? "";
        if (extractJsonObject(candidate)) {
          rawResponse = candidate;
          if (!liveExtract && !pastedText) {
            sourceMode = "search";
          }
          break;
        }
      } catch (err) {
        lastError = err;
      }
    }

    const parsed = extractJsonObject(rawResponse);
    if (!parsed) {
      console.error("analyze-profile failed:", lastError || rawResponse);
      return NextResponse.json(
        { error: "Unable to analyze this profile right now. Please try again or paste your bio text." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      audit: {
        ...parsed,
        sourceMode,
        url: parsedUrl?.toString() ?? "",
      },
    });
  } catch (error) {
    console.error("POST /api/analyze-profile error:", error);
    return NextResponse.json(
      { error: "Failed to analyze profile" },
      { status: 500 },
    );
  }
}
