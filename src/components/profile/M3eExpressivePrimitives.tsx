"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { M3eShape, type ShapeName } from "@m3e/react/shape";

export type SegmentedPosition = "single" | "first" | "middle" | "last";

export function getSegPos(index: number, length: number): SegmentedPosition {
  if (length <= 1) return "single";
  if (index === 0) return "first";
  if (index === length - 1) return "last";
  return "middle";
}

export function M3eSegmentedSection({
  id,
  label,
  trailing,
  children,
  className = "",
}: {
  id?: string;
  label?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={`flex flex-col ${id ? "scroll-mt-4" : ""} ${className}`}
    >
      {label || trailing ? (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-4">
          {label ? (
            <h2 className="thai-safe text-xs font-bold tracking-wide text-primary">
              {label}
            </h2>
          ) : (
            <span />
          )}
          {trailing}
        </div>
      ) : null}
      <div className="flex flex-col gap-[3px]">{children}</div>
    </section>
  );
}

export function M3eShapeMedallion({
  shape,
  hoverShape,
  size = 44,
  containerColor,
  color,
  className = "",
  decorative = true,
  children,
}: {
  shape: ShapeName;
  hoverShape?: ShapeName;
  size?: number;
  containerColor: string;
  color?: string;
  className?: string;
  decorative?: boolean;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState(false);
  const activeShape = hovered && hoverShape ? hoverShape : shape;

  return (
    <span
      className={`m3e-shape-host relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      aria-hidden={decorative ? "true" : undefined}
      onMouseEnter={hoverShape ? () => setHovered(true) : undefined}
      onMouseLeave={hoverShape ? () => setHovered(false) : undefined}
    >
      <M3eShape
        name={activeShape}
        className="block h-full w-full"
        style={
          {
            "--m3e-shape-size": `${size}px`,
            "--m3e-shape-container-color": containerColor,
            color: color ?? "inherit",
          } as CSSProperties
        }
      >
        <span
          className="absolute inset-0 flex items-center justify-center"
          style={{ color: color ?? "inherit" }}
        >
          {children}
        </span>
      </M3eShape>
    </span>
  );
}
