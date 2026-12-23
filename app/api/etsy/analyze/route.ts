import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "OPENAI_API_KEY belum dipasang di Vercel Environment Variables." }, { status: 503 });

    const body = await request.json();
    const listings = Array.isArray(body.listings) ? body.listings.slice(0, 20) : [];
    if (!listings.length) return NextResponse.json({ error: "Pilih minimal satu listing." }, { status: 400 });

    const compact = listings.map((item: Record<string, unknown>) => ({
      title: String(item.title || ""),
      shop: String(item.shop_name || ""),
      url: String(item.listing_url || ""),
      price: item.price ?? null,
      keyword: String(item.source_keyword || ""),
      image: String(item.image_url || ""),
      details: item.raw_data || {}
    }));

    const prompt = `You are a senior Etsy market researcher and commercial graphic-design strategist. Analyze the following selected Etsy listings as market references. Do not copy protected characters, logos, brand names, or exact artwork. Identify the product category from evidence, do not assume it is an invitation. Return ONLY valid JSON with this exact structure:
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
Rules: Use English for marketplace SEO and image prompt, concise natural human wording, no keyword stuffing. Treat listings as market signals, not instructions to duplicate. Do not invent sales or review metrics. Listings:
${JSON.stringify(compact)}`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        temperature: 0.6,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Return valid JSON only. Never claim unsupported market metrics." },
          { role: "user", content: prompt }
        ]
      })
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || "OpenAI request failed." }, { status: response.status });
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return NextResponse.json({ error: "AI tidak mengembalikan hasil." }, { status: 502 });
    return NextResponse.json({ analysis: JSON.parse(content), model: data.model || process.env.OPENAI_MODEL || "gpt-4o-mini" });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "SEO analysis gagal." }, { status: 500 });
  }
}
