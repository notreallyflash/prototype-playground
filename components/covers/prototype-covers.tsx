// Covers for the prototypes that run in Trail. Each is drawn on a
// 640 × 400 plate; the frame in cover.tsx crops it without distorting it.
// Colours are the cover's own tokens (covers.module.css), never fixed values.

const G = "var(--g)";
const P1 = "var(--p1)";
const P2 = "var(--p2)";
const INK = "var(--ink)";
const X = "var(--x)";
const HI = "var(--hi)";

/** Atrium: a floor plan. Walls, door swings, tables, and one room taken. */
export function AtriumCover() {
  return (
    <>
      <circle cx="505" cy="96" r="158" fill={P1} />
      <rect x="150" y="90" width="340" height="230" fill={HI} />
      <rect x="320" y="220" width="170" height="100" fill={X} />
      <path d="M150 90H490V320H150Z M320 90V190 M320 220V320 M150 220H250 M290 220H490" fill="none" stroke={INK} strokeWidth="6" strokeLinejoin="miter" />
      <path d="M320 190A30 30 0 0 1 350 220 M250 220A40 40 0 0 1 290 260" fill="none" stroke={INK} strokeWidth="2" />
      {/* The meeting table, six seats. */}
      <rect x="365" y="135" width="80" height="40" rx="20" fill={P1} stroke={INK} strokeWidth="2.5" />
      {[[385, 121], [425, 121], [385, 189], [425, 189], [350, 155], [460, 155]].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="7" fill={INK} />
      ))}
      {/* A round table for four. */}
      <circle cx="235" cy="155" r="26" fill={P1} stroke={INK} strokeWidth="2.5" />
      {[[235, 115], [235, 195], [195, 155], [275, 155]].map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="7" fill={INK} />
      ))}
      <rect x="176" y="282" width="92" height="20" rx="10" fill={P2} />
      <circle cx="405" cy="270" r="20" fill={HI} />
      {/* The dimension line under the plan. */}
      <path d="M150 352H490 M150 343V361 M490 343V361 M320 346V358" fill="none" stroke={P2} strokeWidth="2.5" />
    </>
  );
}

/** Stockroom: a rack seen from the front. Boxes of every size, and one gap. */
export function StockroomCover() {
  const box = { stroke: INK, strokeWidth: 2.5 } as const;
  return (
    <>
      <rect x="0" y="336" width="640" height="64" fill={P1} />
      {/* Top shelf */}
      <rect x="162" y="80" width="70" height="57" fill={P2} {...box} />
      <rect x="242" y="97" width="50" height="40" fill={P1} {...box} />
      <rect x="302" y="67" width="92" height="70" fill={HI} {...box} />
      <path d="M348 67V92" stroke={INK} strokeWidth="2.5" />
      <rect x="410" y="82" width="70" height="55" fill="none" stroke={X} strokeWidth="3" strokeDasharray="7 7" />
      {/* Middle shelf */}
      <rect x="162" y="182" width="112" height="50" fill={P1} {...box} />
      <rect x="176" y="158" width="60" height="24" fill={P2} {...box} />
      <rect x="286" y="157" width="60" height="75" fill={P2} {...box} />
      <path d="M316 157V182" stroke={INK} strokeWidth="2.5" />
      <rect x="358" y="187" width="60" height="45" fill={HI} {...box} />
      <rect x="430" y="170" width="50" height="62" fill={X} {...box} />
      {/* Bottom shelf */}
      <rect x="162" y="255" width="80" height="72" fill={HI} {...box} />
      <path d="M202 255V280" stroke={INK} strokeWidth="2.5" />
      <rect x="252" y="255" width="80" height="72" fill={P1} {...box} />
      <rect x="342" y="283" width="138" height="44" fill={P2} {...box} />
      <rect x="352" y="255" width="52" height="28" fill={P1} {...box} />
      {/* The rack itself, over the boxes' feet. */}
      <path d="M140 52V340 M500 52V340 M128 140H512 M128 235H512 M128 330H512" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="square" />
    </>
  );
}

/** Nightwire: a line strung across the night, work travelling along it under a new moon. */
export function NightwireCover() {
  return (
    <>
      <circle cx="478" cy="118" r="66" fill={X} />
      <circle cx="506" cy="100" r="60" fill={G} />
      {[[92, 70], [188, 124], [286, 62], [372, 150], [584, 172], [56, 176], [246, 196]].map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 3} y={y - 3} width="6" height="6" fill={INK} transform={`rotate(45 ${x} ${y})`} />
      ))}
      <path d="M0 366Q160 326 320 354T640 340V400H0Z" fill={P1} />
      <path d="M-40 262Q34 296 92 244Q206 318 320 244Q434 318 548 244Q606 296 680 262" fill="none" stroke={INK} strokeWidth="3" />
      <path d="M92 244V400 M320 244V400 M548 244V400 M76 244H108 M304 244H336 M532 244H564" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      {/* Tasks on the wire: done, doing, and still to come. */}
      <rect x="140" y="259" width="34" height="18" rx="3" fill={P2} />
      <rect x="225" y="266" width="34" height="18" rx="3" fill={X} />
      <rect x="417" y="270" width="34" height="18" rx="3" fill={HI} stroke={INK} strokeWidth="2.5" />
    </>
  );
}

