"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const MODAL_PORTAL_CSS = `
.powerai-cms-overlay {
  position: fixed !important;
  inset: 0 !important;
  z-index: 2147483000 !important;
  isolation: isolate !important;
}
`;

export function CmsModalPortal({
  children,
  onBackdropClick,
  blur = true,
}: {
  children: ReactNode;
  onBackdropClick?: () => void;
  blur?: boolean;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  if (!mounted) return null;

  return createPortal(
    <>
      <style>{MODAL_PORTAL_CSS}</style>
      <div
        className={`powerai-cms-overlay fixed inset-0 flex items-center justify-center p-4 ${blur ? "bg-slate-950/55 backdrop-blur-[3px]" : "bg-black/50"}`}
        data-cms-theme="light"
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 2147483000,
          isolation: "isolate",
          paddingLeft: "calc(var(--cms-sidebar-width, 0px) + 1rem)",
          paddingRight: "1rem",
        }}
        onClick={onBackdropClick}
      >
        <div className="contents" onClick={(e) => e.stopPropagation()}>
          {children}
        </div>
      </div>
    </>,
    document.body
  );
}
