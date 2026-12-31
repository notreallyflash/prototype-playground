"use client";

import { useState } from "react";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FindingEditor, type Draft } from "./finding-editor";
import { BUTTON, Reveal, SeverityTag } from "./parts";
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

/** The findings noted in one place, each of which can be changed or removed, and the way to add another. */
export function Findings({ about, findings, canAdd, onAdd, onChange, onDelete }: Props) {
  // One editor at a time here: "new", a finding's id, or none.
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  return (
    <div className="flex flex-col">
      {findings.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {findings.map((finding) => (
            <li key={finding.id} data-finding className="rounded-xl border bg-background p-3 sm:p-4">
              {editing === finding.id ? (
                <FindingEditor
                  finding={finding}
                  onCancel={() => setEditing(null)}
                  onSave={(draft) => {
                    onChange(finding.id, draft);
                    setEditing(null);
                  }}
                />
              ) : (
                <Reveal>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <SeverityTag finding={finding} />
                    <div className="-my-1 -mr-2 flex">
                      <Button type="button" variant="ghost" className="size-11" aria-label={`Edit finding: ${finding.text.slice(0, 40)}`} onClick={() => (setDeleting(null), setEditing(finding.id))}>
                        <PencilIcon aria-hidden />
                      </Button>
                      <Button type="button" variant="ghost" className="size-11" aria-label={`Delete finding: ${finding.text.slice(0, 40)}`} onClick={() => setDeleting(finding.id)}>
                        <Trash2Icon aria-hidden />
                      </Button>
                    </div>
                  </div>
                  <p className="mt-1 leading-relaxed text-pretty whitespace-pre-wrap [overflow-wrap:anywhere]">{finding.text}</p>
                  {deleting === finding.id && (
                    <Reveal>
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed pt-3">
                        <p className="mr-auto text-sm">Delete this finding? It can&apos;t be brought back.</p>
                        {/* Focus goes to Keep, so a second Enter never deletes. */}
                        <Button type="button" variant="outline" className={BUTTON} autoFocus onClick={() => setDeleting(null)}>
                          Keep
                        </Button>
                        <Button type="button" variant="destructive" className={BUTTON} onClick={() => (setDeleting(null), onDelete(finding.id))}>
                          Delete finding
                        </Button>
                      </div>
                    </Reveal>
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
          onCancel={() => setEditing(null)}
          onSave={(draft) => {
            onAdd(draft);
            setEditing(null);
          }}
        />
      ) : canAdd ? (
        <Button type="button" variant="outline" className={`${BUTTON} mt-3 self-start`} onClick={() => (setDeleting(null), setEditing("new"))}>
          <PlusIcon aria-hidden />
          Add a finding<span className="sr-only"> on {about}</span>
        </Button>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">This review holds the most findings it can. Delete one to add another.</p>
      )}
    </div>
  );
}
