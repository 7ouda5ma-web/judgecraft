/**
 * Migrates the curriculum (boxes and their materials) from the running platform
 * into src/lib/content/legacy-curriculum.json. Content only, no code.
 */
import { writeFile } from "node:fs/promises";

const BASE = process.argv[2] || "https://thejudgecraft.xyz";
const OUT = process.argv[3] || "src/lib/content/legacy-curriculum.json";

async function getJson(path, tries = 4) {
  for (let attempt = 1; attempt <= tries; attempt += 1) {
    try {
      const response = await fetch(`${BASE}${path}`, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      if (attempt === tries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }
}

const { boxes = [] } = await getJson("/api/boxes");
console.log(`boxes: ${boxes.length}`);

const queue = [];
for (const box of boxes) {
  const detail = await getJson(`/api/boxes/${box.slug}`);
  for (const material of detail.materials ?? []) {
    queue.push({ boxSlug: box.slug, material });
  }
}
console.log(`materials listed: ${queue.length}`);

const bodies = new Map();
let cursor = 0;
async function worker() {
  while (cursor < queue.length) {
    const item = queue[cursor];
    cursor += 1;
    try {
      const body = await getJson(`/api/materials/${item.material.id}`);
      bodies.set(item.material.id, body.body_md ?? "");
    } catch (error) {
      console.error(`  material ${item.material.id} failed: ${error.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));

const out = boxes.map((box) => ({
  slug: box.slug,
  titleAr: box.title_ar,
  subtitleAr: box.subtitle_ar ?? "",
  descriptionAr: box.description_ar ?? "",
  color: box.color ?? "",
  icon: box.icon ?? "",
  materials: (queue.filter((item) => item.boxSlug === box.slug)).map((item, index) => ({
    kind: item.material.kind,
    titleAr: item.material.title_ar,
    position: index,
    problemSlug: item.material.problem_slug ?? null,
    bodyMd: bodies.get(item.material.id) ?? "",
  })),
}));

await writeFile(OUT, `${JSON.stringify(out, null, 1)}\n`);
const total = out.reduce((sum, box) => sum + box.materials.length, 0);
const withBody = out.reduce((sum, box) => sum + box.materials.filter((m) => m.bodyMd).length, 0);
console.log(`wrote ${out.length} boxes, ${total} materials (${withBody} with a body) to ${OUT}`);
