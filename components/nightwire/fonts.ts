import { Chakra_Petch } from "next/font/google";

// Nightwire's own face: squared, with cut corners like its panels. Trail's
// JetBrains Mono (the `annotation` utility) still sets dates and counts.
export const chakra = Chakra_Petch({
  variable: "--font-chakra",
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
});
