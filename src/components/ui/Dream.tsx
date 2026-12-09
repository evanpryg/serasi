/**
 * Komponen "dreamy" bersama untuk redesign pastel gen-Z:
 * - TextReveal: judul yang muncul per kata (blur + naik), sekali saat tampil.
 * - ImageSlot: tempat foto/banner yang bisa diganti pemilik (public/images/slots/<name>.webp),
 *   dengan cadangan ilustrasi pastel bila file belum ada.
 * - PageHero: banner melengkung per halaman (judul, kalimat, aksi, angka, ilustrasi).
 * - StarterTemplate: pengganti keadaan kosong — pratinjau isi contoh + "Pakai template".
 * - Section, ArchFrame, StatPill, IconBlob, BentoCard: bahan tata letak editorial.
 */
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { Sera, type SeraMood } from "@/components/brand/Sera";
import { cn } from "@/lib/cn";
import type { Tone } from "@/components/layout/nav";

export type { Tone };

// ---------------------------------------------------------------------------
// Teks
// ---------------------------------------------------------------------------

/**
 * Judul halaman. Dulu muncul per kata; di layar kerja judul langsung tampil (tanpa animasi masuk)
 * dan `accent` hanya disambung sebagai kata biasa (satu gaya, satu warna).
 */
export function TextReveal({
  text,
  accent,
  as: Tag = "h1",
  className,
}: {
  text: string;
  accent?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  /** Tidak dipakai lagi (dipertahankan agar pemanggil lama tetap valid). */
  delay?: number;
}) {
  return <Tag className={className}>{[text, accent].filter(Boolean).join(" ")}</Tag>;
}

// ---------------------------------------------------------------------------
// Gambar
// ---------------------------------------------------------------------------

/**
 * Slot gambar yang bisa diisi pemilik tanpa mengubah kode: taruh file di
 * `public/images/slots/<name>.webp`. Bila belum ada, tampil latar kertas bernada + ornamen
 * garis emas (dan mutiara Sera kecil) — terlihat disengaja, bukan rusak.
 */
export function ImageSlot({
  name,
  alt,
  className,
  imgClassName,
  tone = "lilac",
  mood = "happy",
  showSera = true,
}: {
  name: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  tone?: Tone;
  mood?: SeraMood;
  showSera?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // cn tidak menggabungkan kelas Tailwind yang bentrok: jangan pasang `relative` bila pemanggil memberi posisi sendiri.
  const positioned = /(^|\s)(absolute|fixed|sticky)(\s|$)/.test(
    className ?? "",
  );
  return (
    <div
      className={cn(
        !positioned && "relative",
        "overflow-hidden",
        `tone-${tone}`,
        className,
      )}
    >
      {/* cadangan selalu di bawah, jadi tidak ada kedip kosong saat foto dimuat */}
      <div className="dream-mesh absolute inset-0" aria-hidden>
        <Ornament className="absolute left-1/2 top-1/2 h-[78%] max-h-72 -translate-x-1/2 -translate-y-1/2 text-gold/45" />
        {showSera && (failed || !loaded) && (
          <div className="absolute inset-0 flex items-center justify-center">
            <Sera mood={mood} size={64} face={false} />
          </div>
        )}
      </div>
      {!failed && (
        <img
          src={`/images/slots/${name}.webp`}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            "absolute inset-0 size-full object-cover transition-[opacity,transform] duration-1000 ease-out-soft",
            loaded ? "scale-100 opacity-100" : "scale-105 opacity-0",
            imgClassName,
          )}
        />
      )}
    </div>
  );
}

/** Ornamen garis halus: lengkung gapura ganda dengan kerlip di puncak (motif undangan). */
export function Ornament({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 100 140"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="0.9"
      preserveAspectRatio="xMidYMid meet"
    >
      <path d="M12 138 V58 A38 38 0 0 1 88 58 V138" />
      <path d="M20 138 V60 A30 30 0 0 1 80 60 V138" strokeOpacity="0.6" />
      <path d="M50 6 Q 51.2 10.8 56 12 Q 51.2 13.2 50 18 Q 48.8 13.2 44 12 Q 48.8 10.8 50 6 Z" fill="currentColor" stroke="none" />
      <path d="M30 128 q 6 -10 0 -20 M30 118 q 5 -2 8 -7 M30 120 q -5 -2 -8 -7" strokeOpacity="0.7" />
      <path d="M70 128 q -6 -10 0 -20 M70 118 q -5 -2 -8 -7 M70 120 q 5 -2 8 -7" strokeOpacity="0.7" />
    </svg>
  );
}

