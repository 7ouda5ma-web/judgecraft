import type { MetadataRoute } from "next";
import { listBoxes, listContests, listMaterialIds, listProblems } from "@/lib/db";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://thejudgecraft.xyz").replace(/\/+$/, "");

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = ["", "/problems", "/boxes", "/leaderboard", "/contests", "/exams", "/weakness", "/playground", "/daily", "/notifications"].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: path === "" ? 1 : 0.8,
  }));

  const problems = listProblems().map((problem) => ({
    url: `${SITE_URL}/problems/${problem.slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.6,
  }));

  const boxes = listBoxes().map((box) => ({
    url: `${SITE_URL}/boxes/${box.slug}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  const materials = listMaterialIds().map((id) => ({
    url: `${SITE_URL}/materials/${id}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  const contests = listContests().map((contest) => ({
    url: `${SITE_URL}/contests/${contest.slug}`,
    lastModified: now,
    changeFrequency: "daily" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...boxes, ...contests, ...problems, ...materials];
}
