import type { ReactNode } from "react";

/** Props of the default export of every prototype's prototype.tsx. */
export type PrototypeProps = {
  /**
   * Trail's header, passed by the internal page. Public pages pass none: its
   * back link leads to the private gallery.
   */
  header?: ReactNode;
};
