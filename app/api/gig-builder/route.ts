import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const MODEL_FALLBACKS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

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
      prompt?: string;
      experienceLevel?: string;
    };

    const userPrompt =
      typeof body.prompt === "string" ? body.prompt.trim() : "";
    const experienceLevel =
      typeof body.experienceLevel === "string" && body.experienceLevel.trim()
        ? body.experienceLevel.trim()
        : "Intermediate";

    if (!userPrompt) {
      return NextResponse.json(
        { error: "Describe the service or gig you want to create." },
        { status: 400 },
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are an expert Fiverr SEO & gig conversion strategist.
Create a complete, Fiverr-ready Gig Blueprint for this service request:
Service: "${userPrompt}"
Seller Level: ${experienceLevel}

Follow Fiverr's exact field limits strictly:
- title: Must start with "I will " and be <= 80 characters.
- tags: Exactly 5 search tags, each <= 20 characters, lowercase.
- description: <= 1200 characters, punchy, structured with short paragraphs and bullet points.

Return ONLY valid JSON (no markdown fences) matching this schema:
{
  "title": "I will ...",
  "category": "<Main Fiverr Category>",
  "subcategory": "<Specific Subcategory>",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "packages": {
    "basic": {
      "name": "<Short tier name>",
      "description": "<1-2 line deliverable summary>",
      "deliveryDays": <integer>,
      "revisions": <integer>,
      "price": <integer USD>
    },
    "standard": {
      "name": "<Short tier name>",
      "description": "<1-2 line deliverable summary>",
      "deliveryDays": <integer>,
      "revisions": <integer>,
      "price": <integer USD>
    },
    "premium": {
      "name": "<Short tier name>",
      "description": "<1-2 line deliverable summary>",
      "deliveryDays": <integer>,
      "revisions": <integer>,
      "price": <integer USD>
    }
  },
  "description": "<Fiverr gig description <= 1200 chars>",
  "faqs": [
    { "question": "<FAQ 1>", "answer": "<Concise answer>" },
    { "question": "<FAQ 2>", "answer": "<Concise answer>" },
    { "question": "<FAQ 3>", "answer": "<Concise answer>" }
  ],
  "requirements": ["<What buyer needs to provide 1>", "<What buyer needs to provide 2>"]
}`;

    let rawResponse = "";
    let lastError: unknown = null;
    for (const modelName of MODEL_FALLBACKS) {
      try {
        const result = await ai.models.generateContent({
          model: modelName,
          contents: prompt,
          config: { responseMimeType: "application/json" },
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

    const parsed = extractJsonObject(rawResponse);
    if (!parsed) {
      console.error("gig-builder failed:", lastError || rawResponse);
      return NextResponse.json(
        { error: "Unable to generate gig blueprint right now." },
        { status: 500 },
      );
    }

    return NextResponse.json({ gig: parsed });
  } catch (error) {
    console.error("POST /api/gig-builder error:", error);
    return NextResponse.json(
      { error: "Failed to generate gig blueprint" },
      { status: 500 },
    );
  }
}
