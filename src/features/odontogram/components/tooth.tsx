"use client";

import { memo, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

import type { FaceCondition, ToothFace, ToothState } from "../types";

export const FACE_COLORS: Record<Exclude<FaceCondition, null>, string> = {
  caries: "#DC2626",
  restauracion: "#2563EB",
  sellador: "#059669",
};

// 40x40 box with a 16x16 inner square: the classic odontogram tooth.
const FACE_POINTS: Record<ToothFace, string> = {
  top: "0,0 40,0 28,12 12,12",
  bottom: "12,28 28,28 40,40 0,40",
  left: "0,0 12,12 12,28 0,40",
  right: "40,0 40,40 28,28 28,12",
  center: "12,12 28,12 28,28 12,28",
};

export const FACE_LABELS: Record<ToothFace, string> = {
  top: "superior",
  bottom: "inferior",
  left: "izquierda",
  right: "derecha",
  center: "oclusal",
};

const FACE_ORDER: ToothFace[] = ["top", "bottom", "left", "right", "center"];

type Props = {
  number: number;
  state: ToothState | undefined;
  /** Whether the number button clears the whole tooth (Borrar tool active). */
  canClear: boolean;
  onFaceClick: (key: string, face: ToothFace) => void;
  onClear: (key: string) => void;
};

function ToothImpl({ number, state, canClear, onFaceClick, onClear }: Props) {
  const key = String(number);
  const status = state?.status ?? "sano";
  const absent = status === "ausente";

  return (
    <div className="flex w-11 shrink-0 flex-col items-center gap-0.5">
      <svg
        viewBox="-2 -2 44 44"
        className="size-11"
        role="group"
        aria-label={`Pieza ${number}`}
      >
        {FACE_ORDER.map((face) => {
          const condition = state?.faces[face] ?? null;
          const fill = condition ? FACE_COLORS[condition] : "#FFFFFF";
          const onKeyDown = (e: KeyboardEvent<SVGPolygonElement>) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onFaceClick(key, face);
            }
          };
          return (
            <polygon
              key={face}
              points={FACE_POINTS[face]}
              role="button"
              tabIndex={0}
              aria-label={`Pieza ${number}, cara ${FACE_LABELS[face]}${
                condition ? `, ${condition}` : ""
              }`}
              fill={fill}
              fillOpacity={absent ? 0.35 : 1}
              stroke="#475569"
              strokeWidth={1.2}
              strokeLinejoin="round"
              className="cursor-pointer outline-none hover:brightness-95 focus-visible:stroke-[#7C3AED] focus-visible:stroke-[2.5]"
              onClick={() => onFaceClick(key, face)}
              onKeyDown={onKeyDown}
            />
          );
        })}
        <g pointerEvents="none" fill="none" strokeLinecap="round">
          {status === "extraccion_indicada" && (
            <path
              d="M3 3 L37 37 M37 3 L3 37"
              stroke="#DC2626"
              strokeWidth={3.5}
            />
          )}
          {absent && (
            <path
              d="M6 20 H34"
              stroke="#64748B"
              strokeWidth={3}
              strokeDasharray="4 4"
            />
          )}
          {status === "conducto" && (
            <path d="M20 -1 V41" stroke="#0F172A" strokeWidth={3} />
          )}
          {status === "corona" && (
            <circle cx={20} cy={20} r={21} stroke="#0F172A" strokeWidth={2.5} />
          )}
          {status === "implante" && (
            <g stroke="#0F172A" strokeWidth={2.5}>
              <path d="M20 4 V36" />
              <path d="M12 10 H28 M13 17 H27 M14 24 H26 M16 31 H24" />
            </g>
          )}
        </g>
      </svg>
      <button
        type="button"
        disabled={!canClear}
        onClick={() => onClear(key)}
        aria-label={
          canClear
            ? `Borrar pieza ${number} completa`
            : `Número de pieza ${number}`
        }
        className={cn(
          "min-h-5 rounded px-1 text-xs font-medium tabular-nums text-muted-foreground",
          canClear &&
            "cursor-pointer text-destructive underline decoration-dotted hover:bg-muted",
          status !== "sano" && "font-bold text-foreground",
        )}
      >
        {number}
      </button>
    </div>
  );
}

export const Tooth = memo(ToothImpl);
