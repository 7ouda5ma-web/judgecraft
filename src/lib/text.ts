/**
 * Small text repairs for content that was typed by hand in two passes.
 *
 * The curriculum was written "++C" in a few titles. In an Arabic paragraph the
 * plus signs jump to the wrong side, so it is read as "C++" only by luck. The
 * database keeps its rows as they are; what the reader sees is fixed here.
 */
export function tidyText(text: string): string {
  if (!text) return text;
  // The name of the language is isolated from the Arabic around it: without the
  // isolates an RTL paragraph prints it as "++C".
  return text
    .replace(/\+\+C(?![+\w])/g, "\u2066C++\u2069")
    // "C + +" with spaces is the same name; a bare "C++" is already handled and
    // must not be wrapped a second time.
    .replace(/C\s+\+\s*\+/g, "\u2066C++\u2069")
    // One name for the verdict, whichever way it was written or translated:
    // the judge calls a wrong output "Wrong answer".
    .replace(/Wrong\s+output/gi, "Wrong answer")
    .replace(/مخرج\s+خطأ/g, "إجابة خطأ");
}
