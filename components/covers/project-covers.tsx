// Covers for the five projects under "More projects". They are about the
// idea, and show nothing that could pass for a screen of the project: what a
// project really has to show is on its details page, labelled.

const P1 = "var(--p1)";
const P2 = "var(--p2)";
const INK = "var(--ink)";
const X = "var(--x)";
const HI = "var(--hi)";

/** Loop: things from the kitchen inside a ring that runs out. */
export function LoopCover() {
  return (
    <>
      <circle cx="320" cy="200" r="124" fill="none" stroke={P1} strokeWidth="16" />
      <path d="M320 76A124 124 0 1 1 196 200" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" />
      {/* The last quarter: what is about to expire. */}
      <path d="M197 178A124 124 0 0 1 298 78" fill="none" stroke={X} strokeWidth="16" strokeLinecap="round" strokeDasharray="1 27" />
      <path d="M246 254H398" stroke={INK} strokeWidth="3.5" strokeLinecap="round" />
      {/* A bottle, a jar and an apple. */}
      <path d="M266 148H284V168Q294 174 294 188V246Q294 252 288 252H262Q256 252 256 246V188Q256 174 266 168Z" fill={HI} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M256 206H294" stroke={INK} strokeWidth="3" />
      <rect x="306" y="196" width="50" height="56" rx="8" fill={P1} stroke={INK} strokeWidth="3" />
      <rect x="311" y="183" width="40" height="13" rx="3" fill={INK} />
      <circle cx="383" cy="230" r="22" fill={X} stroke={INK} strokeWidth="3" />
      <path d="M383 208Q383 196 394 192" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M394 192Q408 190 410 202Q396 204 394 192Z" fill={P2} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    </>
  );
}

/** LaunchPad: steps that rise, a skill on each, and a line that leaves the last one behind. */
export function LaunchPadCover() {
  return (
    <>
      <rect x="84" y="318" width="118" height="82" fill={P1} />
      <rect x="202" y="250" width="118" height="150" fill={P1} />
      <rect x="320" y="182" width="118" height="218" fill={P2} />
      <rect x="438" y="114" width="118" height="286" fill={P2} />
      <path d="M84 318H202V250H320V182H438V114H556" fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="miter" />
      <path d="M62 276C226 268 388 186 540 58" fill="none" stroke={X} strokeWidth="6" strokeLinecap="round" />
      <path d="M552 46L543 84L514 60Z" fill={X} />
      {/* Skills: two held, two still ahead. */}
      <circle cx="143" cy="318" r="12" fill={INK} />
      <circle cx="261" cy="250" r="12" fill={INK} />
      <circle cx="379" cy="182" r="12" fill={HI} stroke={INK} strokeWidth="3.5" />
      <circle cx="497" cy="114" r="12" fill={HI} stroke={INK} strokeWidth="3.5" strokeDasharray="4 4" />
    </>
  );
}

/** EcoDrop: one used phone, and the five places it can go. */
export function EcoDropCover() {
  const ends = [72, 136, 200, 264, 328];
  return (
    <>
      {ends.map((y) => (
        <path key={y} d={`M176 200C310 200 330 ${y} 486 ${y}`} fill="none" stroke={INK} strokeWidth="3" />
      ))}
      <rect x="84" y="104" width="92" height="192" rx="18" fill={HI} stroke={INK} strokeWidth="4" />
      <path d="M118 120H142" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M130 158C154 192 154 240 130 240C106 240 106 192 130 158Z" fill={P2} />
      <circle cx="176" cy="200" r="7" fill={INK} />
      {/* Five ways on, each its own mark. */}
      <circle cx="508" cy="72" r="20" fill={X} stroke={INK} strokeWidth="3" />
      <rect x="489" y="117" width="38" height="38" rx="8" fill={P2} stroke={INK} strokeWidth="3" />
      <path d="M508 177L531 200L508 223L485 200Z" fill={INK} />
      <path d="M508 243L531 284H485Z" fill={P1} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="508" cy="328" r="18" fill="none" stroke={INK} strokeWidth="7" strokeDasharray="26 12" />
    </>
  );
}

