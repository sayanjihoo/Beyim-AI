import { zodResponseFormat } from "openai/helpers/zod";
import { adapt } from "../adaptation/engine";
import { profiles } from "../fixtures";
import { materialSchema, pair } from "./material";

export const geminiTopics = pair(
  "Оқу: Түлкі, қоян, аю.",
  "Чтение: Лиса, заяц, медведь.",
);

// Use the same public demo settings for every request. Never interpolate a learner's
// current settings, topic input, identifiers, history or validator errors.
export const geminiSampleParams = adapt(profiles[1], "READ", []).params;

export function geminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim();
  return apiKey && model && /^gemini-[a-z0-9][a-z0-9.-]*$/i.test(model)
    ? { apiKey, model }
    : undefined;
}

const schema = zodResponseFormat(materialSchema, "school_lesson").json_schema.schema;
const { tasksPerLesson, stepsPerTask, maxSentenceWords, answerFormat } = geminiSampleParams;

export async function askGemini(
  config: NonNullable<ReturnType<typeof geminiConfig>>,
  language: keyof typeof geminiTopics,
): Promise<unknown> {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/" + config.model + ":generateContent",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text:
          "Create a bilingual Kazakh and Russian reading exercise from the sample topic. " +
          `Generate exactly ${tasksPerLesson} tasks with format ${answerFormat}. Use 1–${stepsPerTask} steps per task. ` +
          `Use at most ${maxSentenceWords} words per sentence in every field. ` +
          "Use 2–5 distinct options and include the correct answer. Provide 2–5 schedule entries, " +
          "a short summary and one home exercise. Use only common nouns, without names, contact details, or medical content.",
        }] },
        contents: [{ parts: [{ text: geminiTopics[language] }] }],
        generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
      }),
    },
  );
  if (!response.ok) throw Error("Gemini request failed");
  const result = await response.json();
  const candidate = result.candidates?.[0];
  if (candidate?.finishReason !== "STOP") throw Error("Gemini response incomplete");
  const parts = candidate.content?.parts;
  const output = Array.isArray(parts)
    ? parts.filter((part) => !part.thought && typeof part.text === "string").map((part) => part.text).join("")
    : "";
  return JSON.parse(output);
}
