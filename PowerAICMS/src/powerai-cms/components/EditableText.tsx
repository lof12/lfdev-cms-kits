"use client";

import { useEffect, useRef, useState, type ElementType } from "react";
import { Bold, Italic, Underline } from "lucide-react";
import { useEditor } from "./EditorProvider";
import { ColorPickerPopover } from "./ColorPickerPopover";

export interface EditableTextProps {
  /** Scope dans `cms_content` (ex: "home", "siteSettings", "about") */
  scope: string;
  /** Chemin pointé dans le JSONB du scope (ex: "hero.title") */
  path: string;
  /** Valeur actuelle issue de la base */
  value: string;
  /** Balise HTML sémantique verrouillée (h1, h2, p, span, etc.) */
  as?: ElementType;
  /** Classes Tailwind verrouillées */
  className?: string;
  /** Libellé clair affiché au survol / focus en mode édition */
  label?: string;
  /** Active la barre flottante Gras / Italique / Souligné / Couleurs (actif par défaut) */
  allowFormatting?: boolean;
  /** Autorise les balises bloc sûres (p, h2, h3, h4, ul, ol, li, blockquote, a, br) */
  allowBlockHtml?: boolean;
  /** Palette de couleurs optionnelle ajoutée avant les couleurs détectées du site */
  siteColors?: string[];
  /** Longueur maximale autorisée */
  maxLength?: number;
  /** Empêche de laisser le champ vide */
  required?: boolean;
}

const HAS_HTML_REGEX =
  /<(b|strong|i|em|u|font|span|p|h2|h3|h4|ul|ol|li|br|blockquote|a)\b/i;
const BLOCK_TAGS = new Set([
  "p",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "br",
  "blockquote",
]);

function sanitizeInlineHtml(html: string, allowBlockHtml = false): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/\s+on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(
      /<\/?([a-z0-9-]+)([^>]*)>/gi,
      (match, rawTag: string, rawAttrs: string) => {
        const tag = rawTag.toLowerCase();
        const isClosing = match.startsWith("</");
        if (
          tag === "b" ||
          tag === "strong" ||
          tag === "i" ||
          tag === "em" ||
          tag === "u"
        ) {
          return isClosing ? `</${tag}>` : `<${tag}>`;
        }
        if (allowBlockHtml && tag === "div") {
          return isClosing ? "</p>" : "<p>";
        }
        if (allowBlockHtml && BLOCK_TAGS.has(tag)) {
          if (tag === "br") return "<br />";
          return isClosing ? `</${tag}>` : `<${tag}>`;
        }
        if (allowBlockHtml && tag === "a") {
          if (isClosing) return "</a>";
          const hrefMatch = rawAttrs.match(/href\s*=\s*["']([^"']+)["']/i);
          const href = hrefMatch ? hrefMatch[1].trim() : "";
          const safeHref =
            href.startsWith("https://") ||
            href.startsWith("http://") ||
            href.startsWith("/") ||
            href.startsWith("mailto:") ||
            href.startsWith("tel:")
              ? href
              : "#";
          return `<a href="${safeHref}">`;
        }
        if (tag === "font") {
          if (isClosing) return "</font>";
          const colorMatch = rawAttrs.match(
            /color\s*=\s*["']?(#[0-9a-fA-F]{3,6})["']?/i
          );
          return colorMatch ? `<font color="${colorMatch[1]}">` : "<font>";
        }
        if (tag === "span") {
          if (isClosing) return "</span>";
          const styleMatch = rawAttrs.match(
            /style\s*=\s*["'][^"']*color\s*:\s*(#[0-9a-fA-F]{3,6}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\))/i
          );
          return styleMatch
            ? `<span style="color: ${styleMatch[1]}">`
            : "<span>";
        }
        return "";
      }
    );
}

const FALLBACK_COLORS = [
  "#000000",
  "#ffffff",
  "#475569",
  "#dc2626",
  "#16a34a",
  "#f59e0b",
];

function rgbToHex(rgb: string): string | null {
  const match = rgb.match(
    /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/
  );
  if (!match) return null;
  if (match[4] !== undefined && Number(match[4]) === 0) return null;
  const r = Number(match[1]).toString(16).padStart(2, "0");
  const g = Number(match[2]).toString(16).padStart(2, "0");
  const b = Number(match[3]).toString(16).padStart(2, "0");
  return `#${r}${g}${b}`.toLowerCase();
}

function normalizeHex(val: string): string | null {
  const clean = val.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-f]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return null;
}

