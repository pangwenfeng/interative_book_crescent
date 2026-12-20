import { findBookImage } from "@/lib/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareId: string }> },
) {
  const { shareId } = await params;
  if (!/^[A-Za-z0-9_-]{22}$/u.test(shareId)) return new Response(null, { status: 404 });
  const image = findBookImage(shareId);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.bytes).buffer, {
    headers: {
      "Content-Type": image.contentType,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
