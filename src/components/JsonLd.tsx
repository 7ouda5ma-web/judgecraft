import { headers } from "next/headers";

/**
 * Structured data for crawlers. The page's policy only runs scripts that carry
 * the request nonce, so the block is stamped with the same nonce the middleware
 * handed this request.
 */
export default async function JsonLd({ data }: { data: Record<string, unknown> }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
  );
}
