// Lesson pictures look the same on every device: emoji in lesson text are drawn from one
// built-in set (src/lib/lesson/pictures.ts), offline. The emoji itself stays as the alt text,
// so copying, screen readers and tests still see the same characters.
import { Fragment } from "react";
import { pictures } from "../lib/lesson/pictures";

const EMOJI = /(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)/gu;

export function Pics({ text, big = false }: { text: string; big?: boolean }) {
  if (!text) return null;
  const parts = text.split(EMOJI);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) => {
        const src = i % 2 ? pictures[part] ?? pictures[part.replace(/️/g, "")] : undefined;
        return src ? (
          <img key={i} className={big ? "emo big" : "emo"} src={src} alt={part} draggable={false} />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      })}
    </>
  );
}

/** «👩 ана» as an answer card: a large picture above the word. */
export function PicOption({ text }: { text: string }) {
  const m = /^(\p{Extended_Pictographic}️?(?:‍\p{Extended_Pictographic}️?)*)\s+(.+)$/u.exec(text);
  const src = m && (pictures[m[1]] ?? pictures[m[1].replace(/️/g, "")]);
  if (!m || !src) return <Pics text={text} />;
  return (
    <span className="picoption">
      <img className="emo opt" src={src} alt={m[1]} draggable={false} />{" "}
      <span>{m[2]}</span>
    </span>
  );
}
