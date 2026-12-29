"use client";

import { useEffect, useState } from "react";
import { REASON_LABELS, TYPE_LABELS } from "./data.mjs";
import { formatDayTime, formatNumber, formatQuantity } from "./format.mjs";
import type { Movement, Unit } from "./types.mjs";

const PAGE = 20;

function change(m: Movement) {
  if (m.reason === "stocktake") return m.quantity === 0 ? "±0" : `${m.quantity > 0 ? "+" : "−"}${formatNumber(Math.abs(m.quantity))}`;
  return `${m.quantity > 0 ? "+" : "−"}${formatNumber(Math.abs(m.quantity))}`;
}

/** A row added while the sheet is open opens its height, so nothing jumps (CLAUDE.md, Motion). */
function Row({ movement, unit, isNew }: { movement: Movement; unit: Unit; isNew: boolean }) {
  const [open, setOpen] = useState(!isNew);
  useEffect(() => {
    if (open) return;
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, [open]);
  const label = movement.reason === "stocktake" ? "Counted" : TYPE_LABELS[movement.type];
  return (
    <li
      data-movement={movement.id}
      className={`grid transition-[grid-template-rows] duration-300 ease-out-quart motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
    >
      <div className="overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b py-2.5">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm">
              {label} <span className="text-muted-foreground">· {REASON_LABELS[movement.reason]}</span>
            </span>
            <span className="annotation text-muted-foreground [overflow-wrap:anywhere]">
              {formatDayTime(movement.at)}
              {movement.note ? ` · ${movement.note}` : ""}
            </span>
          </div>
          <span className="annotation shrink-0 pt-0.5 text-right text-sm">
            {change(movement)}
            {movement.countedLevel !== undefined && <span className="block text-muted-foreground">count {formatQuantity(movement.countedLevel, unit)}</span>}
          </span>
        </div>
      </div>
    </li>
  );
}

/** Every movement in the last 90 days, newest first (W7). No user names: v1 has no users. */
export function History({ movements, unit }: { movements: Movement[]; unit: Unit }) {
  const [shown, setShown] = useState(PAGE);
  // Ids present when the sheet first showed; anything later is new.
  const [seen] = useState(() => new Set(movements.map((m) => m.id)));
  if (movements.length === 0) return <p className="annotation text-muted-foreground">No movements in the last 90 days.</p>;
  return (
    <div className="flex flex-col gap-2">
      <ol aria-label="History, newest first">
        {movements.slice(0, shown).map((m) => (
          <Row key={m.id} movement={m} unit={unit} isNew={!seen.has(m.id)} />
        ))}
      </ol>
      {movements.length > shown && (
        <button
          type="button"
          onClick={() => setShown(movements.length)}
          className="min-h-11 self-start rounded-lg px-2 text-sm font-medium underline-offset-4 hover:underline active:underline"
        >
          Show all {formatNumber(movements.length)}
        </button>
      )}
    </div>
  );
}
