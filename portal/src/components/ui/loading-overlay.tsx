import { useEffect, useState, type CSSProperties } from "react";

/* ────────────────────────────── Types ────────────────────────────── */

interface LoadingOverlayProps {
  isVisible: boolean;
  message?: string;
  minDisplayTime?: number;
}

interface Dot {
  /** Posisi awal (menyebar) */
  x: number;
  y: number;
  /** Selisih menuju posisi gerombol. Null = titik noise yang hanya melayang */
  dx: number | null;
  dy: number | null;
  r: number;
  delay: string;
  floatClass: string;
}

interface Cluster {
  x: number;
  y: number;
}

/* ────────────────────────────── Data ilustrasi ────────────────────────────── */

const VIEW_W = 320;
const VIEW_H = 200;

// Pusat tiga gerombol
const CLUSTERS: Cluster[] = [
  { x: 92, y: 78 },
  { x: 214, y: 62 },
  { x: 196, y: 142 },
];

const POINTS_PER_CLUSTER = 11;
const NOISE_POINTS = 12;

// Generator acak deterministik (seed tetap) supaya posisi titik stabil di tiap render
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bangun daftar titik: titik gerombol (menyebar lalu menyatu) + titik noise (hanya melayang)
function buildDots(): Dot[] {
  const rand = mulberry32(3510);
  const dots: Dot[] = [];

  CLUSTERS.forEach((c) => {
    for (let i = 0; i < POINTS_PER_CLUSTER; i++) {
      const x = 16 + rand() * (VIEW_W - 32);
      const y = 16 + rand() * (VIEW_H - 32);

      // Target di sekitar pusat gerombol (sebaran melingkar)
      const angle = rand() * Math.PI * 2;
      const radius = Math.sqrt(rand()) * 17;
      const tx = c.x + Math.cos(angle) * radius;
      const ty = c.y + Math.sin(angle) * radius;

      dots.push({
        x,
        y,
        dx: tx - x,
        dy: ty - y,
        r: 1.8 + rand() * 1.4,
        delay: `${(rand() * 0.45).toFixed(2)}s`,
        floatClass: "",
      });
    }
  });

  for (let i = 0; i < NOISE_POINTS; i++) {
    dots.push({
      x: 16 + rand() * (VIEW_W - 32),
      y: 16 + rand() * (VIEW_H - 32),
      dx: null,
      dy: null,
      r: 1.4 + rand() * 1.1,
      delay: `${(rand() * 2).toFixed(2)}s`,
      floatClass: i % 2 === 0 ? "lo-float-a" : "lo-float-b",
    });
  }

  return dots;
}

const DOTS: Dot[] = buildDots();

// Koordinat contoh yang "bergoyang" pelan mengikuti tick
const BASE_LAT = -8.2192;
const BASE_LNG = 114.3692;

/* ────────────────────────────── Component ────────────────────────────── */