function detectSiteColors(customColors?: string[], maxBrand = 6): string[] {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return [...(customColors ?? []), ...FALLBACK_COLORS].slice(0, 11);
  }

  const freq = new Map<string, number>();
  const addColor = (raw: string | null | undefined, weight = 1) => {
    if (!raw || raw === "transparent") return;
    const hex = raw.trim().startsWith("#") ? normalizeHex(raw) : rgbToHex(raw);
    if (!hex) return;
    freq.set(hex, (freq.get(hex) ?? 0) + weight);
  };

  // 1. Variables CSS (:root) contenant une couleur hex ou rgb
  try {
    const rootStyle = window.getComputedStyle(document.documentElement);
    for (let i = 0; i < rootStyle.length; i++) {
      const prop = rootStyle[i];
      if (!prop.startsWith("--")) continue;
      const val = rootStyle.getPropertyValue(prop).trim();
      if (val.startsWith("#") || val.startsWith("rgb")) {
        addColor(val, 3);
      }
    }
  } catch {
    // Ignore stylesheet inspection errors
  }

  // 2. Couleurs principales calculées sur les éléments visibles du site
  const nodes = document.querySelectorAll(
    "header, footer, main, nav, h1, h2, h3, a, button, p, span"
  );
  const limit = Math.min(nodes.length, 160);
  for (let i = 0; i < limit; i++) {
    const el = nodes[i] as HTMLElement;
    if (
      el.closest("aside") ||
      el.closest("[data-cms-theme]") ||
      el.closest("[data-cms-toolbar]")
    ) {
      continue;
    }
    const style = window.getComputedStyle(el);
    addColor(style.color, 2);
    addColor(style.backgroundColor, 1);
    if (style.borderTopWidth !== "0px") {
      addColor(style.borderTopColor, 0.5);
    }
  }

  const ranked = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex);

  const unique: string[] = [];
  const merged = [
    ...(customColors ?? []).map(normalizeHex).filter((c): c is string => Boolean(c)),
    ...ranked.slice(0, maxBrand),
    ...FALLBACK_COLORS,
  ];
  for (const hex of merged) {
    if (!unique.includes(hex)) unique.push(hex);
  }
  return unique.slice(0, 11);
}

/**
 * Édition visuelle inline avec barre flottante (Gras, Italique, Souligné,
 * couleurs détectées du site + sélecteur libre) et sanitization XSS stricte.
 * Préserve la balise HTML (Hn/p/span) et les classes Tailwind CSS.
 */
