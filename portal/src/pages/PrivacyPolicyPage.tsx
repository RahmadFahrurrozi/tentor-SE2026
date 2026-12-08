import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Database,
  FileText,
  Lock,
  ShieldCheck,
  Target,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

/* ────────────────────────────── Types ────────────────────────────── */

interface PolicySection {
  id: string;
  title: string;
  body: string;
  icon: LucideIcon;
  /** Poin penting: ditampilkan sebagai callout biru */
  highlight?: boolean;
}

/* ────────────────────────────── Data ────────────────────────────── */

const SECTIONS: PolicySection[] = [
  {
    id: "pengumpulan-data",
    title: "Pengumpulan data informasi",
    icon: Database,
    body: "Sistem mengumpulkan data yang diperlukan untuk mendukung pelaksanaan Sensus Ekonomi 2026, meliputi informasi identitas dan kewenangan Petugas, serta data geospasial wilayah penugasan yang bersifat internal dan rahasia institusi.",
  },
  {
    id: "penggunaan-data",
    title: "Penggunaan data",
    icon: Target,
    body: "Semua data yang dikumpulkan digunakan semata-mata untuk keperluan visualisasi dan monitoring Sensus Ekonomi 2026. Data identitas Petugas digunakan untuk memastikan setiap pengguna hanya dapat mengakses wilayah penugasan yang sesuai dengan wewenangnya.",
  },
  {
    id: "keamanan-data",
    title: "Keamanan data (security)",
    icon: Lock,
    body: "Sistem menerapkan standar keamanan tingkat industri untuk memastikan seluruh data terlindungi. Setiap akses ke sistem diautentikasi secara ketat, dan seluruh perpindahan data dilindungi oleh mekanisme enkripsi dan validasi sesi yang aman.",
  },
  {
    id: "zero-external-sharing",
    title: "Zero external sharing",
    icon: ShieldCheck,
    highlight: true,
    body: "Keseluruhan dataset instrumen dan relasi koordinat sistem adalah rahasia institusi BPS Banyuwangi. Kami tidak memperdagangkan, menjual, atau mendistribusikan metadata internal wilayah kepada entitas luar. Publikasi data hanya dilakukan apabila memenuhi standar rilis makro Sensus yang berlaku.",
  },
];

// Angka pakai font mono + tabular-nums
const NUM = "font-mono tabular-nums";

/* ────────────────────────────── Page ────────────────────────────── */

export default function PrivacyPolicyPage() {
  const currentYear = new Date().getFullYear();
  const [activeId, setActiveId] = useState<string>(SECTIONS[0].id);

  // Tandai bagian yang sedang terlihat di daftar isi (sidebar)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const scrollTo = (id: string): void => {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveId(id);
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex flex-col selection:bg-primary selection:text-primary-foreground">
      {/* ── Header tipis dengan breadcrumb ── */}
      <header className="sticky top-0 z-40 w-full border-b bg-background/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 md:px-8 h-12 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/login"
              aria-label="Kembali ke halaman login"
              className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <FileText className="w-4 h-4 text-primary shrink-0" />
              <span className="hidden sm:inline text-muted-foreground truncate">
                BPS Kabupaten Banyuwangi
              </span>
              <span className="hidden sm:inline text-border">/</span>
              <span className="font-medium truncate">Privacy policy</span>
            </div>
          </div>
        </div>
      </header>

      <div className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 grid grid-cols-1 lg:grid-cols-[232px_1fr] gap-x-12">
        {/* ── Sidebar: daftar isi (desktop) ── */}
        <aside className="hidden lg:block lg:sticky lg:top-12 lg:h-[calc(100vh-3rem)] lg:overflow-y-auto py-8 border-r pr-6">
          <p className="text-xs font-medium text-muted-foreground mb-3 px-2">
            Di halaman ini
          </p>
          <nav aria-label="Daftar isi" className="flex flex-col gap-1">
            {SECTIONS.map((s, i) => {
              const isActive = s.id === activeId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => scrollTo(s.id)}
                  aria-current={isActive ? "true" : undefined}
                  className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                    isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  }`}
                >
                  <span
                    className={`${NUM} flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[10px] ${
                      isActive
                        ? "border-primary/40 bg-primary text-primary-foreground"
                        : "border-border bg-background"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span>{s.title}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* ── Konten ── */}
        <main className="min-w-0 py-8 lg:py-10 max-w-3xl">
          {/* Judul halaman */}
          <div className="space-y-3 pb-6 border-b">
            <span className="inline-flex items-center gap-1.5 rounded-md border bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary">
              <FileText className="w-3 h-3" /> Dokumen hukum
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Privacy policy
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Kebijakan ini menjelaskan bagaimana data dikumpulkan, digunakan,
              dan dilindungi dalam sistem pemetaan Sensus Ekonomi 2026, BPS
              Kabupaten Banyuwangi.
            </p>
          </div>

          {/* Bagian-bagian kebijakan */}
          <div className="divide-y">
            {SECTIONS.map((s, i) => (
              <section
                key={s.id}
                id={s.id}
                className="scroll-mt-20 py-8 first:pt-8"
              >
                {s.highlight ? (
                  // Poin penting: callout biru
                  <div className="rounded-lg border border-primary/25 bg-primary/5 p-5">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="h-8 w-8 shrink-0 rounded-md border border-primary/30 bg-background text-primary flex items-center justify-center">
                        <s.icon className="w-4 h-4" />
                      </div>
                      <div>
                        <span className={`${NUM} text-[11px] text-primary`}>
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <h2 className="text-base font-semibold tracking-tight leading-tight">
                          {s.title}
                        </h2>
                      </div>
                    </div>
                    <p className="text-sm text-foreground/80 leading-relaxed">
                      {s.body}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="h-8 w-8 shrink-0 rounded-md border bg-primary/5 text-primary flex items-center justify-center">
                        <s.icon className="w-4 h-4" />
                      </div>
                      <div>
                        <span
                          className={`${NUM} text-[11px] text-muted-foreground`}
                        >
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <h2 className="text-base font-semibold tracking-tight leading-tight">
                          {s.title}
                        </h2>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {s.body}
                    </p>
                  </>
                )}
              </section>
            ))}
          </div>

          {/* Footer */}
          <footer className="mt-8 pt-6 border-t flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-muted-foreground">
            <p>Badan Pusat Statistik Kabupaten Banyuwangi © {currentYear}.</p>
            <div className="flex items-center gap-2">
              <span className="rounded-md border bg-muted/40 px-2 py-1 text-[11px] font-medium">
                Internal only
              </span>
              <span className="rounded-md border bg-muted/40 px-2 py-1 text-[11px] font-medium">
                SE2026
              </span>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
