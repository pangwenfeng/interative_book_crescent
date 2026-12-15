import ReadPage from "./reader-client";

export const instant = false;

export default async function Page({
  params,
}: {
  params: Promise<{ shareId: string }>;
}) {
  const { shareId } = await params;
  return <ReadPage shareId={shareId} />;
}
