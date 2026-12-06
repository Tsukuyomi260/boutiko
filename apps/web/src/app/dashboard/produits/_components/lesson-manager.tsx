"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { addLesson, removeLesson, type LessonRow } from "../actions";

/** Leçons d'une formation : vidéo YouTube/Vimeo et/ou texte. */
export function LessonManager({
  productId,
  initial = [],
  onCount,
}: {
  productId: string;
  initial?: LessonRow[];
  onCount?: (n: number) => void;
}) {
  const [lessons, setLessons] = useState<LessonRow[]>(initial);
  const [open, setOpen] = useState(initial.length === 0);
  const [title, setTitle] = useState("");
  const [video, setVideo] = useState("");
  const [text, setText] = useState("");
  const [state, setState] = useState<ButtonState>("idle");
  const [error, setError] = useState<{ message: string; field?: string }>();

  useEffect(() => {
    onCount?.(lessons.length);
  }, [lessons.length, onCount]);

  async function add() {
    if (state !== "idle") return;
    setError(undefined);
    setState("loading");
    const res = await addLesson({ productId, title, videoUrl: video, content: text });
    if (!res.ok) {
      setState("idle");
      setError({ message: res.error, field: res.field });
      return;
    }
    setLessons((l) => [...l, res.data]);
    setState("success");
    setTimeout(() => {
      setTitle("");
      setVideo("");
      setText("");
      setState("idle");
      setOpen(false);
    }, 650);
  }

  async function remove(id: string) {
    setLessons((l) => l.filter((x) => x.id !== id));
    await removeLesson({ lessonId: id });
  }

  return (
    <div className="flex flex-col gap-3">
      {lessons.length > 0 ? (
        <ol className="flex flex-col gap-2">
          {lessons.map((l, i) => (
            <li key={l.id} className="flex items-center gap-3 rounded-card border border-line-strong p-3 motion-safe:animate-rise">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-tint text-sm font-bold text-brand tabular-nums">
                {i + 1}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px] font-semibold">{l.title}</span>
                <span className="text-xs text-ink-muted">
                  {[l.videoUrl ? "Vidéo" : null, l.hasText ? "Texte" : null].filter(Boolean).join(" · ")}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Supprimer la leçon ${l.title}`}
                onClick={() => void remove(l.id)}
                className="pressable flex size-10 shrink-0 items-center justify-center rounded-field text-ink-muted hover:bg-danger-bg hover:text-danger"
              >
                <Trash2 aria-hidden className="size-[18px]" strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ol>
      ) : null}

      {open ? (
        <div className="flex flex-col gap-4 rounded-card border border-line-strong p-4 motion-safe:animate-fade-in">
          <span className="text-sm font-semibold">Leçon {lessons.length + 1}</span>
          <Field
            label="Titre"
            placeholder="Introduction : le matériel de base"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            error={error?.field === "lessonTitle" ? error.message : undefined}
            maxLength={140}
          />
          <Field
            label="Lien de la vidéo"
            type="url"
            inputMode="url"
            placeholder="https://youtu.be/…"
            value={video}
            onChange={(e) => setVideo(e.target.value)}
            error={error?.field === "lessonVideo" ? error.message : undefined}
            hint="YouTube ou Vimeo en « non répertorié »."
            autoCapitalize="none"
            spellCheck={false}
          />
          <TextArea label="Texte (facultatif)" placeholder="Notes, liens, exercices…" value={text} onChange={setText} rows={3} />
          {error && !error.field ? <p className="text-[13px] text-danger">{error.message}</p> : null}
          <Button state={state} onClick={() => void add()}>
            <Plus aria-hidden className="turn" strokeWidth={2.4} />
            Ajouter la leçon
          </Button>
        </div>
      ) : (
        <Button variant="secondary" size="lg" onClick={() => setOpen(true)}>
          <Plus aria-hidden className="turn" strokeWidth={2.4} />
          Ajouter une leçon
        </Button>
      )}
    </div>
  );
}
