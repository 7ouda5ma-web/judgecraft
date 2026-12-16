// Local stand-in for an OpenAI-compatible provider, used only to test the chain + guard offline.
import { createServer } from "node:http";

const PORT = Number(process.env.MOCK_PORT || 8787);

createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", () => {
    if (!req.url.endsWith("/chat/completions")) {
      res.writeHead(404).end("{}");
      return;
    }
    let question = "";
    try {
      const body = JSON.parse(raw);
      const last = [...body.messages].reverse().find((m) => m.role === "user");
      question = last?.content ?? "";
    } catch {
      /* ignore */
    }
    const wantsCode = /اكتب\s*الكود|الحل\s*كامل|كود\s*جاهز/.test(question);
    const content = wantsCode
      ? "الحل هو: print(sum(a)) وهذا هو الكود `for x in a: total += x`"
      : "ماذا يطبع كودك عندما يكون المدخل رقمًا واحدًا سالبًا؟";
    res.writeHead(200, { "content-type": "application/json" });
    res.end(
      JSON.stringify({
        id: "mock-1",
        choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      }),
    );
  });
}).listen(PORT, "127.0.0.1", () => console.log(`mock provider on ${PORT}`));
