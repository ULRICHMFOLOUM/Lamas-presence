"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView, useMotionValue, useSpring } from "motion/react";
import { cn } from "@/lib/utils";

/* =========================================================
   MAGIC UI — ShimmerButton (Apple Pill Edition)
   ========================================================= */
interface ShimmerButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  shimmerColor?: string;
  background?: string;
  borderRadius?: string;
  className?: string;
  children: React.ReactNode;
}

export function ShimmerButton({
  shimmerColor = "#ffffff",
  background = "linear-gradient(135deg, #0018E6 0%, #002BFF 100%)",
  borderRadius = "9999px",
  className,
  children,
  ...props
}: ShimmerButtonProps) {
  return (
    <button
      style={
        {
          "--spread": "90deg",
          "--shimmer-color": shimmerColor,
          "--radius": borderRadius,
          "--speed": "3.2s",
          "--cut": "0.08em",
          "--bg": background,
        } as React.CSSProperties
      }
      className={cn(
        "group relative z-0 inline-flex cursor-pointer items-center justify-center overflow-hidden whitespace-nowrap border border-white/25 px-6 py-3 text-sm font-semibold tracking-tight text-white shadow-[0_8px_24px_-6px_rgba(0,24,230,0.45)] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] [background:var(--bg)] [border-radius:var(--radius)]",
        className
      )}
      {...props}
    >
      <div className="-z-30 blur-[2px] absolute inset-0 overflow-visible [container-type:size]">
        <div className="absolute inset-0 h-[100cqh] animate-shimmer-slide [aspect-ratio:1] [border-radius:0] [mask:none]">
          <div className="animate-spin-around absolute -inset-full w-auto rotate-0 [background:conic-gradient(from_calc(270deg-(var(--spread)*0.5)),transparent_0,var(--shimmer-color)_var(--spread),transparent_var(--spread))] [translate:0_0]" />
        </div>
      </div>
      <span className="relative z-10 flex items-center gap-2">{children}</span>
      <div className="absolute inset-0 size-full rounded-[var(--radius)] shadow-[inset_0_-6px_12px_#ffffff22] transition-all duration-300 group-hover:shadow-[inset_0_-6px_14px_#ffffff44]" />
      <div className="absolute -z-20 [background:var(--bg)] [border-radius:var(--radius)] [inset:var(--cut)]" />
    </button>
  );
}

/* =========================================================
   MAGIC UI — AnimatedShinyText
   ========================================================= */
export function AnimatedShinyText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      style={{ "--shiny-width": "140px" } as React.CSSProperties}
      className={cn(
        "inline-flex items-center gap-2 bg-clip-text text-transparent animate-shiny-text bg-no-repeat [background-size:var(--shiny-width)_100%] [background-position:0_0]",
        "bg-gradient-to-r from-[#0018E6] via-[#E10600] to-[#0018E6]",
        className
      )}
    >
      {children}
    </span>
  );
}

/* =========================================================
   MAGIC UI — BorderBeam
   ========================================================= */
export function BorderBeam({
  className,
  colorFrom = "#0018E6",
  colorTo = "#E10600",
  duration = 7,
}: {
  className?: string;
  colorFrom?: string;
  colorTo?: string;
  duration?: number;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden",
        className
      )}
    >
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration, ease: "linear" }}
        style={{
          background: `conic-gradient(from 0deg, transparent 74%, ${colorFrom} 88%, ${colorTo} 97%, transparent 100%)`,
        }}
        className="absolute -inset-[100%] opacity-55"
      />
      <div className="absolute inset-[1.5px] rounded-[inherit] bg-white" />
    </div>
  );
}

/* =========================================================
   MAGIC UI — NumberTicker
   ========================================================= */
export function NumberTicker({
  value,
  suffix = "",
  className,
}: {
  value: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-20px" });
  const motionVal = useMotionValue(0);
  const spring = useSpring(motionVal, { damping: 32, stiffness: 115 });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (isInView) motionVal.set(value);
  }, [isInView, value, motionVal]);

  useEffect(() => {
    return spring.on("change", (latest) => setDisplay(Math.round(latest)));
  }, [spring]);

  return (
    <span ref={ref} className={cn("tabular-nums tracking-tight", className)}>
      {display}
      {suffix}
    </span>
  );
}

/* =========================================================
   MAGIC UI — DotPattern
   ========================================================= */
export function DotPattern({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 opacity-30",
        "[background-image:radial-gradient(#0018E6_1px,transparent_1px)] [background-size:24px_24px]",
        "[mask-image:radial-gradient(ellipse_70%_60%_at_50%_35%,#000_45%,transparent_100%)]",
        className
      )}
    />
  );
}

