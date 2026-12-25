"use client";

import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, type ButtonState } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { TextArea } from "@/components/ui/textarea";
import { callAction } from "@/lib/call-action";
import { addLesson, removeLesson, type LessonRow } from "../actions";

export type LessonManagerHandle = {
  /** Ajoute la leçon commencée, s'il y en a une. false : elle est incomplète, l'erreur est affichée. */
  flush: () => Promise<boolean>;
  /** Nombre de leçons ajoutées. */
  count: () => number;
};

type LessonManagerProps = {
  ref?: Ref<LessonManagerHandle>;
  productId: string;
  initial?: LessonRow[];
  onChange?: (lessons: LessonRow[]) => void;
};

/** Leçons d'une formation : vidéo YouTube/Vimeo et/ou texte. */
export function LessonManager({ ref, productId, initial = [], onChange }: LessonManagerProps) {
  const [lessons, setLessons] = useState<LessonRow[]>(initial);
  const [open, setOpen] = useState(initial.length === 0);
  const [title, setTitle] = useState("");
  const [video, setVideo] = useState("");
  const [text, setText] = useState("");
  const [state, setState] = useState<ButtonState>("idle");
  const [error, setError] = useState<{ message: string; field?: string }>();
  const [removeError, setRemoveError] = useState<string>();

  // Liste à jour tout de suite, sans attendre le prochain rendu.
  const latest = useRef(lessons);
  function update(next: LessonRow[]) {
    latest.current = next;
    setLessons(next);
    onChange?.(next);
  }

  async function add(): Promise<boolean> {
    if (state !== "idle") return false;
    setError(undefined);
    setState("loading");
    const res = await callAction(addLesson({ productId, title, videoUrl: video, content: text }));
    if (!res.ok) {
      setState("idle");
      setError({ message: res.error, field: res.field });
      return false;
    }
    update([...latest.current, res.data]);
    setState("success");
    setTimeout(() => {
      setTitle("");
      setVideo("");
      setText("");
      setState("idle");
      setOpen(false);
    }, 650);
    return true;
  }

  useImperativeHandle(ref, () => ({
    flush: async () => (title.trim() || video.trim() || text.trim() ? add() : true),
    count: () => latest.current.length,
  }));

  async function remove(id: string) {
    const at = latest.current.findIndex((l) => l.id === id);
    const lesson = latest.current[at];
    setRemoveError(undefined);
    update(latest.current.filter((l) => l.id !== id));
    const res = await callAction(removeLesson({ lessonId: id }));
    if (res.ok) return;
    // Toujours en ligne : elle revient à sa place.
    update([...latest.current.slice(0, at), lesson, ...latest.current.slice(at)]);
    setRemoveError(`«\u00a0${lesson.title}\u00a0» n'a pas été supprimée. Vérifiez votre connexion puis réessayez.`);
  }

  return (
    <div className="flex flex-col gap-3">
      {lessons.length > 0 ? (
        <ol className="flex flex-col gap-2.5">
          {lessons.map((l, i) => (
            <li key={l.id} className="flex items-center gap-3.5 rounded-[20px] border border-line-strong bg-white p-3 motion-safe:animate-rise">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-[15px] bg-tint text-base font-bold text-brand">{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] font-semibold tracking-[-0.01em]">{l.title}</span>
                <span className="text-[13.5px] text-ink-muted">{l.videoUrl ? (l.hasText ? "Vidéo et texte" : "Vidéo") : "Texte"}</span>
              </span>
              <button
                type="button"
                aria-label={`Supprimer la leçon ${l.title}`}
                title="Supprimer"
                onClick={() => void remove(l.id)}
                className="pressable flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-danger-bg hover:text-danger"
              >
                <Trash2 aria-hidden className="size-5" strokeWidth={1.8} />
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      {removeError ? <FormAlert>{removeError}</FormAlert> : null}

      {open ? (
        <section
          aria-label={`Leçon ${lessons.length + 1}`}
          // « Entrée » ajoute la leçon au lieu de passer à l'étape suivante.
          onKeyDown={(e) => {
            if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
            e.preventDefault();
            void add();
          }}
          className="flex flex-col gap-4 rounded-card bg-canvas p-[18px] motion-safe:animate-fade-in"
        >
          <h3 className="text-[17px] font-semibold tracking-[-0.02em]">Leçon {lessons.length + 1}</h3>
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
            hint="YouTube ou Vimeo en «&nbsp;non répertorié&nbsp;»."
            autoCapitalize="none"
            spellCheck={false}
          />
          <TextArea label="Texte" optional placeholder="Notes, liens, exercices…" value={text} onChange={setText} rows={3} />
          {error && !error.field ? (
            <p role="alert" className="text-[13.5px] font-medium text-danger">
              {error.message}
            </p>
          ) : null}
          <Button state={state} onClick={() => void add()}>
            <Plus aria-hidden className="turn" strokeWidth={2.4} />
            Ajouter la leçon
          </Button>
        </section>
      ) : (
        <Button variant="soft" size="lg" onClick={() => setOpen(true)}>
          <Plus aria-hidden className="turn" strokeWidth={2.4} />
          Ajouter une leçon
        </Button>
      )}
    </div>
  );
}
