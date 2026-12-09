import { cn } from "@/lib/cn";

/*
 * Drapeaux dessinés en SVG (les émojis drapeaux ne s'affichent pas sous Windows).
 * Format 3:2, viewBox 30×20.
 */

/** Étoile à 5 branches centrée en (cx, cy), rayon extérieur r. */
function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r : r * 0.382;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(cx + radius * Math.cos(a)).toFixed(2)},${(cy + radius * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

const vertical = (a: string, b: string, c: string) => (
  <>
    <rect width="10" height="20" fill={a} />
    <rect x="10" width="10" height="20" fill={b} />
    <rect x="20" width="10" height="20" fill={c} />
  </>
);

const FLAGS: Record<string, React.ReactNode> = {
  BJ: (
    <>
      <rect width="30" height="20" fill="#E8112D" />
      <rect width="30" height="10" fill="#FCD116" />
      <rect width="12" height="20" fill="#008751" />
    </>
  ),
  CI: vertical("#F77F00", "#FFFFFF", "#009E60"),
  ML: vertical("#14B53A", "#FCD116", "#CE1126"),
  GN: vertical("#CE1126", "#FCD116", "#009460"),
  SN: (
    <>
      {vertical("#00853F", "#FDEF42", "#E31B23")}
      <polygon points={star(15, 10, 3.6)} fill="#00853F" />
    </>
  ),
  CM: (
    <>
      {vertical("#007A5E", "#CE1126", "#FCD116")}
      <polygon points={star(15, 10, 3.4)} fill="#FCD116" />
    </>
  ),
  BF: (
    <>
      <rect width="30" height="10" fill="#EF2B2D" />
      <rect y="10" width="30" height="10" fill="#009E49" />
      <polygon points={star(15, 10, 3.6)} fill="#FCD116" />
    </>
  ),
  NE: (
    <>
      <rect width="30" height="20" fill="#FFFFFF" />
      <rect width="30" height="6.67" fill="#E05206" />
      <rect y="13.33" width="30" height="6.67" fill="#0DB02B" />
      <circle cx="15" cy="10" r="2.4" fill="#E05206" />
    </>
  ),
  TG: (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} y={i * 4} width="30" height="4" fill={i % 2 === 0 ? "#006A4E" : "#FFCE00"} />
      ))}
      <rect width="12" height="12" fill="#D21034" />
      <polygon points={star(6, 6, 3.6)} fill="#FFFFFF" />
    </>
  ),
  GA: (
    <>
      <rect width="30" height="6.67" fill="#009E60" />
      <rect y="6.67" width="30" height="6.67" fill="#FCD116" />
      <rect y="13.33" width="30" height="6.67" fill="#3A75C4" />
    </>
  ),
  CG: (
    <>
      <rect width="30" height="20" fill="#FBDE4A" />
      <polygon points="0,0 20,0 0,20" fill="#009543" />
      <polygon points="30,0 30,20 10,20" fill="#DC241F" />
    </>
  ),
  CD: (
    <>
      <rect width="30" height="20" fill="#007FFF" />
      <polygon points="0,17 0,20 3,20 30,3 30,0 27,0" fill="#F7D618" />
      <polygon points="0,18.4 0,20 1.2,20 30,1.6 30,0 28.8,0" fill="#CE1021" />
      <polygon points={star(5, 4.6, 3.4)} fill="#F7D618" />
    </>
  ),
};

export function Flag({ code, className }: { code: string; className?: string }) {
  const flag = FLAGS[code];
  return (
    <svg
      viewBox="0 0 30 20"
      aria-hidden
      className={cn("h-[15px] w-[22px] shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10", className)}
      preserveAspectRatio="none"
    >
      {flag ?? <rect width="30" height="20" fill="#e2e2e4" />}
    </svg>
  );
}
