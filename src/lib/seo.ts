import type { Metadata } from "next";

export const OG_IMAGE = "/og-v2.png";

/** Shared social metadata: every public page carries its own title, description, image and canonical. */
export function pageMeta(input: {
  title: string;
  description: string;
  path: string;
}): Metadata {
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: "website",
      locale: "ar_EG",
      siteName: "JudgeCraft",
      title: input.title,
      description: input.description,
      url: input.path,
      images: [{ url: OG_IMAGE, width: 1200, height: 630, type: "image/png", alt: "JudgeCraft — منصة تدريب للمسابقات البرمجية" }],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [OG_IMAGE],
    },
  };
}

/** A CollectionPage node for the list pages, so search engines read them as indexes. */
export function collectionJsonLd(input: { name: string; description: string; path: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: `https://thejudgecraft.xyz${input.path}`,
    isPartOf: { "@type": "WebSite", name: "JudgeCraft", url: "https://thejudgecraft.xyz" },
  };
}