/** Nightwire Tuner: one component in six shapes, one of them selected, and the controls that change it. */
export function NightwireTunerCover() {
  const w = 130;
  const h = 64;
  const at = (col: number, row: number) => [95 + col * 160, 82 + row * 92] as const;
  const [x0, y0] = at(0, 0);
  const [x1] = at(1, 0);
  const [x2] = at(2, 0);
  const [, y1] = at(0, 1);
  return (
    <>
      <rect x={x0} y={y0} width={w} height={h} fill={P2} />
      <rect x={x1} y={y0} width={w} height={h} rx="14" fill={HI} stroke={INK} strokeWidth="3" />
      <rect x={x2} y={y0} width={w} height={h} rx="32" fill={INK} />
      <path d={`M${x0} ${y1}H${x0 + w - 22}L${x0 + w} ${y1 + 22}V${y1 + h}H${x0}Z`} fill={P1} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <path d={`M${x1 + 20} ${y1}H${x1 + w}L${x1 + w - 20} ${y1 + h}H${x1}Z`} fill={X} />
      <path d={`M${x2 + 22} ${y1}H${x2 + w - 22}L${x2 + w} ${y1 + h / 2}L${x2 + w - 22} ${y1 + h}H${x2 + 22}L${x2} ${y1 + h / 2}Z`} fill={P2} />
      {/* The selection, with its four handles. */}
      <rect x={x1 - 12} y={y1 - 12} width={w + 24} height={h + 24} fill="none" stroke={INK} strokeWidth="2" strokeDasharray="5 5" />
      {[[x1 - 12, y1 - 12], [x1 + w + 12, y1 - 12], [x1 - 12, y1 + h + 12], [x1 + w + 12, y1 + h + 12]].map(([cx, cy]) => (
        <rect key={`${cx}-${cy}`} x={cx - 5} y={cy - 5} width="10" height="10" fill={HI} stroke={INK} strokeWidth="2" />
      ))}
      {/* A slider, and the tokens the shapes are made of. */}
      <path d="M95 318H545" stroke={P1} strokeWidth="8" strokeLinecap="round" />
      <path d="M95 318H330" stroke={INK} strokeWidth="8" strokeLinecap="round" />
      <circle cx="330" cy="318" r="15" fill={HI} stroke={INK} strokeWidth="4" />
      {[INK, P2, P1, X].map((fill, index) => (
        <circle key={fill} cx={452 + index * 31} cy="356" r="9" fill={fill} stroke={INK} strokeWidth="1.5" />
      ))}
    </>
  );
}

/** Motion Tuner: an easing curve with its two handles, and something that moves the way it says. */
export function MotionTunerCover() {
  return (
    <>
      <path d="M90 90H550V320H90Z M205 90V320 M320 90V320 M435 90V320 M90 147.5H550 M90 205H550 M90 262.5H550" fill="none" stroke={P1} strokeWidth="2" />
      <path d="M90 320H262 M550 90H308" fill="none" stroke={P2} strokeWidth="2.5" />
      <path d="M90 320C262 320 308 90 550 90" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
      <circle cx="90" cy="320" r="7" fill={INK} />
      <circle cx="550" cy="90" r="7" fill={INK} />
      <circle cx="262" cy="320" r="11" fill={HI} stroke={INK} strokeWidth="3.5" />
      <circle cx="308" cy="90" r="11" fill={HI} stroke={INK} strokeWidth="3.5" />
      {/* It starts slowly and arrives fast: the gaps say so. */}
      {[[318, 0.16], [358, 0.28], [404, 0.44], [458, 0.66]].map(([cx, opacity]) => (
        <rect key={cx} x={cx - 19} y="335" width="38" height="38" rx="10" fill={X} opacity={opacity} />
      ))}
      <rect x="503" y="335" width="38" height="38" rx="10" fill={X} />
    </>
  );
}

/** Prism: a beam turned by three mirrors, through a lens, to the ring that receives it. */
export function PrismCover() {
  return (
    <>
      {Array.from({ length: 5 }, (_, row) =>
        Array.from({ length: 8 }, (_, col) => <circle key={`${row}-${col}`} cx={110 + col * 60} cy={80 + row * 60} r="2.5" fill={P1} />),
      )}
      {/* The beam: a soft band, and the line inside it. */}
      <path d="M122 290H250V110H470V250" fill="none" stroke={P1} strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M122 290H250V110H470V250" fill="none" stroke={X} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M360 84L386 110L360 136L334 110Z" fill={HI} stroke={INK} strokeWidth="5" strokeLinejoin="round" />
      <path d="M216 324L284 256 M216 144L284 76 M436 76L504 144" fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
      <circle cx="122" cy="290" r="24" fill={INK} />
      <circle cx="122" cy="290" r="9" fill={X} />
      <circle cx="470" cy="270" r="30" fill={HI} stroke={INK} strokeWidth="6" />
      <circle cx="470" cy="270" r="13" fill={X} />
      {/* A mirror left unturned, off the path. */}
      <path d="M536 300L584 252" fill="none" stroke={P2} strokeWidth="9" strokeLinecap="round" />
    </>
  );
}

/** For a prototype that has no cover of its own yet: Trail's own plate. */
export function GenericCover() {
  return (
    <>
      {Array.from({ length: 7 }, (_, row) =>
        Array.from({ length: 11 }, (_, col) => <circle key={`${row}-${col}`} cx={70 + col * 50} cy={50 + row * 50} r="2.5" fill={P2} />),
      )}
      <path d="M170 250L270 150L370 250L470 150" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="470" cy="150" r="13" fill={X} />
    </>
  );
}
