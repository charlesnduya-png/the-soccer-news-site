import { NextResponse } from "next/server";
import {
  attachResolvedArticleImage,
  resolveNewsArticleImage,
} from "@/lib/news-api";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { headers: CORS_HEADERS });
}

/**
 * On-demand news thumbnail resolver for the inbuilt image loader.
 * Query: ?link=&id=&image=&title=  (title keeps wrong CMS thumbs off the card)
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const link = searchParams.get("link")?.trim() ?? "";
  const id = searchParams.get("id")?.trim() || undefined;
  const existing = searchParams.get("image")?.trim() || undefined;
  const title = searchParams.get("title")?.trim() || undefined;

  if (!link.startsWith("http")) {
    return NextResponse.json(
      { image: null, error: "Missing article link" },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  try {
    const image = await resolveNewsArticleImage(link, existing, title);
    if (image) {
      attachResolvedArticleImage(id, link, image);
    }

    return NextResponse.json(
      { image: image ?? null },
      {
        headers: {
          ...CORS_HEADERS,
          // Short cache — wrong thumbs must not stick across story refreshes.
          "Cache-Control": image
            ? "public, s-maxage=120, stale-while-revalidate=600"
            : "public, s-maxage=30, stale-while-revalidate=60",
        },
      }
    );
  } catch (error) {
    console.error("news-image resolve failed:", error);
    return NextResponse.json(
      { image: null, error: "Resolve failed" },
      { status: 502, headers: CORS_HEADERS }
    );
  }
}
