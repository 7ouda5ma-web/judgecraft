import type { Metadata } from "next";

/**
 * The control panel is for admins only: it never appears in search results and
 * no page under it should be indexed.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
