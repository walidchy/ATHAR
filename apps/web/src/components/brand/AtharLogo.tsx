import React from "react";

interface Props {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function AtharLogo({ size = 34, showWordmark = true, className = "" }: Props) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#201B15" />
        <rect
          x="16"
          y="16"
          width="32"
          height="32"
          stroke="#E8CBA1"
          strokeWidth="2.2"
        />
        <rect
          x="16"
          y="16"
          width="32"
          height="32"
          stroke="#B58B50"
          strokeWidth="2.2"
          transform="rotate(45 32 32)"
        />
        <polygon
          points="32,20 44,32 32,44 20,32"
          fill="#27594D"
          stroke="#F5EFE4"
          strokeWidth="1.6"
        />
        <circle cx="32" cy="32" r="3.6" fill="#E8CBA1" />
      </svg>
      {showWordmark && (
        <span className="flex items-baseline gap-2 leading-none">
          <span className="text-lg font-semibold tracking-[0.16em]">ATHAR</span>
          <span className="text-base font-medium text-[var(--athar-terracotta)]" lang="ar">
            أثر
          </span>
        </span>
      )}
    </span>
  );
}
