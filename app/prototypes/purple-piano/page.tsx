import type { Metadata } from "next";
import meta from "./metadata.json";
import { PurplePiano } from "./purple-piano";

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
};

export default function PurplePianoPage() {
  return <PurplePiano title={meta.title} />;
}