export function LoadingOverlay({
  isVisible,
  message = "Loading",
  minDisplayTime = 300,
}: LoadingOverlayProps) {
  const [lingering, setLingering] = useState(false);
  const [tick, setTick] = useState(0);
  const show = isVisible || lingering;

  // Tahan overlay minimal `minDisplayTime` ms supaya tidak berkedip
  useEffect(() => {
    if (isVisible) {
      const showTimer = setTimeout(() => setLingering(true), 0);
      return () => clearTimeout(showTimer);
    }
    const hideTimer = setTimeout(() => setLingering(false), minDisplayTime);
    return () => clearTimeout(hideTimer);
  }, [isVisible, minDisplayTime]);

  // Satu detak untuk titik-titik teks dan koordinat
  useEffect(() => {
    if (!show) return;

    const interval = setInterval(() => {
      setTick((prev) => prev + 1);
    }, 400);

    return () => clearInterval(interval);
  }, [show]);

  if (!show) return null;

  const dots = ".".repeat(tick % 4);
  const lat = (BASE_LAT + Math.sin(tick * 0.9) * 0.0009).toFixed(4);
  const lng = (BASE_LNG + Math.cos(tick * 0.7) * 0.0009).toFixed(4);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={isVisible}
      className="lo-fade fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm"
    >
      {/* Keyframes lokal (dimatikan saat prefers-reduced-motion) */}
      <style>{`
        @keyframes loFade { from { opacity: 0; } to { opacity: 1; } }

        /* Titik menyebar → menyatu ke gerombol → menyebar lagi (siklus 4.2s) */
        @keyframes loMerge {
          0%, 10%  { transform: translate(0, 0); }
          42%, 72% { transform: translate(var(--dx), var(--dy)); }
          100%     { transform: translate(0, 0); }
        }

        /* Titik berubah putih → biru saat sudah menjadi gerombol */
        @keyframes loTint {
          0%, 25%  { opacity: 0; }
          42%, 72% { opacity: 1; }
          92%, 100% { opacity: 0; }
        }

        /* Lingkaran penanda gerombol muncul saat titik menyatu */
        @keyframes loHull {
          0%, 30%   { opacity: 0; transform: scale(0.5); }
          46%, 70%  { opacity: 1; transform: scale(1); }
          88%, 100% { opacity: 0; transform: scale(1.15); }
        }

        @keyframes loFloatA {
          0%, 100% { transform: translate(0, 0); }
          50%      { transform: translate(3px, -4px); }
        }
        @keyframes loFloatB {
          0%, 100% { transform: translate(0, 0); }
          50%      { transform: translate(-4px, 3px); }
        }

        @keyframes loBar {
          0%   { transform: translateX(-110%); }
          100% { transform: translateX(310%); }
        }

        .lo-fade { animation: loFade 0.2s ease-out; }
        .lo-merge { animation: loMerge 4.2s ease-in-out infinite; }
        .lo-tint { animation: loTint 4.2s ease-in-out infinite; }
        .lo-hull {
          transform-box: fill-box;
          transform-origin: center;
          animation: loHull 4.2s ease-in-out infinite;
          animation-delay: 0.1s;
        }
        .lo-float-a { animation: loFloatA 5s ease-in-out infinite; }
        .lo-float-b { animation: loFloatB 6s ease-in-out infinite; }
        .lo-bar { animation: loBar 1.3s ease-in-out infinite; }

        /* Gerak dikurangi: tampilkan keadaan akhir (sudah menjadi gerombol) tanpa animasi */
        @media (prefers-reduced-motion: reduce) {
          .lo-fade, .lo-merge, .lo-tint, .lo-hull,
          .lo-float-a, .lo-float-b, .lo-bar { animation: none; }
          .lo-merge { transform: translate(var(--dx), var(--dy)); }
          .lo-tint, .lo-hull { opacity: 1; }
        }
      `}</style>

      {/* Ilustrasi: titik menyatu jadi gerombol */}
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        aria-hidden="true"
        className="block h-auto w-[340px] max-w-[85vw]"
      >
        {/* Lingkaran penanda gerombol */}
        {CLUSTERS.map((c) => (
          <circle
            key={`hull-${c.x}-${c.y}`}
            cx={c.x}
            cy={c.y}
            r="27"
            className="lo-hull fill-primary/10 stroke-primary/60"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
        ))}

        {/* Titik: putih redup, menjadi biru saat bergerombol */}
        {DOTS.map((d, i) => {
          const clustered = d.dx !== null && d.dy !== null;

          if (!clustered) {
            // Titik noise: hanya melayang pelan
            return (
              <circle
                key={`dot-${i}`}
                cx={d.x}
                cy={d.y}
                r={d.r}
                className={`fill-white/35 ${d.floatClass}`}
                style={{ animationDelay: `-${d.delay}` }}
              />
            );
          }

          const style = {
            "--dx": `${d.dx}px`,
            "--dy": `${d.dy}px`,
            animationDelay: d.delay,
          } as CSSProperties;

          return (
            <g key={`dot-${i}`} className="lo-merge" style={style}>
              <circle cx={d.x} cy={d.y} r={d.r} className="fill-white/60" />
              <circle
                cx={d.x}
                cy={d.y}
                r={d.r}
                className="lo-tint fill-primary"
                style={{ animationDelay: d.delay }}
              />
            </g>
          );
        })}
      </svg>

      {/* Teks status (mono) dengan titik berjalan */}
      <div className="mt-6 flex items-center gap-2 font-mono text-[13px] text-white/90">
        <span className="text-primary">›</span>
        <span>
          {message}
          <span className="inline-block w-4 text-left text-white/50">
            {dots}
          </span>
        </span>
      </div>

      {/* Koordinat yang bergoyang pelan (kesan peta) */}
      <div className="mt-2 font-mono text-[11px] tabular-nums text-white/40">
        lat {lat} · lng {lng}
      </div>

      {/* Progress indeterminate: garis tipis lurus, tanpa ujung membulat */}
      <div className="relative mt-5 h-[2px] w-48 overflow-hidden bg-white/15">
        <div className="lo-bar absolute inset-y-0 left-0 w-1/3 bg-primary" />
      </div>
    </div>
  );
}