/** Pebble: a private space, a shared one, and the one thing chosen to cross between them. */
export function PebbleCover() {
  return (
    <>
      <ellipse cx="214" cy="200" rx="138" ry="112" fill="none" stroke={INK} strokeWidth="2.5" strokeDasharray="3 10" strokeLinecap="round" transform="rotate(-12 214 200)" />
      <ellipse cx="214" cy="200" rx="116" ry="92" fill={P1} transform="rotate(-12 214 200)" />
      <ellipse cx="184" cy="176" rx="42" ry="30" fill={INK} transform="rotate(-20 184 176)" />
      <ellipse cx="258" cy="236" rx="31" ry="23" fill={P2} transform="rotate(14 258 236)" />
      <ellipse cx="462" cy="206" rx="112" ry="92" fill={HI} stroke={P2} strokeWidth="3" transform="rotate(10 462 206)" />
      <ellipse cx="430" cy="168" rx="30" ry="22" fill={P2} transform="rotate(-18 430 168)" />
      <ellipse cx="504" cy="190" rx="26" ry="19" fill={P1} stroke={INK} strokeWidth="2.5" transform="rotate(24 504 190)" />
      <ellipse cx="452" cy="248" rx="34" ry="24" fill={X} stroke={INK} strokeWidth="2.5" transform="rotate(8 452 248)" />
      <path d="M258 236C312 292 372 292 452 248" fill="none" stroke={INK} strokeWidth="3" />
      <circle cx="258" cy="236" r="6" fill={HI} stroke={INK} strokeWidth="2.5" />
      <circle cx="452" cy="248" r="6" fill={HI} stroke={INK} strokeWidth="2.5" />
    </>
  );
}

/** Veridian: scattered records, each value traced through a person's check into one record. */
export function VeridianCover() {
  const sheet = { fill: HI, stroke: INK, strokeWidth: 3, strokeLinejoin: "round" } as const;
  const sources = [
    { x: 74, y: 52, turn: -8, mark: P2 },
    { x: 132, y: 148, turn: 4, mark: X },
    { x: 66, y: 248, turn: 7, mark: INK },
  ];
  return (
    <>
      <path d="M160 104C240 104 250 200 306 200 M214 204C250 204 270 200 306 200 M150 304C240 304 250 200 306 200" fill="none" stroke={P2} strokeWidth="3" />
      <path d="M374 200H470" fill="none" stroke={INK} strokeWidth="3" />
      {sources.map(({ x, y, turn, mark }) => (
        <g key={y} transform={`rotate(${turn} ${x + 43} ${y + 52})`}>
          <rect x={x} y={y} width="86" height="104" rx="6" {...sheet} />
          <circle cx={x + 18} cy={y + 20} r="7" fill={mark} />
          <path d={`M${x + 34} ${y + 20}H${x + 70} M${x + 14} ${y + 44}H${x + 70} M${x + 14} ${y + 62}H${x + 58} M${x + 14} ${y + 80}H${x + 66}`} stroke={P2} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      ))}
      {/* The check a person makes: nothing passes it unseen. */}
      <circle cx="340" cy="200" r="36" fill={P1} stroke={INK} strokeWidth="3" />
      <path d="M314 200Q340 174 366 200Q340 226 314 200Z" fill={HI} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="340" cy="200" r="9" fill={INK} />
      {/* One record, each line still carrying its source's mark. */}
      <rect x="470" y="104" width="104" height="192" rx="8" {...sheet} />
      {[[136, P2], [176, X], [216, INK], [256, P2]].map(([y, mark]) => (
        <g key={y}>
          <circle cx="490" cy={y} r="7" fill={mark as string} />
          <path d={`M506 ${y}H554`} stroke={P2} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      ))}
    </>
  );
}
