import type { PrototypeProps } from "@/lib/prototype-props";
import { dmSans } from "./fonts";
import { MeetingRoom } from "./meeting-room";
import theme from "./theme.module.css";

export default function MeetingRoomPrototype({ header }: PrototypeProps) {
  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      {/* isolate: nothing pinned in here can cover Trail's header. */}
      <main className={`${theme.theme} ${dmSans.variable} isolate flex-1 text-sm ${header ? "border-t" : ""}`}>
        <h1 className="sr-only">Meeting Room</h1>
        <MeetingRoom />
      </main>
    </div>
  );
}
