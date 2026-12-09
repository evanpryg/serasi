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
import { ArrowRight, Sparkles } from "lucide-react";
import { EASE_OUT, m } from "@/components/motion";
import { Sera, type SeraMood } from "@/components/brand/Sera";
import { cn } from "@/lib/cn";
import { useIsDesktop } from "@/hooks/useIsDesktop";
import type { Tone } from "@/components/layout/nav";

export type { Tone };

// ---------------------------------------------------------------------------
// Teks
// ---------------------------------------------------------------------------

/** Judul yang muncul per kata. `accent` = kata (atau beberapa kata) terakhir diberi kilau gradien. */
export function TextReveal({
  text,
  accent,
  as: Tag = "h1",
  className,
  delay = 0,
}: {
  text: string;
  /** Bagian di akhir judul yang diberi warna kilau (text-dream). */
  accent?: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  delay?: number;
}) {
  const words = text.split(" ").filter(Boolean);
  const accentWords = accent ? accent.split(" ").filter(Boolean) : [];
  const all = [
    ...words.map((w) => ({ w, accent: false })),
    ...accentWords.map((w) => ({ w, accent: true })),
  ];
  const MTag = m[Tag];
  return (
    <MTag
      className={className}
      aria-label={[text, accent].filter(Boolean).join(" ")}
    >
      {all.map(({ w, accent: isAccent }, i) => (
        <span key={i} aria-hidden className="inline-block overflow-visible">
          <m.span
            className={cn("inline-block", isAccent && "text-dream italic")}
            initial={{ opacity: 0, y: "0.35em" }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.6,
              ease: EASE_OUT,
              delay: delay + i * 0.06,
            }}
          >
            {w}
          </m.span>
          {i < all.length - 1 && " "}
        </span>
      ))}
    </MTag>
  );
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
 * Kepala halaman editorial (tanpa kartu): eyebrow, judul serif besar yang muncul per kata,
 * satu kalimat, angka utama dalam baris bergaris rambut, aksi; di kanan foto berbingkai gapura.
 * Ditutup garis rambut tipis agar konten di bawahnya langsung "mengalir" di atas kertas.
 */
export function PageHero({
  title,
  accent,
  eyebrow,
  description,
  actions,
  children,
  aside,
  tone = "lilac",
  slot,
  mood = "happy",
  className,
}: {
  title: string;
  accent?: string;
  /** Label kecil kapital di atas judul. */
  eyebrow?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  /** Isi di bawah judul (angka utama, statistik, progress). */
  children?: ReactNode;
  /** Pengganti foto kanan. */
  aside?: ReactNode;
  tone?: Tone;
  /** Nama slot foto (public/images/slots/<slot>.webp). Tanpa ini tampil Sera. */
  slot?: string;
  mood?: SeraMood;
  className?: string;
}) {
  // aside cukup dirender sekali: di pojok judul (HP) atau di kolom kanan (desktop).
  const isDesktop = useIsDesktop();
  const mobileArt =
    aside ??
    (slot ? (
      <ArchFrame slot={slot} tone={tone} mood={mood} className="h-24 w-[4.5rem]" />
    ) : (
      <Sera mood={mood} size={60} sparkles={false} />
    ));
  return (
    <m.header
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
      className={cn(
        "relative border-b border-border pb-5 lg:pb-8",
        `tone-${tone}`,
        className,
      )}
    >
      <div
        className={cn(
          "grid grid-cols-1 gap-5 lg:items-center lg:gap-10 xl:gap-14",
          children
            ? "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_auto]"
            : "lg:grid-cols-[minmax(0,1fr)_auto]",
        )}
      >
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {eyebrow && <p className="eyebrow mb-2 lg:mb-3">{eyebrow}</p>}
              <TextReveal
                text={title}
                accent={accent}
                className="font-display text-[2rem] font-normal leading-[1.04] tracking-tight text-ink sm:text-[2.5rem] lg:text-[3.5rem] xl:text-[4rem]"
              />
              {description && (
                <p className="mt-2.5 max-w-xl text-body text-ink-muted lg:mt-4 lg:text-[1.0625rem]">
                  {description}
                </p>
              )}
            </div>
            {!isDesktop && <div className="shrink-0 pt-1">{mobileArt}</div>}
          </div>
          {!isDesktop && children && <div className="mt-5">{children}</div>}
          {actions && (
            <div className="mt-5 flex flex-wrap items-center gap-2 lg:mt-7">
              {actions}
            </div>
          )}
        </div>
        {isDesktop && children && (
          <div className="min-w-0">
            {children}
          </div>
        )}
        {isDesktop && (
          <div className="relative">
            {aside ?? (
              <ArchFrame
                slot={slot}
                tone={tone}
                mood={mood}
                className="h-[15rem] w-[12rem] xl:h-[17rem] xl:w-[13.5rem]"
              >
                <div className="float-soft">
                  <Sera mood={mood} size={124} waving />
                </div>
              </ArchFrame>
            )}
          </div>
        )}
      </div>
    </m.header>
  );
}

