/**
 * Small text repairs for content that was typed by hand in two passes.
 *
 * The curriculum was written "++C" in a few titles. In an Arabic paragraph the
 * plus signs jump to the wrong side, so it is read as "C++" only by luck. The
 * database keeps its rows as they are; what the reader sees is fixed here.
 */
export function tidyText(text: string): string {
  if (!text) return text;
  return text
    .replace(/\+\+C(?![+\w])/g, "C++")
    .replace(/\bC\s*\+\s*\+/g, "C++")
    // One name for the verdict, whichever way it was written or translated:
    // the judge calls a wrong output "Wrong answer".
    .replace(/Wrong\s+output/gi, "Wrong answer")
    .replace(/مخرج\s+خطأ/g, "إجابة خطأ");
}