/** Bingkai foto berbentuk gapura (arch) dengan garis emas tipis di luarnya. */
export function ArchFrame({
  slot,
  alt = "",
  tone = "lilac",
  mood = "happy",
  className,
  children,
}: {
  slot?: string;
  alt?: string;
  tone?: Tone;
  mood?: SeraMood;
  className?: string;
  /** Isi pengganti foto (mis. maskot). */
  children?: ReactNode;
}) {
  return (
    <div className={cn("relative", className)}>
      <div
        aria-hidden
        className="absolute -inset-2 rounded-t-full rounded-b-[1.25rem] border border-gold/45"
      />
      {slot ? (
        <ImageSlot
          name={slot}
          alt={alt}
          tone={tone}
          mood={mood}
          className="absolute inset-0 rounded-t-full rounded-b-2xl shadow-card"
        />
      ) : (
        <div
          className={cn(
            "dream-mesh absolute inset-0 flex items-center justify-center overflow-hidden rounded-t-full rounded-b-2xl",
            `tone-${tone}`,
          )}
        >
          <Ornament className="absolute inset-x-6 bottom-0 top-8 text-gold/35" />
          <div className="relative">{children}</div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Banner halaman
// ---------------------------------------------------------------------------

/**
 * Kepala halaman layar kerja: judul (h1) + satu kalimat di kiri, tombol aksi di kanan, lalu
 * (bila ada) panel ringkasan berisi angka utama. Tanpa ilustrasi, tanpa eyebrow, tanpa animasi masuk.
 * Prop `eyebrow`, `slot`, `mood`, `tone` dipertahankan agar halaman lama tetap valid, tapi tidak ditampilkan.
 */
export function PageHero({
  title,
  accent,
  description,
  actions,
  children,
  aside,
  className,
}: {
  title: string;
  accent?: string;
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Isi panel ringkasan di bawah judul (angka utama, statistik, progress). */
  children?: ReactNode;
  /** Visual data di sisi kanan panel ringkasan (mis. cincin target). */
  aside?: ReactNode;
  tone?: Tone;
  slot?: string;
  mood?: SeraMood;
  className?: string;
}) {
  const hasPanel = Boolean(children || aside);
  return (
    <header className={cn("space-y-4 lg:space-y-5", className)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h1 className="font-display text-page text-ink lg:text-page-lg">
            {[title, accent].filter(Boolean).join(" ")}
          </h1>
          {description && (
            <p className="mt-1 max-w-2xl text-meta text-ink-muted lg:text-sm">
              {description}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {hasPanel && (
        <div
          className={cn(
            "rounded-card border border-border bg-surface p-4 lg:p-5",
            Boolean(aside && children) &&
              "grid grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_auto]",
          )}
        >
          {children && <div className="min-w-0">{children}</div>}
          {aside && <div className="justify-self-center">{aside}</div>}
        </div>
      )}
    </header>
  );
}

/**
 * Bagian halaman sebagai panel kerja: kepala (judul + keterangan + aksi) dipisah garis 1px,
 * isi di bawahnya. Satu tingkat wadah saja.
 */
export function Section({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
  flush = false,
  id,
}: {
  title: ReactNode;
  /** Tidak ditampilkan lagi (label kecil di atas judul). */
  eyebrow?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  /** Isi tanpa padding (tabel/daftar yang barisnya mengatur padding sendiri). */
  flush?: boolean;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "min-w-0 scroll-mt-20 rounded-card border border-border bg-surface",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 lg:px-5">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-snug text-ink">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-meta text-ink-muted">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn(!flush && "px-4 py-3 lg:px-5 lg:py-4", bodyClassName)}>
        {children}
      </div>
    </section>
  );
}

/** Angka dengan label kecil (kalimat biasa); dipisah garis 1px kiri, bukan kotak. */
export function StatPill({
  label,
  value,
  tone,
  size = "md",
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  tone?: Tone;
  size?: "sm" | "md";
  className?: string;
}) {
  const sm = size === "sm";
  return (
    <div
      className={cn(
        "min-w-0 border-l border-border pl-3",
        tone && `tone-${tone}`,
        className,
      )}
    >
      <p
        className={cn(
          "text-meta text-ink-muted",
          sm ? "line-clamp-2 leading-tight" : "truncate",
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "mt-0.5 truncate font-num font-semibold text-ink",
          sm ? "text-base lg:text-lg" : "text-lg lg:text-xl",
        )}
      >
        {value}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Kartu
// ---------------------------------------------------------------------------

export function IconBlob({
  children,
  tone,
  size = "md",
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = {
    sm: "size-9 [&>svg]:size-4",
    md: "size-10 [&>svg]:size-[1.125rem]",
    lg: "size-12 [&>svg]:size-5",
  };
  return (
    <span
      className={cn(
        "icon-blob shrink-0 [&>svg]:stroke-[1.75]",
        tone && `tone-${tone}`,
        sizes[size],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Panel putih bergaris 1px; bila bisa diklik, garis menebal dan kursor tangan saat hover. */
export function BentoCard({
  children,
  to,
  className,
  tone,
  mesh,
  ...rest
}: {
  children: ReactNode;
  to?: string;
  className?: string;
  tone?: Tone;
  /** Latar sedikit lebih gelap (untuk sorotan). */
  mesh?: boolean;
  "aria-label"?: string;
  id?: string;
}) {
  const cls = cn(
    "group relative block overflow-hidden rounded-card border border-border p-4 lg:p-5",
    mesh ? "bg-surface-muted" : "bg-surface",
    tone && `tone-${tone}`,
    to &&
      "lift cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
    className,
  );
  if (to) {
    return (
      <Link to={to} className={cls} {...rest}>
        {children}
      </Link>
    );
  }
  return (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Template awal (pengganti keadaan kosong)
// ---------------------------------------------------------------------------

export type TemplatePreviewItem = {
  title: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  icon?: ReactNode;
};

/**
 * Saat daftar masih kosong: jangan biarkan kosong. Tampilkan pratinjau isi contoh yang lazim
 * dalam satu panel, dengan satu tombol untuk memakainya. User tinggal ganti/hapus.
 */
export function StarterTemplate({
  title,
  description,
  items,
  onApply,
  applying,
  applyLabel = "Pakai template ini",
  secondary,
  mood = "happy",
  className,
}: {
  title: string;
  description: ReactNode;
  items: TemplatePreviewItem[];
  onApply: () => void | Promise<void>;
  applying?: boolean;
  applyLabel?: string;
  /** Aksi kedua (mis. "Isi sendiri"). */
  secondary?: ReactNode;
  tone?: Tone;
  mood?: SeraMood;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-card border border-border bg-surface",
        className,
      )}
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-3 lg:px-5">
        <Sera mood={mood} size={36} sparkles={false} bob={false} />
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-snug text-ink">
            {title}
          </h2>
          <p className="mt-0.5 text-meta text-ink-muted">{description}</p>
        </div>
      </div>
      <ul className="grid grid-cols-1 gap-x-8 px-4 py-1 sm:grid-cols-2 lg:grid-cols-3 lg:px-5">
        {items.map((it, i) => (
          <li
            key={i}
            className="flex min-h-12 items-center gap-3 border-b border-border/70 py-2"
          >
            <span className="flex size-4 shrink-0 items-center justify-center text-ink-subtle [&>svg]:size-4 [&>svg]:stroke-[1.6]">
              {it.icon ?? (
                <span className="size-1.5 rounded-full bg-border-strong" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-ink">
                {it.title}
              </span>
              {it.meta && (
                <span className="block truncate text-xs text-ink-muted">
                  {it.meta}
                </span>
              )}
            </span>
            {it.trailing && (
              <span className="shrink-0 text-sm text-ink-muted tabular">
                {it.trailing}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-4 pt-3 lg:px-5">
        <button
          type="button"
          onClick={() => void onApply()}
          disabled={applying}
          className="btn-dream inline-flex h-11 cursor-pointer items-center gap-2 rounded-full px-5 text-sm font-semibold text-on-primary disabled:opacity-60"
        >
          {applying ? "Menyiapkan…" : applyLabel}
          <ArrowRight className="size-4" aria-hidden />
        </button>
        {secondary}
        <p className="text-xs text-ink-subtle">
          Semua bisa kamu ganti atau hapus nanti.
        </p>
      </div>
    </section>
  );
}