/**
 * Judul bagian editorial: eyebrow opsional, judul serif, garis rambut di bawah.
 * Konten bagian langsung di atas kertas (tanpa kartu pembungkus).
 */
export function Section({
  title,
  eyebrow,
  description,
  action,
  children,
  className,
  id,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("min-w-0", className)}>
      <div className="mb-4 flex items-end justify-between gap-4 border-b border-border pb-3 lg:mb-5">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
          <h2 className="font-display text-[1.375rem] leading-tight text-ink lg:text-[1.75rem]">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-meta text-ink-muted">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** Angka dengan label kecil; dipisah garis rambut kiri (bukan kotak). */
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
        "min-w-0 border-l border-[color:color-mix(in_srgb,var(--tone,var(--color-gold))_80%,var(--color-border))] pl-3",
        sm ? "py-0.5" : "py-1",
        tone && `tone-${tone}`,
        className,
      )}
    >
      <p
        className={cn(
          "text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-ink-subtle",
          sm ? "line-clamp-2 leading-tight" : "truncate",
        )}
      >
        {label}
      </p>
      <p
        className={cn(
          "mt-1 truncate font-num font-semibold text-ink",
          sm ? "text-base lg:text-lg" : "text-lg lg:text-[1.375rem]",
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

/** Panel tenang: kertas sedikit lebih terang, garis rambut, tanpa bayangan; terangkat saat hover bila interaktif. */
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
  /** Latar sapuan nada (untuk sorotan). */
  mesh?: boolean;
  "aria-label"?: string;
  id?: string;
}) {
  const cls = cn(
    "group relative block overflow-hidden rounded-[1.25rem] border border-border/80 p-5 lg:p-6",
    mesh ? "dream-mesh" : "bg-surface/60",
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
 * (mis. susunan acara akad & resepsi) sebagai daftar bernomor bergaya menu undangan,
 * dan satu tombol untuk memakainya. User tinggal ganti/hapus.
 */
export function StarterTemplate({
  title,
  description,
  items,
  onApply,
  applying,
  applyLabel = "Pakai template ini",
  secondary,
  tone = "lilac",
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
    <m.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: EASE_OUT }}
      className={cn(
        "ring-dream relative overflow-hidden rounded-[1.25rem] bg-surface/70",
        `tone-${tone}`,
        className,
      )}
    >
      <div className="flex items-center gap-4 border-b border-border/80 px-5 py-5 lg:px-8 lg:py-6">
        <Sera mood={mood} size={52} sparkles={false} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow inline-flex items-center gap-1.5 !text-gold-text">
            <Sparkles className="size-3" aria-hidden /> Template siap pakai
          </p>
          <h2 className="mt-1 font-display text-[1.375rem] leading-tight text-ink lg:text-[1.75rem]">
            {title}
          </h2>
          <p className="mt-1 text-meta text-ink-muted">{description}</p>
        </div>
      </div>
      <ol className="grid grid-cols-1 gap-x-10 px-5 py-2 sm:grid-cols-2 lg:grid-cols-3 lg:px-8 lg:py-3">
        {items.map((it, i) => (
          <m.li
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              ease: EASE_OUT,
              delay: 0.12 + i * 0.035,
            }}
            className="flex min-h-14 items-center gap-3 border-b border-border/60 py-2.5"
          >
            <span className="w-7 shrink-0 font-display text-lg italic text-gold-text tabular">
              {String(i + 1).padStart(2, "0")}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">
                {it.title}
              </span>
              {it.meta && (
                <span className="block truncate text-xs text-ink-muted">
                  {it.meta}
                </span>
              )}
            </span>
            {it.trailing && (
              <span className="shrink-0 text-xs font-semibold text-ink-muted tabular">
                {it.trailing}
              </span>
            )}
          </m.li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 pb-5 pt-3 lg:px-8 lg:pb-7">
        <button
          type="button"
          onClick={() => void onApply()}
          disabled={applying}
          className="btn-dream inline-flex h-12 cursor-pointer items-center gap-2 rounded-full px-6 text-sm font-semibold text-on-primary disabled:opacity-60"
        >
          {applying ? "Menyiapkan…" : applyLabel}
          <ArrowRight className="size-4" aria-hidden />
        </button>
        {secondary}
        <p className="text-xs text-ink-subtle">
          Semua bisa kamu ganti atau hapus nanti.
        </p>
      </div>
    </m.section>
  );
}
