import { NextResponse } from "next/server";
import { findBook } from "@/lib/store";

const shareIdPattern = /^[A-Za-z0-9_-]{22}$/u;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareId: string }> },
) {
  const { shareId } = await params;
  if (!shareIdPattern.test(shareId)) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "互动书不存在或已过期。" } },
      { status: 404 },
    );
  }

  const book = findBook(shareId);
  if (!book) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "互动书不存在或已过期。" } },
      { status: 404 },
    );
  }

  return NextResponse.json(book, {
    headers: { "Cache-Control": "no-store, private" },
  });
}
