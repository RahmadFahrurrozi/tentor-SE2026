import {
  Lock,
  LockOpen,
  MapPin,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

/* ────────────────────────────── Types ────────────────────────────── */

export interface LoginDocsIllustrationProps {
  passwordLength: number;
  showPassword: boolean;
  isTyping: boolean;
  isLoggingIn?: boolean;
}

interface AuthTelemetry {
  label: string;
  detail: string;
  icon: LucideIcon;
  /** Dot status kecil */
  dotClass: string;
  /** Chip status (border + bg + teks) */
  chipClass: string;
}

type Point = [number, number];

interface BoxSpec {
  u: number;
  v: number;
  s: number;
  h: number;
}

interface PinSpec {
  u: number;
  v: number;
  fillClass: string;
}

/* ────────────────────────────── Telemetry ────────────────────────────── */

// Status auth. Aksen = primary; hijau/amber hanya untuk makna keamanan (aman / peringatan)
function getAuthTelemetry({
  passwordLength,
  showPassword,
  isTyping,
  isLoggingIn,
}: LoginDocsIllustrationProps): AuthTelemetry {
  if (isLoggingIn) {
    return {
      label: "Authenticating",
      detail: "Verifying session token...",
      icon: ShieldCheck,
      dotClass: "bg-primary animate-ping",
      chipClass: "border-primary/40 bg-primary/10 text-primary",
    };
  }
  if (passwordLength > 0 && showPassword) {
    return {
      label: "Plaintext preview",
      detail: `${passwordLength} chars visible`,
      icon: LockOpen,
      dotClass: "bg-amber-500",
      chipClass:
        "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    };
  }
  if (passwordLength > 0) {
    return {
      label: "Masked input",
      detail: `${passwordLength} chars encrypted`,
      icon: ShieldCheck,
      dotClass: "bg-emerald-500",
      chipClass:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    };
  }
  if (isTyping) {
    return {
      label: "Identity active",
      detail: "Entering account email",
      icon: Lock,
      dotClass: "bg-primary animate-pulse",
      chipClass: "border-primary/40 bg-primary/10 text-primary",
    };
  }
  return {
    label: "Security",
    detail: "Security Hardening",
    icon: Lock,
    dotClass: "bg-muted-foreground/60",
    chipClass: "border-border bg-muted/40 text-muted-foreground",
  };
}

/* ────────────────────────────── Isometric helpers ────────────────────────────── */

// Geometri isometrik: bidang diamond dengan koordinat satuan (u, v) dalam [0, 1]
const CX = 240;
const HW = 150; // setengah lebar bidang
const HH = 58; // setengah tinggi bidang
const SLAB = 5; // ketebalan lempeng

const LAYER_Y = { points: 96, buildings: 160, boundary: 224 } as const;

// Konversi (u, v) pada bidang dengan pusat vertikal `cy` menjadi koordinat layar
const iso = (cy: number, u: number, v: number): Point => [
  CX + (u - v) * HW,
  cy + (u + v - 1) * HH,
];

const pts = (list: Point[]): string =>
  list.map(([x, y]) => `${x},${y}`).join(" ");

const lift = ([x, y]: Point, dy: number): Point => [x, y - dy];

// Lempeng bidang: diamond + garis grid + sisi tebal (efek 3D)
function Plane({
  cy,
  fillClass,
  strokeClass,
  divisions = 4,
  children,
}: {
  cy: number;
  fillClass: string;
  strokeClass: string;
  divisions?: number;
  children?: React.ReactNode;
}) {
  const top = iso(cy, 0, 0);
  const right = iso(cy, 1, 0);
  const bottom = iso(cy, 1, 1);
  const left = iso(cy, 0, 1);

  return (
    <g>
      {/* Sisi tebal kiri & kanan */}
      <polygon
        points={pts([left, bottom, lift(bottom, -SLAB), lift(left, -SLAB)])}
        className="fill-primary/15 stroke-primary/25"
        strokeWidth="0.8"
      />
      <polygon
        points={pts([bottom, right, lift(right, -SLAB), lift(bottom, -SLAB)])}
        className="fill-primary/10 stroke-primary/25"
        strokeWidth="0.8"
      />

      {/* Permukaan */}
      <polygon
        points={pts([top, right, bottom, left])}
        className={`${fillClass} ${strokeClass}`}
        strokeWidth="1"
        strokeLinejoin="round"
      />

      {/* Garis grid hairline */}
      {Array.from({ length: divisions - 1 }).map((_, i) => {
        const t = (i + 1) / divisions;
        const [ax, ay] = iso(cy, t, 0);
        const [bx, by] = iso(cy, t, 1);
        const [cx2, cy2] = iso(cy, 0, t);
        const [dx, dy] = iso(cy, 1, t);
        return (
          <g key={t} className="stroke-primary/15" strokeWidth="0.7">
            <line x1={ax} y1={ay} x2={bx} y2={by} />
            <line x1={cx2} y1={cy2} x2={dx} y2={dy} />
          </g>
        );
      })}

      {children}
    </g>
  );
}

// Balok kecil (footprint bangunan) dengan tiga sisi berbeda shading
function Box({ cy, u, v, s, h }: BoxSpec & { cy: number }) {
  const a = iso(cy, u - s, v - s);
  const b = iso(cy, u + s, v - s);
  const c = iso(cy, u + s, v + s);
  const d = iso(cy, u - s, v + s);

  return (
    <g strokeLinejoin="round">
      <polygon
        points={pts([d, c, lift(c, h), lift(d, h)])}
        className="fill-primary/30 stroke-primary/40"
        strokeWidth="0.6"
      />
      <polygon
        points={pts([c, b, lift(b, h), lift(c, h)])}
        className="fill-primary/18 stroke-primary/40"
        strokeWidth="0.6"
      />
      <polygon
        points={pts([lift(a, h), lift(b, h), lift(c, h), lift(d, h)])}
        className="fill-primary/45 stroke-primary/60"
        strokeWidth="0.6"
      />
    </g>
  );
}

// Pin titik: batang + kepala + cincin denyut di dasar
function Pin({
  cy,
  u,
  v,
  fillClass,
  fast,
}: PinSpec & { cy: number; fast: boolean }) {
  const [x, y] = iso(cy, u, v);
  return (
    <g>
      <ellipse
        cx={x}
        cy={y}
        rx="9"
        ry="4"
        className={`fill-none stroke-primary/50 ${
          fast ? "ldi-pulse-fast" : "ldi-pulse-ring"
        }`}
        strokeWidth="1"
      />
      <ellipse cx={x} cy={y} rx="4" ry="1.8" className="fill-primary/30" />
      <line
        x1={x}
        y1={y}
        x2={x}
        y2={y - 16}
        className="stroke-primary/60"
        strokeWidth="1"
      />
      <circle
        cx={x}
        cy={y - 16}
        r="3.4"
        className={`${fillClass} stroke-background`}
        strokeWidth="1.4"
      />
    </g>
  );
}

/* ────────────────────────────── Data ilustrasi ────────────────────────────── */

// Pin di lapisan titik: tiga tingkat primary membedakan kategori
const PINS: PinSpec[] = [
  { u: 0.28, v: 0.34, fillClass: "fill-primary" },
  { u: 0.64, v: 0.26, fillClass: "fill-primary/70" },
  { u: 0.5, v: 0.6, fillClass: "fill-primary" },
  { u: 0.8, v: 0.7, fillClass: "fill-primary/45" },
  { u: 0.2, v: 0.78, fillClass: "fill-primary/70" },
];

// Bangunan di lapisan tengah
const BOXES: BoxSpec[] = [
  { u: 0.24, v: 0.3, s: 0.07, h: 10 },
  { u: 0.46, v: 0.22, s: 0.06, h: 16 },
  { u: 0.7, v: 0.3, s: 0.08, h: 8 },
  { u: 0.36, v: 0.62, s: 0.08, h: 13 },
  { u: 0.62, v: 0.68, s: 0.06, h: 20 },
  { u: 0.82, v: 0.62, s: 0.05, h: 9 },
];

// Poligon batas SLS di lapisan bawah (koordinat u,v)
const BOUNDARY: [number, number][] = [
  [0.12, 0.22],
  [0.55, 0.1],
  [0.9, 0.36],
  [0.8, 0.86],
  [0.36, 0.9],
  [0.1, 0.62],
];

// Label di sisi kanan tiap lapisan
const LAYER_LABELS = [
  {
    cy: LAYER_Y.points,
    title: "points",
    sub: "Usaha, KK, Pertanian",
  },
  { cy: LAYER_Y.buildings, title: "buildings", sub: "bangunan fisik" },
  { cy: LAYER_Y.boundary, title: "boundary", sub: "batas SLS" },
] as const;

/* ────────────────────────────── Component ────────────────────────────── */

export const LoginDocsIllustration = ({
  passwordLength,
  showPassword,
  isTyping,
  isLoggingIn = false,
}: LoginDocsIllustrationProps) => {
  const telemetry = getAuthTelemetry({
    passwordLength,
    showPassword,
    isTyping,
    isLoggingIn,
  });
  const TelemetryIcon = telemetry.icon;

  // Aktif = ada interaksi di form: animasi lebih cepat, garis lebih tegas
  const isActive = isTyping || passwordLength > 0 || isLoggingIn;

  const boundaryPoints = pts(
    BOUNDARY.map(([u, v]) => iso(LAYER_Y.boundary, u, v)),
  );

  return (
    <div className="relative hidden lg:flex flex-col justify-between overflow-hidden border-r border-border/70 bg-muted/25 dark:bg-[#09090b] p-10 xl:p-12 text-foreground select-none">
      {/* ── Latar: grid hairline + fade radial ── */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-45"
        style={{
          backgroundImage:
            "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          maskImage:
            "radial-gradient(ellipse 80% 70% at 50% 48%, #000 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 70% at 50% 48%, #000 35%, transparent 100%)",
        }}
      />

      {/* Keyframes lokal (semua dimatikan saat prefers-reduced-motion) */}
      <style>{`
        @keyframes ldiBeamFlow { to { stroke-dashoffset: -13.5; } }
        @keyframes ldiPulseRing {
          0%, 100% { opacity: 0.35; transform: scale(0.9); }
          50% { opacity: 0.95; transform: scale(1.25); }
        }
        @keyframes ldiFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        @keyframes ldiCaret { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
        .ldi-beam { animation: ldiBeamFlow 2.2s linear infinite; }
        .ldi-beam-fast { animation: ldiBeamFlow 0.8s linear infinite; }
        .ldi-pulse-ring, .ldi-pulse-fast {
          transform-box: fill-box;
          transform-origin: center;
        }
        .ldi-pulse-ring { animation: ldiPulseRing 3.6s ease-in-out infinite; }
        .ldi-pulse-fast { animation: ldiPulseRing 1.4s ease-in-out infinite; }
        .ldi-float-a { animation: ldiFloat 6s ease-in-out infinite; }
        .ldi-float-b { animation: ldiFloat 7s ease-in-out -2.5s infinite; }
        .ldi-caret { animation: ldiCaret 1s steps(1) infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ldi-beam, .ldi-beam-fast, .ldi-pulse-ring, .ldi-pulse-fast,
          .ldi-float-a, .ldi-float-b, .ldi-caret { animation: none; }
        }
      `}</style>

      {/* ── Header brand ── */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="size-9 flex items-center justify-center shadow-xs">
            <img src="/logo.svg" alt="Logo BPS Banyuwangi" className="size-8" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold tracking-tight leading-none">
              BPS Kabupaten Banyuwangi
            </span>
            <span className="font-mono text-[11px] text-muted-foreground mt-1 leading-none">
              Tentoring · portal
            </span>
          </div>
        </div>

        {/* Penanda dataset SE 2026 (hijau = warna dataset) */}
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/75 backdrop-blur-sm px-2.5 py-1 font-mono text-[11px] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-blue-500" />
          <span>SE 2026</span>
        </div>
      </div>

      {/* ── Panggung utama ── */}
      <div className="relative z-10 mx-auto w-full max-w-[540px] my-auto py-6 space-y-5">
        {/* Copy editorial */}
        <div className="space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/8 px-2.5 py-0.5 font-mono text-[11px] font-medium text-primary">
            <span>Geospatial Monitoring Platform</span>
          </div>
          <h2 className="text-2xl xl:text-[30px] font-semibold tracking-tight leading-[1.15]">
            <span className="bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text text-transparent">
              Precision census mapping,
            </span>{" "}
            <span className="text-muted-foreground font-normal">
              built for field clarity.
            </span>
          </h2>
          <p className="text-[13px] text-muted-foreground leading-relaxed max-w-[460px]">
            Explore regional layers, business coordinates, and household
            enumeration progress across Banyuwangi in one unified workspace.
          </p>
        </div>

        {/* ── Ilustrasi isometrik: tumpukan layer peta ── */}
        <div className="relative">
          <svg
            viewBox="0 0 540 316"
            role="img"
            aria-label="Ilustrasi isometrik tiga lapisan peta: batas wilayah, bangunan, dan titik"
            className="block w-full h-auto"
          >
            <defs>
              {/* Cahaya di bawah tumpukan */}
              <radialGradient id="ldiGlow" cx="50%" cy="50%" r="50%">
                <stop
                  offset="0%"
                  stopColor="var(--primary)"
                  stopOpacity="0.4"
                />
                <stop
                  offset="100%"
                  stopColor="var(--primary)"
                  stopOpacity="0"
                />
              </radialGradient>
              {/* Beam vertikal: redup di dasar, terang di tengah */}
              <linearGradient
                id="ldiBeam"
                gradientUnits="userSpaceOnUse"
                x1="240"
                y1="296"
                x2="240"
                y2="30"
              >
                <stop
                  offset="0%"
                  stopColor="var(--primary)"
                  stopOpacity="0.15"
                />
                <stop offset="45%" stopColor="var(--primary)" stopOpacity="1" />
                <stop
                  offset="100%"
                  stopColor="var(--primary)"
                  stopOpacity="0.25"
                />
              </linearGradient>
            </defs>

            {/* Glow dasar */}
            <ellipse cx="240" cy="290" rx="200" ry="26" fill="url(#ldiGlow)" />

            {/* Konektor vertikal antar lapisan */}
            <g
              className="stroke-primary/25"
              strokeWidth="1"
              strokeDasharray="2 4"
            >
              {(["left", "right", "bottom"] as const).map((corner) => {
                const pick = (cy: number): Point =>
                  corner === "left"
                    ? iso(cy, 0, 1)
                    : corner === "right"
                      ? iso(cy, 1, 0)
                      : iso(cy, 1, 1);
                const [x1, y1] = pick(LAYER_Y.boundary);
                const [x2, y2] = pick(LAYER_Y.buildings);
                const [x3, y3] = pick(LAYER_Y.points);
                return (
                  <g key={corner}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} />
                    <line x1={x2} y1={y2} x2={x3} y2={y3} />
                  </g>
                );
              })}
            </g>

            {/* Lapisan bawah: batas SLS */}
            <Plane
              cy={LAYER_Y.boundary}
              fillClass="fill-primary/[0.05]"
              strokeClass="stroke-primary/35"
            >
              <polygon
                points={boundaryPoints}
                className="fill-primary/10 stroke-primary/55"
                strokeWidth="1"
                strokeDasharray="3 3"
                strokeLinejoin="round"
              />
            </Plane>

            {/* Lapisan tengah: bangunan */}
            <Plane
              cy={LAYER_Y.buildings}
              fillClass="fill-primary/[0.06]"
              strokeClass="stroke-primary/40"
            >
              {BOXES.map((b) => (
                <Box key={`${b.u}-${b.v}`} cy={LAYER_Y.buildings} {...b} />
              ))}
            </Plane>

            {/* Lapisan atas: titik */}
            <Plane
              cy={LAYER_Y.points}
              fillClass="fill-primary/[0.08]"
              strokeClass={isActive ? "stroke-primary/75" : "stroke-primary/45"}
            >
              {PINS.map((p) => (
                <Pin
                  key={`${p.u}-${p.v}`}
                  cy={LAYER_Y.points}
                  fast={isActive}
                  {...p}
                />
              ))}
            </Plane>

            {/* Beam data vertikal: dasar → puncak, partikel mengalir ke atas */}
            <line
              x1="240"
              y1="296"
              x2="240"
              y2="30"
              className="stroke-primary/15"
              strokeWidth="1"
            />
            <line
              x1="240"
              y1="296"
              x2="240"
              y2="30"
              stroke="url(#ldiBeam)"
              strokeWidth="2.2"
              strokeDasharray="1.5 12"
              strokeLinecap="round"
              className={isActive ? "ldi-beam-fast" : "ldi-beam"}
            />
            <circle
              cx="240"
              cy="30"
              r="3.2"
              className="fill-primary stroke-background"
              strokeWidth="1.4"
            />

            {/* Label lapisan di sisi kanan */}
            {LAYER_LABELS.map((l) => {
              const [rx] = iso(l.cy, 1, 0);
              return (
                <g key={l.title}>
                  <line
                    x1={rx + 4}
                    y1={l.cy}
                    x2={rx + 22}
                    y2={l.cy}
                    className="stroke-border"
                    strokeWidth="1"
                  />
                  <text
                    x={rx + 28}
                    y={l.cy - 2}
                    fontSize="11"
                    fontWeight="500"
                    className="fill-foreground"
                  >
                    {l.title}
                  </text>
                  <text
                    x={rx + 28}
                    y={l.cy + 11}
                    fontSize="9"
                    className="fill-muted-foreground font-mono"
                  >
                    {l.sub}
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Kartu melayang kiri-atas: status auth (reaktif) */}
          <div className="ldi-float-a absolute left-0 top-0 w-[176px] rounded-lg border border-border/80 bg-background/85 dark:bg-zinc-950/85 backdrop-blur-md p-2.5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div
                className={`size-8 shrink-0 rounded-md border flex items-center justify-center transition-colors duration-300 ${telemetry.chipClass}`}
              >
                <TelemetryIcon className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold leading-none truncate">
                  {telemetry.label}
                </p>
                <p className="font-mono text-[10px] text-muted-foreground mt-1 leading-none truncate">
                  {telemetry.detail}
                </p>
              </div>
            </div>
          </div>

          {/* Kartu melayang kanan-bawah: wilayah aktif */}
          <div className="ldi-float-b absolute right-0 bottom-0 w-[168px] rounded-lg border border-border/80 bg-background/85 dark:bg-zinc-950/85 backdrop-blur-md p-2.5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <div className="size-8 shrink-0 rounded-md border border-primary/30 bg-primary/10 text-primary flex items-center justify-center">
                <MapPin className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold leading-none truncate">
                  3510 · Banyuwangi
                </p>
                <p className="font-mono text-[10px] text-muted-foreground mt-1 leading-none">
                  -8.2192, 114.3692
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Terminal log (reaktif) ── */}
        <div className="rounded-lg border border-border/80 bg-background/80 dark:bg-zinc-950/80 backdrop-blur-md overflow-hidden">
          <div className="flex items-center justify-between border-b border-border/70 bg-muted/30 dark:bg-zinc-900/50 px-3.5 py-2">
            <div className="flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-border" />
              <span className="size-2 rounded-full bg-border" />
              <span className="size-2 rounded-full bg-border" />
              <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                Tentoring.log
              </span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px] transition-colors duration-300 ${telemetry.chipClass}`}
            >
              <span className={`size-1.5 rounded-full ${telemetry.dotClass}`} />
              {telemetry.label}
            </span>
          </div>

          <div className="px-3.5 py-3 font-mono text-[11px] leading-[1.7] space-y-0.5">
            <div className="flex gap-2">
              <span className="text-muted-foreground/60">01</span>
              <span className="text-primary">✓</span>
              <span className="text-muted-foreground">
                Workspace loaded{" "}
                <span className="text-foreground">Region Code</span>
              </span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground/60">02</span>
              <span className="text-primary">✓</span>
              <span className="text-muted-foreground">
                policy{" "}
                <span className="text-foreground">Access rules active</span>
              </span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground/60">03</span>
              <span className="text-primary">›</span>
              <span className="text-foreground truncate">
                {telemetry.label.toLowerCase()}
                <span className="text-muted-foreground">
                  {" "}
                  · {telemetry.detail}
                </span>
                <span className="ldi-caret ml-0.5 text-primary">▍</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="relative z-10 flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-6">
          <Link
            to="/privacy-policy"
            className="hover:text-foreground transition-colors"
          >
            Privacy Policy
          </Link>
          <Link
            to="/terms-of-service"
            className="hover:text-foreground transition-colors"
          >
            Terms of Service
          </Link>
          <a
            href="https://wa.me/+6285237923152"
            target="_blank"
            rel="noreferrer"
            className="hover:text-foreground transition-colors"
          >
            Contact
          </a>
        </div>
        <span className="font-mono text-[11px] text-muted-foreground/70">
          Sensus Ekonomi 2026
        </span>
      </div>
    </div>
  );
};