export function EditableText({
  scope,
  path,
  value,
  as: Tag = "span",
  className = "",
  label,
  allowFormatting = true,
  allowBlockHtml = false,
  siteColors,
  maxLength,
  required = false,
}: EditableTextProps) {
  const {
    isEditMode,
    dirtyFields,
    publishedOverlay,
    resetVersion,
    updateField,
  } = useEditor();
  const ref = useRef<HTMLElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const colorOpenRef = useRef(false);
  const [focused, setFocused] = useState(false);
  const [currentColor, setCurrentColor] = useState<string>("#000000");
  const [detectedColors, setDetectedColors] = useState<string[]>(() =>
    [...(siteColors ?? []), ...FALLBACK_COLORS].slice(0, 11)
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [charCount, setCharCount] = useState(0);

  const key = `${scope}::${path}`;
  const draftEntry = dirtyFields[key] ?? publishedOverlay[key];
  const displayValue =
    draftEntry && typeof draftEntry.value === "string"
      ? draftEntry.value
      : value;

  useEffect(() => {
    if (!isEditMode || !ref.current) return;
    if (document.activeElement === ref.current) return;
    if (
      (allowFormatting || allowBlockHtml) &&
      HAS_HTML_REGEX.test(displayValue)
    ) {
      const clean = sanitizeInlineHtml(displayValue, allowBlockHtml);
      if (ref.current.innerHTML !== clean) {
        ref.current.innerHTML = clean;
      }
    } else if (ref.current.textContent !== displayValue) {
      ref.current.textContent = displayValue;
    }
    setCharCount((ref.current.textContent ?? "").length);
  }, [isEditMode, displayValue, resetVersion, allowFormatting, allowBlockHtml]);

  if (!isEditMode) {
    if (
      (allowFormatting || allowBlockHtml) &&
      HAS_HTML_REGEX.test(displayValue)
    ) {
      return (
        <Tag
          className={className}
          dangerouslySetInnerHTML={{
            __html: sanitizeInlineHtml(displayValue, allowBlockHtml),
          }}
        />
      );
    }
    return <Tag className={className}>{displayValue}</Tag>;
  }

  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  }

  function applyCommand(command: string, commandValue?: string) {
    if (!ref.current || !allowFormatting) return;
    ref.current.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(savedRangeRef.current);
      }
    }
    document.execCommand(command, false, commandValue);
    const html = sanitizeInlineHtml(ref.current.innerHTML, allowBlockHtml);
    updateField(scope, path, html);
  }

  const swatches = [
    currentColor,
    ...detectedColors.filter(
      (c) => c.toLowerCase() !== currentColor.toLowerCase()
    ),
  ].slice(0, 11);

  const isEmptyError = required && focused && charCount === 0;
  const nearLimit = Boolean(
    maxLength && focused && charCount >= maxLength * 0.85
  );

  return (
    <span className="relative inline">
      {focused && allowFormatting && (
        <span
          contentEditable={false}
          data-cms-toolbar="true"
          onClick={(e) => e.stopPropagation()}
          className="absolute -top-11 left-0 z-50 inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-slate-700 bg-[#0f172a] px-2 py-1.5 text-white shadow-xl"
        >
          <button
            type="button"
            title="Gras"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => applyCommand("bold")}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-white/15"
          >
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Italique"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => applyCommand("italic")}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-white/15"
          >
            <Italic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Souligné"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
            }}
            onClick={() => applyCommand("underline")}
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded hover:bg-white/15"
          >
            <Underline className="h-3.5 w-3.5" />
          </button>

          <span className="mx-0.5 h-4 w-px bg-slate-600" />

          {swatches.map((hex, idx) => (
            <button
              key={hex}
              type="button"
              title={idx === 0 ? `Couleur actuelle (${hex})` : hex}
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                setCurrentColor(hex);
                applyCommand("foreColor", hex);
              }}
              style={{ backgroundColor: hex }}
              className={`h-4 w-4 shrink-0 cursor-pointer rounded-sm border transition hover:scale-110 ${
                idx === 0
                  ? "border-white ring-1 ring-sky-400"
                  : "border-white/30"
              }`}
            />
          ))}

          <button
            type="button"
            title="Autre couleur"
            onMouseDown={(e) => {
              e.preventDefault();
              saveSelection();
              colorOpenRef.current = true;
            }}
            onClick={() => setPickerOpen((v) => !v)}
            className="ml-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded border border-white/25 text-[11px] font-bold text-white hover:bg-white/15"
          >
            +
          </button>

          {pickerOpen && (
            <ColorPickerPopover
              onPick={(hex) => {
                setCurrentColor(hex);
                applyCommand("foreColor", hex);
              }}
              onClose={() => {
                colorOpenRef.current = false;
                setPickerOpen(false);
              }}
            />
          )}
        </span>
      )}

      {(nearLimit || isEmptyError) && (
        <span
          contentEditable={false}
          className={`pointer-events-none absolute -bottom-5 right-0 z-40 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow ${
            isEmptyError ? "bg-red-600" : "bg-[#0f172a]/85"
          }`}
        >
          {isEmptyError ? "Champ requis" : `${charCount}/${maxLength}`}
        </span>
      )}

      <Tag
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        title={label ? `Modifier : ${label}` : "Cliquer pour modifier"}
        onFocus={() => {
          if (ref.current) {
            const hex = rgbToHex(window.getComputedStyle(ref.current).color);
            if (hex) setCurrentColor(hex);
            setCharCount((ref.current.textContent ?? "").length);
          }
          setDetectedColors(detectSiteColors(siteColors));
          setFocused(true);
        }}
        onBlur={() =>
          setTimeout(() => {
            if (!colorOpenRef.current) setFocused(false);
            if (
              required &&
              ref.current &&
              !(ref.current.textContent ?? "").trim()
            ) {
              ref.current.textContent = value;
              updateField(scope, path, value);
              setCharCount(value.length);
            }
          }, 150)
        }
        onClick={(e: React.MouseEvent<HTMLElement>) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
          if (
            maxLength &&
            e.key.length === 1 &&
            !e.ctrlKey &&
            !e.metaKey &&
            (e.currentTarget.textContent ?? "").length >= maxLength
          ) {
            const sel = window.getSelection();
            if (!sel || sel.toString().length === 0) {
              e.preventDefault();
            }
          }
        }}
        onPaste={(e: React.ClipboardEvent<HTMLElement>) => {
          e.preventDefault();
          let plainText = e.clipboardData.getData("text/plain");
          if (maxLength) {
            const currentLen = (e.currentTarget.textContent ?? "").length;
            const remaining = Math.max(0, maxLength - currentLen);
            plainText = plainText.slice(0, remaining);
          }
          document.execCommand("insertText", false, plainText);
        }}
        onInput={(e: React.FormEvent<HTMLElement>) => {
          const text = e.currentTarget.textContent ?? "";
          setCharCount(text.length);
          if (required && !text.trim()) return;
          const nextValue =
            allowFormatting || allowBlockHtml
              ? HAS_HTML_REGEX.test(e.currentTarget.innerHTML)
                ? sanitizeInlineHtml(e.currentTarget.innerHTML, allowBlockHtml)
                : text
              : text;
          updateField(scope, path, nextValue);
        }}
        className={`${className} cursor-text rounded-sm outline-1 outline-dashed outline-transparent transition hover:outline-[#2ca5da] focus:outline-2 focus:outline-solid focus:outline-[#2ca5da]`}
      />
    </span>
  );
}
