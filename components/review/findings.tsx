"use client";

import { useEffect, useRef, useState } from "react";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FindingEditor, type Draft } from "./finding-editor";
import { BUTTON, Confirm, Reveal, SeverityTag } from "./parts";
import type { Finding } from "./types";

type Props = {
  /** What these findings are about, for the buttons' names: "task 2" or "the prototype as a whole". */
  about: string;
  findings: Finding[];
  /** False once the most a session keeps has been reached. */
  canAdd: boolean;
  onAdd: (draft: Draft) => void;
  onChange: (id: string, draft: Draft) => void;
  onDelete: (id: string) => void;
};

/** Where focus goes once an editor or a question has closed: a button that is still there. */
type Return = { to: "add" } | { to: "edit" | "delete"; id: string };

/** The findings noted in one place, each of which can be changed or removed, and the way to add another. */
export function Findings({ about, findings, canAdd, onAdd, onChange, onDelete }: Props) {
  // One editor at a time here: "new", a finding's id, or none.
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  // Saving, cancelling and deleting remove the thing that had focus. It goes
  // back to the button the person came from: Add a finding for a new one, the
  // finding's Edit for a change, its Delete when it was kept. A deleted
  // finding has no button left, so Add a finding takes it. None of these
  // saves or deletes if Enter is pressed again: each only opens something.
  const root = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState<Return | null>(null);
  useEffect(() => {
    if (!back) return;
    const all = <T extends Element>(selector: string) => [...(root.current?.querySelectorAll<HTMLElement & T>(selector) ?? [])];
    const add = all("[data-add]")[0];
    const target =
      back.to === "add" ? (add ?? all("[data-edit]").at(-1)) : (all(`[data-${back.to}="${back.id}"]`)[0] ?? add ?? all("[data-edit]").at(-1));
    (target ?? root.current)?.focus();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the request is spent once focus has moved
    setBack(null);
  }, [back]);

  return (
    <div ref={root} tabIndex={-1} className="flex flex-col outline-hidden">
      {findings.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {findings.map((finding) => (
            <li key={finding.id} data-finding className="rounded-xl border bg-background p-3 sm:p-4">
              {editing === finding.id ? (
                <FindingEditor
                  finding={finding}
                  onCancel={() => (setEditing(null), setBack({ to: "edit", id: finding.id }))}
                  onSave={(draft) => {
                    onChange(finding.id, draft);
                    setEditing(null);
                    setBack({ to: "edit", id: finding.id });
                  }}
                />
              ) : (
                <Reveal>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <SeverityTag finding={finding} />
                    <div className="-my-1 -mr-2 flex">
                      <Button type="button" variant="ghost" className="size-11" data-edit={finding.id} aria-label={`Edit finding: ${finding.text.slice(0, 40)}`} onClick={() => (setDeleting(null), setEditing(finding.id))}>
                        <PencilIcon aria-hidden />
                      </Button>
                      <Button type="button" variant="ghost" className="size-11" data-delete={finding.id} aria-label={`Delete finding: ${finding.text.slice(0, 40)}`} onClick={() => setDeleting(finding.id)}>
                        <Trash2Icon aria-hidden />
                      </Button>
                    </div>
                  </div>
                  <p className="mt-1 leading-relaxed text-pretty whitespace-pre-wrap [overflow-wrap:anywhere]">{finding.text}</p>
                  {deleting === finding.id && (
                    <Confirm
                      question="Delete this finding? It can't be brought back."
                      confirm="Delete finding"
                      onKeep={() => (setDeleting(null), setBack({ to: "delete", id: finding.id }))}
                      onConfirm={() => {
                        setDeleting(null);
                        onDelete(finding.id);
                        setBack({ to: "add" });
                      }}
                    />
                  )}
                </Reveal>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing === "new" ? (
        <FindingEditor
          finding={null}
          onCancel={() => (setEditing(null), setBack({ to: "add" }))}
          onSave={(draft) => {
            onAdd(draft);
            setEditing(null);
            setBack({ to: "add" });
          }}
        />
      ) : canAdd ? (
        <Button type="button" variant="outline" data-add className={`${BUTTON} mt-3 self-start`} onClick={() => (setDeleting(null), setEditing("new"))}>
          <PlusIcon aria-hidden />
          Add a finding<span className="sr-only"> on {about}</span>
        </Button>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">This review holds the most findings it can. Delete one to add another.</p>
      )}
    </div>
  );
}
