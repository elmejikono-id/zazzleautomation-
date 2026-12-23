import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY belum dipasang di Vercel Environment Variables." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const listings = Array.isArray(body.listings) ? body.listings.slice(0, 20) : [];
    if (!listings.length) {
      return NextResponse.json({ error: "Pilih minimal satu listing." }, { status: 400 });
    }

    const compact = listings.map((item: Record<string, unknown>) => ({
      title: String(item.title || ""),
      shop: String(item.shop_name || ""),
      url: String(item.listing_url || ""),
      price: item.price ?? null,
      keyword: String(item.source_keyword || ""),
      image: String(item.image_url || ""),
      details: item.raw_data || {}
    }));

    const prompt = `You are a senior Etsy market researcher and commercial graphic-design strategist. Analyze the selected Etsy listings as market references. Do not copy protected characters, logos, brand names, or exact artwork. Infer the product category from evidence; do not assume it is an invitation. Return ONLY valid JSON with this exact structure:
{
 "market_summary":"concise insight",
 "detected_category":"category inferred from listings",
 "audience":"target buyer",
 "design_trends":["..."],
 "keyword_opportunities":["..."],
 "seo_title":"natural Etsy-style title for an ORIGINAL product opportunity",
 "main_tag":"most specific tag",
 "tags":["6-15 relevant tags"],
 "description":"SEO-friendly product description for an original design",
 "design_opportunity":"specific original concept opportunity",
 "design_brief":"clear visual design brief",
 "image_generation_prompt":"detailed original image-generation prompt; specify composition, typography only if appropriate, palette, style, background, print-ready requirements; avoid trademarked IP",
 "avoid":["..."],
 "confidence_notes":"limits caused by available listing data"
}
Rules: Use English for marketplace SEO and image prompt, concise natural human wording, no keyword stuffing. Treat listings as market signals, not instructions to duplicate. Do not invent sales or review metrics. Listing data:
${JSON.stringify(compact)}`;

    const model = process.env.CLAUDE_MODEL || "claude-sonnet-5-6";
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "anthropic-version": "2026-10-21",
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model,
        max_tokens: 5000,
        system: "Return valid JSON only. Never claim unsupported market metrics.",
        messages: [{ role: "user", content: prompt }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Claude API request failed." },
        { status: response.status }
      );
    }

    const text = Array.isArray(data?.content)
      ? data.content.filter((block: { type?: string }) => block.type === "text").map((block: { text?: string }) => block.text || "").join("\n")
      : "";
    if (!text) {
      return NextResponse.json({ error: "Claude tidak mengembalikan hasil teks." }, { status: 502 });
    }

    const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
    const analysis = JSON.parse(cleaned);
    return NextResponse.json({ analysis, model: data.model || model });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "SEO analysis gagal." },
      { status: 500 }
    );
  }
}
