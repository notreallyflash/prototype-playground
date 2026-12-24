"use client";

import type { CSSProperties } from "react";
import { usePersistentState } from "@/components/control-panel/use-persistent-state";
import { cn } from "@/lib/utils";
import { chakra } from "./fonts";
import { DEFAULT_LOOK, sanitizeLook, toVars } from "./look.mjs";
import type { Look } from "./look.mjs";
import theme from "./theme.module.css";

/** The look saved in this browser. Nightwire Tuner writes it; Nightwire reads it, live in other tabs too. */
export const useLook = () => usePersistentState<Look>("nightwire:look", DEFAULT_LOOK, sanitizeLook);

/** What an element needs to carry Nightwire's theme. */
export const themed = (look: Look) => ({
  className: cn(chakra.variable, theme.theme),
  style: toVars(look) as CSSProperties,
});
