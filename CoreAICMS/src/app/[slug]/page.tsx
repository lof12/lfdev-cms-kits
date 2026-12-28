import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EditableSection, EditableText } from "@/coreai-cms/components";
import { getPageBySlug } from "@/coreai-cms/pages";
import { getContentOrFallback } from "@/coreai-cms/storage";

interface PageRouteProps {
  params: Promise<{ slug: string }>;
}

interface DynamicPageContent extends Record<string, unknown> {
  hero?: {
    eyebrow?: string;
    title?: string;
    subtitle?: string;
  };
  body?: {
    heading?: string;
    paragraph?: string;
  };
}

export async function generateMetadata({
  params,
}: PageRouteProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPageBySlug(slug);
  if (!page) {
    return {};
  }

  return {
    title: page.metaTitle || page.title,
    description: page.metaDescription || undefined,
  };
}

/**
 * Starter de route dynamique CoreAICMS (`/[slug]`).
 * Rend automatiquement les pages publiées dans `public.cms_pages`
 * avec leur contenu JSONB associé dans `cms_content` (scope : `pages/<slug>`).
 */
export default async function CmsDynamicPage({ params }: PageRouteProps) {
  const { slug } = await params;
  const page = await getPageBySlug(slug);

  if (!page) {
    notFound();
  }

  const scope = `pages/${page.slug}`;
  const content = await getContentOrFallback<DynamicPageContent>(scope, {
    hero: {
      eyebrow: page.template === "default" ? "Page" : page.template,
      title: page.title,
      subtitle: page.metaDescription,
    },
    body: {
      heading: "Contenu principal",
      paragraph: "Modifiez ce texte directement depuis le mode édition (/edit).",
    },
  });

  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <EditableSection
        scope={scope}
        label="En-tête de la page"
        id="hero"
        className="mb-12 space-y-4"
      >
        {content.hero?.eyebrow && (
          <EditableText
            scope={scope}
            path="hero.eyebrow"
            value={content.hero.eyebrow}
            as="p"
            label="Surtitre"
            className="text-sm font-medium uppercase tracking-wide text-slate-500"
          />
        )}
        <EditableText
          scope={scope}
          path="hero.title"
          value={content.hero?.title ?? page.title}
          as="h1"
          label="Titre principal (H1)"
          required
          className="text-4xl font-bold tracking-tight text-slate-900"
        />
        {content.hero?.subtitle && (
          <EditableText
            scope={scope}
            path="hero.subtitle"
            value={content.hero.subtitle}
            as="p"
            label="Sous-titre"
            className="text-lg text-slate-600"
          />
        )}
      </EditableSection>

      <EditableSection
        scope={scope}
        label="Contenu principal"
        id="content"
        className="space-y-4"
      >
        <EditableText
          scope={scope}
          path="body.heading"
          value={content.body?.heading ?? "Contenu principal"}
          as="h2"
          label="Intertitre (H2)"
          className="text-2xl font-semibold text-slate-900"
        />
        <EditableText
          scope={scope}
          path="body.paragraph"
          value={
            content.body?.paragraph ??
            "Modifiez ce texte directement depuis le mode édition (/edit)."
          }
          as="p"
          label="Paragraphe"
          className="leading-relaxed text-slate-700"
        />
      </EditableSection>
    </main>
  );
}
