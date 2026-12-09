import { z } from "zod";

export const skillSchema = z.enum(["COUNT", "ADD", "READ", "CLASSIFY", "EMOTION", "ROUTINE"]);
export const answerSchema = z.enum(["POINT", "CHOOSE", "SAY", "WRITE"]);
export const outcomeSchema = z.enum(["ALONE", "WITH_HINT", "UNCOMPLETED"]);
export const profileSchema = z
  .object({
    code: z.string().regex(/^[A-Z]-\d{2,4}$/),
    reading: z.enum(["NONE", "SYLLABLES", "WORDS", "TEXT"]),
    visualSupport: z.boolean(),
    attentionMinutes: z.number().int().min(1).max(120),
    answerFormat: answerSchema,
    quietSound: z.boolean(),
    calmColors: z.boolean(),
    interestTheme: z.enum(["ANIMALS", "SPACE", "NATURE"]),
    language: z.enum(["kk", "ru"]),
  })
  .strict();

export const markSchema = z
  .object({
    studentCode: profileSchema.shape.code,
    skill: skillSchema,
    sequence: z.number().int().positive(),
    position: z.number().int().positive(),
    outcome: outcomeSchema,
  })
  .strict();

export type Profile = z.infer<typeof profileSchema>;
export type Skill = z.infer<typeof skillSchema>;
export type Mark = z.infer<typeof markSchema>;
export interface AdaptationParams {
  maxSentenceWords: number;
  stepsPerTask: number;
  tasksPerLesson: number;
  answerFormat: Profile["answerFormat"];
  usePictograms: boolean;
  fontScale: number;
  interestTheme: Profile["interestTheme"];
  hintLevel: 0 | 1 | 2;
}
