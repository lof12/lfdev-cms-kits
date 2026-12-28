"use client";

import type { ElementType, ReactNode } from "react";
import { useEditor } from "./EditorProvider";

export interface EditableSectionProps {
  /** Chemin relatif du fichier JSON dans `src/content/` (ex: "pages/home.json" ou "globals.json") */
  file: string;
  /** Libellé lisible en français affiché en mode édition (ex: "Section Hero", "FAQ", "Témoignages") */
  label: string;
  /** Identifiant HTML optionnel pour les ancres (#hero, #faq...) */
  id?: string;
  /** Balise conteneur sémantique (par défaut "section") */
  as?: ElementType;
  /** Classes Tailwind verrouillées */
  className?: string;
  children: ReactNode;
}

/**
 * Wrapper nativement éditable LiteAICMS pour encapsuler chaque nouvelle section
 * créée par l'IA (Hero, Features, FAQ, Testimonials, CTA...).
 *
 * - En mode visiteur : rend exactement la balise et les classes verrouillées, sans surcharge DOM.
 * - En mode édition (`/edit`) : affiche un discret contour pointillé et un badge en français
 *   identifiant la section et son fichier JSON source dans `src/content/`.
 */
export function EditableSection({
  file,
  label,
  id,
  as: Tag = "section",
  className = "",
  children,
}: EditableSectionProps) {
  const { isEditMode } = useEditor();

  if (!isEditMode) {
    return (
      <Tag id={id} className={className}>
        {children}
      </Tag>
    );
  }

  return (
    <Tag
      id={id}
      data-cms-section={file}
      data-cms-label={label}
      className={`group/cms-section relative outline-1 outline-dashed outline-transparent hover:outline-sky-500/70 focus-within:outline-sky-600 transition-colors ${className}`}
    >
      <span
        contentEditable={false}
        className="pointer-events-none absolute right-2 top-2 z-30 hidden items-center gap-1.5 rounded-full bg-slate-900/90 px-2.5 py-1 text-[11px] font-medium text-white shadow-sm group-hover/cms-section:inline-flex group-focus-within/cms-section:inline-flex"
      >
        <span>{label}</span>
        <span className="text-slate-400">·</span>
        <code className="font-mono text-[10px] text-sky-300">{file}</code>
      </span>
      {children}
    </Tag>
  );
}
