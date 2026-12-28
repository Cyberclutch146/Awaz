"use client";
import { pictures, space, type Paint, type PictureId, type Shape } from "@awaz/shared";
import Image from "next/image";
import type { ComponentProps, ReactNode } from "react";

/** An @mdi/js path in the colour of the text around it. Decorative: the words beside it carry the meaning. */
export const Icon = ({ path, size = 24, className = "" }: { path: string; size?: number; className?: string }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className={`shrink-0 ${className}`}>
    <path d={path} fill="currentColor" />
  </svg>
);

const looks = {
  action: "border-action-edge bg-action text-on-action",
  neutral: "border-line bg-surface text-ink",
};

type ButtonProps = ComponentProps<"button"> & { variant?: keyof typeof looks; icon?: string; big?: boolean };

/** A key with a solid lower edge that closes when pressed, as in the app. */
export function Button({ variant = "action", icon, big, className = "", children, ...props }: ButtonProps) {
  return (
    <button
      type="button"
      {...props}
      className={`flex items-center justify-center gap-2 rounded-control border-2 border-b-6 px-4 py-2 text-center font-bold ${looks[variant]} ${big ? "min-h-20 text-title" : "min-h-14 text-large"} enabled:active:mt-1 enabled:active:border-b-2 disabled:border-transparent disabled:bg-raised disabled:text-muted ${className}`}
    >
      {icon && <Icon path={icon} />}
      {children}
    </button>
  );
}

export const Card = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-card bg-surface p-4 ${className}`}>{children}</div>
);

export const SectionTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-2 text-body font-bold text-secondary">{children}</h2>
);

/** Rows joined into one block. */
export const Rows = ({ children }: { children: ReactNode }) => (
  <ul className="flex flex-col gap-0.5 overflow-hidden rounded-card">{children}</ul>
);
export const RowItem = ({ children }: { children: ReactNode }) => <li className="bg-surface px-4 py-3">{children}</li>;

export function Chip({ selected, icon, children, ...props }: ComponentProps<"button"> & { selected?: boolean; icon?: string }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      {...props}
      className={`flex min-h-12 items-center gap-2 rounded-control border-2 border-b-6 px-3 py-1 text-left text-body font-semibold active:mt-1 active:border-b-2 ${selected ? "border-ink bg-lamp text-on-lamp" : "border-line bg-surface text-ink"}`}
    >
      {icon && <Icon path={icon} size={20} />}
      {children}
    </button>
  );
}

const tones = { ok: "text-ok", warn: "text-warn", info: "text-info", plain: "text-secondary" };

export const StatusRow = ({ name, status, icon, tone }: { name: string; status: string; icon: string; tone: keyof typeof tones }) => (
  <RowItem>
    <div className="flex items-center gap-3">
      <div className="flex-1">
        <p className="font-semibold">{name}</p>
        <p className={`font-semibold ${tones[tone]}`}>{status}</p>
      </div>
      <Icon path={icon} className={tones[tone]} />
    </div>
  </RowItem>
);

export const Banner = ({ icon, children }: { icon: string; children: ReactNode }) => (
  <p className="flex min-h-10 items-center gap-2 bg-raised px-5 py-2 text-body font-semibold">
    <Icon path={icon} size={20} />
    {children}
  </p>
);

export function Field({ label, id, ...props }: ComponentProps<"input"> & { label: string; id: string }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body font-bold">
        {label}
      </label>
      <input id={id} {...props} className="min-h-14 w-full rounded-control border-2 border-line bg-surface px-4 text-large text-ink" />
    </div>
  );
}

export const Mono = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <span className={`font-mono tabular-nums ${className}`}>{children}</span>
);

const paints: Record<"surface" | "sign", Record<Paint, string>> = {
  surface: { ink: "var(--text)", spot: "var(--lamp)", ground: "var(--surface)", night: "var(--onLamp)" },
  sign: { ink: "var(--onSign)", spot: "var(--lamp)", ground: "var(--sign)", night: "var(--onLamp)" },
};

export function Pictogram({ name, size = space[48], on = "surface" }: { name: PictureId; size?: number; on?: keyof typeof paints }) {
  const paint = paints[on];
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden className="shrink-0">
      {(pictures[name] as Shape[]).map((shape, i) => {
        const look = {
          fill: shape.fill ? paint[shape.fill] : "none",
          stroke: shape.stroke ? paint[shape.stroke] : "none",
          strokeWidth: shape.width,
          strokeLinecap: "round" as const,
          strokeLinejoin: "round" as const,
        };
        if ("d" in shape) return <path key={i} d={shape.d} {...look} />;
        const [cx, cy, r] = shape.circle;
        return <circle key={i} cx={cx} cy={cy} r={r} {...look} />;
      })}
    </svg>
  );
}

const hill = "aspect-5/3 w-full rounded-card object-cover object-[50%_82%]";
/** The painted hill, day or night with the theme. For empty and error states only. */
export const HillStill = () => (
  <>
    <Image src="/scene-day.webp" alt="" width={1200} height={1350} sizes="520px" className={`${hill} dark:hidden`} />
    <Image src="/scene-night.webp" alt="" width={1200} height={1350} sizes="520px" className={`${hill} hidden dark:block`} />
  </>
);