/* =========================================================
   MAGIC UI — Apple BentoGrid & BentoCard
   ========================================================= */
export function BentoGrid({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid w-full grid-cols-1 gap-5 md:grid-cols-12", className)}>
      {children}
    </div>
  );
}

export function BentoCard({
  icon,
  title,
  eyebrow,
  description,
  variant = "light",
  accent = "blue",
  items,
  media,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  eyebrow: string;
  description: string;
  variant?: "light" | "dark" | "tint";
  accent?: "blue" | "red";
  items?: string[];
  media?: React.ReactNode;
  className?: string;
}) {
  const isDark = variant === "dark";
  const isTint = variant === "tint";
  const isRed = accent === "red";

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-[28px] p-8 transition-shadow duration-300",
        isDark
          ? "bg-[#0A1633] text-white shadow-[0_24px_48px_-18px_rgba(10,22,51,0.45)]"
          : isTint
            ? "bg-[#F5F5F7] text-[#1D1D1F] border border-black/[0.05] hover:shadow-xl"
            : "bg-white text-[#1D1D1F] border border-black/[0.07] shadow-[0_8px_30px_-14px_rgba(10,22,51,0.12)] hover:shadow-xl",
        className
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl transition-opacity duration-500",
          isDark
            ? "bg-[#0018E6]/35 opacity-60 group-hover:opacity-90"
            : isRed
              ? "bg-[#E10600]/12 opacity-40 group-hover:opacity-75"
              : "bg-[#0018E6]/12 opacity-40 group-hover:opacity-75"
        )}
      />

      <div className="relative z-10">
        <div className="mb-6 flex items-center justify-between">
          <div
            className={cn(
              "inline-flex h-12 w-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:scale-105",
              isDark
                ? "bg-white/10 text-white ring-1 ring-white/15"
                : isRed
                  ? "bg-red-50 text-[#E10600] ring-1 ring-red-100"
                  : "bg-blue-50 text-[#0018E6] ring-1 ring-blue-100"
            )}
          >
            {icon}
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide uppercase",
              isDark
                ? "bg-white/10 text-blue-200"
                : isRed
                  ? "bg-red-50 text-[#E10600]"
                  : "bg-blue-50 text-[#0018E6]"
            )}
          >
            {eyebrow}
          </span>
        </div>

        <h3
          className={cn(
            "text-2xl font-bold tracking-[-0.025em]",
            isDark ? "text-white" : "text-[#1D1D1F]"
          )}
        >
          {title}
        </h3>
        <p
          className={cn(
            "mt-2.5 text-sm leading-relaxed",
            isDark ? "text-slate-300" : "text-[#6E6E73]"
          )}
        >
          {description}
        </p>
      </div>

      {media && <div className="relative z-10 mt-6 overflow-hidden rounded-2xl">{media}</div>}

      {items && items.length > 0 && (
        <ul
          className={cn(
            "relative z-10 mt-6 space-y-2.5 border-t pt-5 text-xs font-medium",
            isDark ? "border-white/10 text-slate-200" : "border-black/[0.06] text-[#424245]"
          )}
        >
          {items.map((item) => (
            <li key={item} className="flex items-center gap-2.5">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full shrink-0",
                  isRed ? "bg-[#E10600]" : "bg-[#0018E6]"
                )}
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
}

/* =========================================================
   ACETERNITY UI — Spotlight & HoverBorderGradient & Card3D
   ========================================================= */
export function Spotlight({ className }: { className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.2, ease: "easeOut" }}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="absolute left-1/2 -top-40 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#0018E6]/10 via-[#ffffff]/0 to-[#E10600]/10 blur-[120px]" />
    </motion.div>
  );
}

export function HoverBorderGradient({
  children,
  className,
  containerClassName,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  containerClassName?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative inline-flex rounded-full p-[1.5px] bg-gradient-to-r from-[#0018E6] via-[#E10600] to-[#0018E6] transition-all duration-300 hover:shadow-lg hover:shadow-blue-500/15",
        containerClassName
      )}
    >
      <div
        className={cn(
          "relative flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold tracking-tight text-[#1D1D1F] transition-colors group-hover:bg-[#F5F5F7]",
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function Card3D({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rotateX: -y * 6, rotateY: x * 6 });
  };

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rotateX: 0, rotateY: 0 })}
      animate={{ rotateX: tilt.rotateX, rotateY: tilt.rotateY }}
      transition={{ type: "spring", stiffness: 200, damping: 20 }}
      style={{ transformStyle: "preserve-3d", perspective: 1200 }}
      className={cn("relative", className)}
    >
      {children}
    </motion.div>
  );
}
