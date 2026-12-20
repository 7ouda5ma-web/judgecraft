/**
 * Curated YouTube lessons, one set per track. Every id here was opened through
 * YouTube's oEmbed endpoint and answered 200 with the title shown beside it, so
 * the list only ever contains videos that exist and allow embedding.
 */
export interface TrackVideo {
  boxSlug: string;
  youtubeId: string;
  title: string;
  channel: string;
}

export const TRACK_VIDEOS: TrackVideo[] = [
  { boxSlug: "track-basics-cpp", youtubeId: "XDuWyYxksXU", title: "Fundamentals Of Programming With C++ #001 — مقدمة", channel: "Elzero Web School" },
  { boxSlug: "track-basics-cpp", youtubeId: "iD15enhI2u0", title: "Programming Fundamentals Using C++ #000 — Introduction", channel: "Mohammed T. G" },
  { boxSlug: "track-basics-cpp", youtubeId: "FVV4kTy0dJg", title: "Fundamentals Of Programming With C++ #005 — How The C++ Works", channel: "Elzero Web School" },
  { boxSlug: "track-basics-cpp", youtubeId: "R2zqj_52WwU", title: "Fundamentals Of Programming With C++ #009 — Variables Basic Knowledge", channel: "Elzero Web School" },
  { boxSlug: "track-loops-arrays", youtubeId: "o0YgMq7YUUw", title: "شرح الدوال في بايثون", channel: "VivaCode" },
  { boxSlug: "track-loops-arrays", youtubeId: "zvAGkmAZ3IE", title: "What is Nested Loops in Python (بالعربي)", channel: "Yahya Khaddam" },
  { boxSlug: "track-loops-arrays", youtubeId: "dqe0bKKtuII", title: "شرح function — مستوى متقدم", channel: "Coder Shiyar" },
  { boxSlug: "track-loops-arrays", youtubeId: "AzgbtA-V0xY", title: "تعلم بايثون — دورة مكثفة من الصفر، الجزء 2", channel: "راكوان للبرمجة" },
  { boxSlug: "track-prefix-binary", youtubeId: "pVS3yhlzrlQ", title: "Prefix Sum Algorithm | Prefix Sum Array | Difference Array", channel: "JAVAAID" },
  { boxSlug: "track-prefix-binary", youtubeId: "P3JKsHHM-3E", title: "Frequency array | Prefix sum | Sieve", channel: "Kareem Khaled" },
  { boxSlug: "track-prefix-binary", youtubeId: "N_AgTyMHgtw", title: "Coding Interview Patterns — Prefix Sum", channel: "Nikhil Lohia" },
  { boxSlug: "track-prefix-binary", youtubeId: "YFpAsKX7v2c", title: "Binary Search Algorithm — ألجورزم البحث الشهير", channel: "NatokHD" },
  { boxSlug: "track-cyber-practice", youtubeId: "oVBhYjTcbV0", title: "Learning Cybersecurity — Lesson 1 — Introduction", channel: "Abdallah Alfaham" },
  { boxSlug: "track-cyber-practice", youtubeId: "V23nXEVrbAY", title: "كيف تبدأ في الأمن السيبراني من الصفر 2026", channel: "Cyber Nexus" },
  { boxSlug: "track-cyber-practice", youtubeId: "W5TyG3a_UcU", title: "CompTIA Security+ — Security Roles and Security Controls", channel: "Information Technology" },
  { boxSlug: "track-cyber-practice", youtubeId: "-Xpg0Sv7wKI", title: "برمجة أدوات الأمن السيبراني والشبكات باستخدام Python — الحلقة 1", channel: "cyberxcel" },
  { boxSlug: "track-paths-exams", youtubeId: "ujkHdLMwirM", title: "Data Structures — Binary Search Tree (Arabic)", channel: "Arabic Competitive Programming" },
  { boxSlug: "track-paths-exams", youtubeId: "abaxG_-P9Ug", title: "#019 [Data Structures] — Binary Tree, Types Of Binary Tree", channel: "Adel Nasim" },
  { boxSlug: "track-paths-exams", youtubeId: "4KboHZHP6AQ", title: "Discrete Math #05 — Part 1 (Arabic)", channel: "Yahya M AMER" },
  { boxSlug: "track-paths-exams", youtubeId: "X-jbOVkjD20", title: "Discrete Mathematics: Predicate Logic & Quantifiers", channel: "A.Z For Programing" },
];

export function youtubeIdFrom(text: string): string | null {
  const match = text.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

export function embedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

export function watchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}
