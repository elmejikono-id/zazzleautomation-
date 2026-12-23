import { NextRequest, NextResponse } from "next/server";
import PptxGenJS from "pptxgenjs";

export const runtime = "nodejs";

type TextElement = {
  text?: string;
  font_family?: string;
  font_size_percent?: number;
  color?: string;
  x_percent?: number;
  y_percent?: number;
  align?: "left" | "center" | "right";
  max_width_percent?: number;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const imageUrl = String(body.imageUrl || "");
    const elements = body.blueprint?.elements as TextElement[] | undefined;

    if (!imageUrl || !Array.isArray(elements) || elements.length === 0) {
      return NextResponse.json({ error: "Artwork dan Text Blueprint wajib diisi." }, { status: 400 });
    }

    const parsedUrl = new URL(imageUrl);
    if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "ddsacwwsthpiprxyfmrh.supabase.co" || !parsedUrl.pathname.includes("/storage/v1/object/public/zazzle-artworks/")) {
      return NextResponse.json({ error: "URL artwork tidak valid." }, { status: 400 });
    }

    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) throw new Error("Gagal mengambil artwork dari Supabase Storage.");
    const imageType = imageResponse.headers.get("content-type") || "image/png";
    if (!["image/png", "image/jpeg", "image/webp"].includes(imageType)) {
      return NextResponse.json({ error: "Format artwork tidak didukung." }, { status: 400 });
    }
    const imageBuffer = Buffer.from(await imageResponse.arrayBuffer());
    if (imageBuffer.length > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "Artwork melebihi batas 15 MB." }, { status: 400 });
    }

    const pptx = new PptxGenJS();
    const width = 10;
    const height = 13.333;
    pptx.defineLayout({ name: "ZAZZLE_CUSTOM", width, height });
    pptx.layout = "ZAZZLE_CUSTOM";
    pptx.author = "Zazzle Automation";
    pptx.subject = "Editable artwork text layout";
    pptx.title = "Zazzle Editable Design";
    pptx.company = "Zazzle Automation";
    pptx.lang = "id-ID";

    const slide = pptx.addSlide();
    const base64 = imageBuffer.toString("base64");
    const mime = imageType === "image/jpeg" ? "image/jpeg" : imageType;
    slide.addImage({ data: `data:${mime};base64,${base64}`, x: 0, y: 0, w: width, h: height });

    for (const item of elements) {
      const text = String(item.text || "").trim();
      if (!text) continue;
      const fontSize = Math.max(8, Math.min(180, width * 72 * (Number(item.font_size_percent) || 4) / 100));
      const boxWidth = width * Math.max(0.1, Math.min(1, (Number(item.max_width_percent) || 85) / 100));
      const xCenter = width * Math.max(0, Math.min(100, Number(item.x_percent ?? 50))) / 100;
      const yCenter = height * Math.max(0, Math.min(100, Number(item.y_percent ?? 50))) / 100;
      const align = item.align === "left" || item.align === "right" ? item.align : "center";
      const x = align === "left" ? xCenter : align === "right" ? xCenter - boxWidth : xCenter - boxWidth / 2;
      const boxHeight = Math.max(0.35, (fontSize / 72) * Math.max(1.5, Math.min(6, text.split(/\s+/).length / 3 + 1.5)));
      const y = Math.max(0, Math.min(height - boxHeight, yCenter - boxHeight / 2));
      const color = String(item.color || "#333333").replace("#", "").slice(0, 6);
      slide.addText(text, {
        x, y, w: boxWidth, h: boxHeight,
        fontFace: String(item.font_family || "Georgia").slice(0, 80),
        fontSize,
        color: /^[0-9a-fA-F]{6}$/.test(color) ? color : "333333",
        bold: true,
        align,
        valign: "mid",
        breakLine: false,
        fit: "shrink",
        margin: 0,
        paraSpaceAfterPt: 0,
        lineSpacingMultiple: 1,
      });
    }

    const output = await pptx.write({ outputType: "nodebuffer" });
    const buffer = Buffer.isBuffer(output) ? output : Buffer.from(output as ArrayBuffer);
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "Content-Disposition": 'attachment; filename="zazzle-editable-design.pptx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Gagal membuat file PPTX." }, { status: 500 });
  }
}
