import { Compass, Crosshair, Layers, MapPin, Search } from "lucide-react";

const NUM = "font-mono tabular-nums";

export interface CategoryBreakdownItem {
  key: string;
  label: string;
  count: number;
  dotColor: string;
}

interface SearchIllustrationPanelProps {
  regionBreadcrumb: string[];
  totalLoaded: number;
  totalMatched: number;
  withCoordsCount: number;
  isLoading: boolean;
  hasSearchQuery: boolean;
  breakdown: CategoryBreakdownItem[];
}

export function SearchIllustrationPanel({
  regionBreadcrumb,
  totalLoaded,
  totalMatched,
  withCoordsCount,
  isLoading,
  hasSearchQuery,
  breakdown,
}: SearchIllustrationPanelProps) {
  const gpsPct =
    totalMatched > 0 ? Math.round((withCoordsCount / totalMatched) * 100) : 0;

  return (
    <aside className="rounded-xl border bg-card overflow-hidden">
      {/* ── Visual Vector Illustration: Isometric Layers (Kecamatan → Desa → SLS) ── */}
      <div className="relative border-b bg-gradient-to-b from-primary/[0.07] via-background/40 to-card p-5 overflow-hidden">
        {/* Background dot pattern (tetap seperti sebelumnya) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, hsl(var(--border)) 1px, transparent 0)",
            backgroundSize: "16px 16px",
          }}
        />

        {/* Keyframes lokal ilustrasi; otomatis mati kalau user pakai reduced motion */}
        <style>{`
          @keyframes sipFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
          @keyframes sipRipple { 0% { opacity: .55; transform: scale(.5); } 100% { opacity: 0; transform: scale(1.5); } }
          @keyframes sipBlink { 0%,100% { opacity: 1; } 50% { opacity: .35; } }
          @keyframes sipFlow { to { stroke-dashoffset: -14; } }
          .sip-float { animation: sipFloat 4s ease-in-out infinite; }
          .sip-ripple { animation: sipRipple 2.8s ease-out infinite; transform-box: fill-box; transform-origin: center; }
          .sip-blink { animation: sipBlink 3s ease-in-out infinite; }
          .sip-flow { animation: sipFlow 1.6s linear infinite; }
          @media (prefers-reduced-motion: reduce) {
            .sip-float, .sip-ripple, .sip-blink, .sip-flow { animation: none; }
          }
        `}</style>

        <div className="relative mx-auto max-w-[320px]">
          {/* text-primary supaya currentColor di dalam SVG mengikuti warna tema */}
          <svg
            viewBox="0 0 320 220"
            className="w-full h-auto text-primary"
            role="img"
            aria-label="Ilustrasi lapisan wilayah Kecamatan, Desa, dan SLS dengan penanda lokasi"
          >
            <defs>
              {/* Gradasi permukaan layer teratas: warna tema → hijau emerald */}
              <linearGradient id="sipTop" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity=".34" />
                <stop offset="1" stopColor="#34d399" stopOpacity=".16" />
              </linearGradient>
              {/* Gradasi garis tepi layer teratas */}
              <linearGradient id="sipEdge" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="currentColor" />
                <stop offset="1" stopColor="#34d399" />
              </linearGradient>
              {/* Gradasi pin */}
              <linearGradient id="sipPin" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#34d399" />
                <stop offset="1" stopColor="currentColor" />
              </linearGradient>
              {/* Cahaya lembut di belakang layer */}
              <radialGradient id="sipGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0" stopColor="currentColor" stopOpacity=".28" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Glow besar di belakang tumpukan layer */}
            <ellipse cx="160" cy="120" rx="150" ry="90" fill="url(#sipGlow)" />

            {/* ── Layer 1 (bawah): Kecamatan ── */}
            <g>
              {/* Sisi tebal kiri & kanan memberi kesan 3D */}
              <polygon
                points="80,165 160,205 160,213 80,173"
                className="fill-muted"
              />
              <polygon
                points="240,165 160,205 160,213 240,173"
                className="fill-muted-foreground/20"
              />
              {/* Permukaan rhombus (isometrik 2:1) */}
              <polygon
                points="160,125 240,165 160,205 80,165"
                className="fill-background/85 stroke-border"
                strokeWidth="1.2"
              />
            </g>

            {/* ── Layer 2 (tengah): Desa ── */}
            <g>
              <polygon
                points="80,135 160,175 160,183 80,143"
                className="fill-muted"
              />
              <polygon
                points="240,135 160,175 160,183 240,143"
                className="fill-muted-foreground/20"
              />
              <polygon
                points="160,95 240,135 160,175 80,135"
                className="fill-background/85 stroke-border"
                strokeWidth="1.2"
              />
            </g>

            {/* ── Layer 3 (atas): SLS, ini yang aktif ── */}
            <g>
              <polygon
                points="80,105 160,145 160,153 80,113"
                className="fill-primary/25"
              />
              <polygon
                points="240,105 160,145 160,153 240,113"
                className="fill-primary/15"
              />
              <polygon
                points="160,65 240,105 160,145 80,105"
                fill="url(#sipTop)"
                stroke="url(#sipEdge)"
                strokeWidth="1.6"
              />
              {/* Grid isometrik tipis di dalam layer (sejajar sisi rhombus) */}
              <g stroke="currentColor" strokeOpacity=".22" strokeWidth=".8">
                <line x1="106.7" y1="91.7" x2="186.7" y2="131.7" />
                <line x1="133.3" y1="78.3" x2="213.3" y2="118.3" />
                <line x1="106.7" y1="118.3" x2="186.7" y2="78.3" />
                <line x1="133.3" y1="131.7" x2="213.3" y2="91.7" />
              </g>
            </g>

            {/* Garis alur dari pin turun menembus layer (menandakan filter berjenjang) */}
            <line
              x1="160"
              y1="108"
              x2="160"
              y2="186"
              stroke="url(#sipEdge)"
              strokeWidth="1.2"
              strokeDasharray="3 4"
              strokeLinecap="round"
              className="sip-flow"
              opacity=".7"
            />

            {/* Titik entitas per kategori di atas layer SLS */}
            <g>
              <circle
                cx="130"
                cy="100"
                r="3.2"
                className="fill-amber-500 stroke-card sip-blink"
                strokeWidth="1.2"
              />
              <circle
                cx="190"
                cy="105"
                r="3.2"
                className="fill-emerald-500 stroke-card sip-blink"
                strokeWidth="1.2"
                style={{ animationDelay: ".6s" }}
              />
              <circle
                cx="150"
                cy="122"
                r="3.2"
                className="fill-blue-500 stroke-card sip-blink"
                strokeWidth="1.2"
                style={{ animationDelay: "1.2s" }}
              />
              <circle
                cx="178"
                cy="120"
                r="3.2"
                className="fill-violet-500 stroke-card sip-blink"
                strokeWidth="1.2"
                style={{ animationDelay: "1.8s" }}
              />
              <circle
                cx="168"
                cy="86"
                r="3.2"
                className="fill-pink-500 stroke-card sip-blink"
                strokeWidth="1.2"
                style={{ animationDelay: "2.4s" }}
              />
            </g>

            {/* Riak di dasar pin (lingkaran isometrik = ellipse 2:1) */}
            <g transform="translate(160 105)">
              <ellipse
                className="sip-ripple"
                rx="30"
                ry="15"
                fill="none"
                stroke="#34d399"
                strokeWidth="1.2"
              />
              <ellipse rx="12" ry="6" className="fill-primary/25" />
            </g>

            {/* Pin utama melayang: g luar pakai transform atribut, g dalam pakai animasi CSS */}
            <g transform="translate(160 100)">
              <g className="sip-float">
                <path
                  d="M0 0 C-12 -12 -14 -20 -14 -26 A14 14 0 0 1 14 -26 C14 -20 12 -12 0 0 Z"
                  fill="url(#sipPin)"
                  className="stroke-card"
                  strokeWidth="1.6"
                />
                <circle cy="-26" r="5" className="fill-card" />
              </g>
            </g>

            {/* Label hierarki di sisi kanan: garis penunjuk + teks */}
            <g className="fill-muted-foreground" fontSize="8" fontWeight="500">
              <g className="stroke-border" strokeWidth="1">
                <line x1="242" y1="105" x2="252" y2="105" />
                <line x1="242" y1="135" x2="252" y2="135" />
                <line x1="242" y1="165" x2="252" y2="165" />
              </g>
              <text x="256" y="108" className="fill-primary" fontWeight="600">
                SLS
              </text>
              <text x="256" y="138">
                Desa
              </text>
              <text x="256" y="168">
                Kec.
              </text>
            </g>

            {/* Badge koordinat melayang (kanan atas), dengan garis penghubung ke pin */}
            <line
              x1="204"
              y1="46"
              x2="172"
              y2="66"
              className="stroke-border"
              strokeWidth="1"
              strokeDasharray="2 3"
            />
            <g transform="translate(196 26)">
              <rect
                width="112"
                height="20"
                rx="10"
                className="fill-card/95 stroke-border"
                strokeWidth="1"
              />
              <circle cx="11" cy="10" r="3" className="fill-emerald-500" />
              <text
                x="20"
                y="13.2"
                className="fill-foreground font-mono"
                fontSize="8.5"
              >
                -8.2192, 114.3691
              </text>
            </g>

            {/* Percikan kecil sebagai aksen halus */}
            <g className="fill-primary/40">
              <circle cx="46" cy="64" r="1.6" />
              <circle cx="70" cy="42" r="1.1" />
              <circle cx="38" cy="150" r="1.3" />
              <circle cx="286" cy="196" r="1.4" />
            </g>
          </svg>
        </div>

        {/* Caption Ilustrasi */}
        <div className="relative mt-4 text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border bg-background/85 px-2.5 py-0.5 text-[10px] font-medium text-primary">
            <Compass className="w-3 h-3" />
            {hasSearchQuery
              ? "Pencarian presisi aktif"
              : "Eksplorasi entitas spasial"}
          </div>
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            Temukan Titik Usaha, KK &amp; Bangunan
          </h2>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Gunakan filter berjenjang hingga tingkat{" "}
            <span className="text-foreground font-medium">
              Desa, Dusun, dan RT/RW
            </span>{" "}
            agar nama usaha yang sama tidak tertukar antar wilayah.
          </p>
        </div>
      </div>

      {/* ── Ringkasan Cakupan & Statistik Filter Aktif ── */}
      <div className="p-4 space-y-4">
        {/* Cakupan Wilayah Aktif */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-muted-foreground flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-primary" />
              Cakupan wilayah aktif
            </span>
            <span className={`${NUM} text-[10px] text-muted-foreground`}>
              {isLoading
                ? "Memuat..."
                : `${totalLoaded.toLocaleString()} termuat`}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {regionBreadcrumb.map((part, idx) => (
              <span
                key={`${part}-${idx}`}
                className={`inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-medium ${
                  idx === regionBreadcrumb.length - 1
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "bg-muted/40 text-muted-foreground"
                }`}
              >
                {part}
              </span>
            ))}
          </div>
        </div>

        {/* Ringkasan Hasil & Koordinat */}
        <div className="grid grid-cols-2 gap-px bg-border border rounded-lg overflow-hidden">
          <div className="bg-background p-3">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Cocok Filter</span>
              <Search className="w-3 h-3 text-primary" />
            </div>
            <div
              className={`${NUM} mt-1 text-lg font-semibold text-foreground`}
            >
              {totalMatched.toLocaleString()}
            </div>
          </div>
          <div className="bg-background p-3">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span>Ada Titik GPS</span>
              <Crosshair className="w-3 h-3 text-emerald-500" />
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className={`${NUM} text-lg font-semibold text-foreground`}>
                {withCoordsCount.toLocaleString()}
              </span>
              <span className={`${NUM} text-[10px] text-muted-foreground`}>
                ({gpsPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Sebaran per Kategori */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
            <Layers className="w-3.5 h-3.5 text-primary" />
            Rincian kategori hasil
          </div>
          <div className="space-y-1.5">
            {breakdown.map((item) => {
              const pct =
                totalMatched > 0
                  ? Math.round((item.count / totalMatched) * 100)
                  : 0;
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span
                        className={`h-2 w-2 rounded-full ${item.dotColor}`}
                      />
                      {item.label}
                    </span>
                    <span className={`${NUM} font-medium text-foreground`}>
                      {item.count.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary/70 transition-[width] duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
