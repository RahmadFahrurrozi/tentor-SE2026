import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ClipboardCheck,
  FileArchive,
  ShieldCheck,
  UserX,
  X,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router-dom";

/* ────────────────────────────── Types ────────────────────────────── */

interface TermsSection {
  id: string;
  title: string;
  icon: LucideIcon;
  /** Paragraf utama (boleh berisi <strong> / <em>) */
  intro: React.ReactNode;
  /** Daftar larangan (opsional), ditampilkan sebagai baris dengan ikon silang */
  prohibitions?: string[];
}

/* ────────────────────────────── Data ────────────────────────────── */

const SECTIONS: TermsSection[] = [
  {
    id: "peruntukan-akses",
    title: "Peruntukan sistem & akses",
    icon: ShieldCheck,
    intro: (
      <>
        Sistem ini bersifat{" "}
        <strong className="text-foreground">Tertutup (Internal)</strong> dan
        dibuat eksklusif hanya untuk kepentingan pendataan statistik geografis
        di bawah naungan BPS Kabupaten Banyuwangi. Anda dilarang keras untuk:
      </>
    ),
    prohibitions: [
      "Memberikan, menyewakan, atau menyebarluaskan akses kredensial (Email, Password, atau tautan sesi) Anda kepada pihak luar atau publik.",
      "Bekerja menggunakan akun petugas lain yang region/wilayah kerjanya berbeda.",
      "Meretas, mem-bypass filter pembagian wilayah, atau memanipulasi sesi autentikasi demi mengambil data di luar hak wilayah Anda.",
    ],
  },
  {
    id: "tanggung-jawab-data",
    title: "Tanggung jawab data (ground truth)",
    icon: ClipboardCheck,
    intro: (
      <>
        User yang ditugaskan (PPL / PML) berkewajiban untuk mensurvei dan
        melaporkan data spesifik (Titik Usaha, Bangunan, Rumah Tangga) beserta
        keakuratannya yang sesuai dengan aktual lapangan (<em>Ground Truth</em>
        ). Segala ketidaksesuaian/kesalahan input yang disengaja atas entitas
        spasial dapat merugikan ketepatan data instansi di SE2026.
      </>
    ),
  },
  {
    id: "penghentian-akses",
    title: "Penghentian akses",
    icon: UserX,
    intro: (
      <>
        Pihak Administrator TENTORING_SE2026 berhak penuh untuk mencabut akses,
        memberlakukan <em>logout paksa</em>, atau menonaktifkan akun Anda
        sewaktu-waktu tanpa pemberitahuan jika terindikasi mendistribusikan data
        tanpa izin atau peretasan kredensial.
      </>
    ),
  },
];

// Angka pakai font mono + tabular-nums
const NUM = "font-mono tabular-nums";

/* ────────────────────────────── Page ────────────────────────────── */

export default function TermsOfServicePage() {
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
              <FileArchive className="w-4 h-4 text-primary shrink-0" />
              <span className="hidden sm:inline text-muted-foreground truncate">
                BPS Kabupaten Banyuwangi
              </span>
              <span className="hidden sm:inline text-border">/</span>
              <span className="font-medium truncate">Terms of service</span>
            </div>
          </div>

          <img src="/logo.svg" alt="Logo BPS" className="h-7 shrink-0" />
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
              <FileArchive className="w-3 h-3" /> Dokumen hukum
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              Terms of service
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Sistem Monitoring Bangunan Usaha Kabupaten Banyuwangi (SE2026).
              Segala ketentuan di bawah ini mengikat secara profesional bagi
              seluruh pemangku kepentingan BPS.
            </p>
          </div>

          {/* Bagian-bagian ketentuan */}
          <div className="divide-y">
            {SECTIONS.map((s, i) => (
              <section
                key={s.id}
                id={s.id}
                className="scroll-mt-20 py-8 first:pt-8"
              >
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
                  {s.intro}
                </p>

                {/* Daftar larangan: baris berhairline dengan ikon silang merah (penanda larangan) */}
                {s.prohibitions && (
                  <ul className="mt-4 rounded-lg border divide-y overflow-hidden bg-background">
                    {s.prohibitions.map((rule) => (
                      <li
                        key={rule}
                        className="flex items-start gap-3 p-4 hover:bg-muted/30 transition-colors"
                      >
                        <span className="mt-0.5 h-5 w-5 shrink-0 rounded border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center">
                          <X className="w-3 h-3" />
                        </span>
                        <span className="text-[13px] text-muted-foreground leading-relaxed">
                          {rule}
                        </span>
                      </li>
                    ))}
                  </ul>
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
