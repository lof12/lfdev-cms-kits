# CMS_RULES.md — Règle d'or CoreAICMS (CMS-First)

> **À copier / inclure dans `AGENTS.md`, `.cursorrules` ou le prompt système du projet dès l'initialisation.**  
> Ces consignes s'appliquent à **chaque page, section et composant** créé ou modifié sur ce site.

---

## Règles impératives

1. **Zéro contenu en dur dans les composants React / TSX.**
   - Aucun texte métier (titres, sous-titres, paragraphes, boutons, labels de FAQ, témoignages, coordonnées, liens de navigation) ni URL d'image ne doit être codé en dur dans un composant.
   - Les seules chaînes acceptables en dur sont les labels techniques d'accessibilité (`aria-label` génériques), les noms de classes Tailwind et les libellés d'édition (`label="..."`).

2. **Toujours lire depuis CoreAICMS (`getContent` / `getGlobals` / `getPageBySlug`).**
   - Chaque page ou section lit son scope JSONB via `getContent(scope)` (ou `getContentOrFallback(scope, defaults)` en développement local) dans un Server Component.
   - Les éléments transverses (logo, palette autorisée, coordonnées, réseaux sociaux, header, footer) passent par `getGlobals()` (table `cms_globals`) ou les scopes globaux dédiés (`siteSettings`, `navigation`, `globals`) dans `cms_content`.
   - **Header & Footer obligatoirement globaux et sans édition inline** : **jamais** d'édition visuelle inline (`EditableText`, `EditableImage`, `EditableSection`) dans le Header ni le Footer. Ils doivent toujours être rendus en lecture pure depuis les scopes globaux (`siteSettings` / `navigation`, avec `useLiveContentValue` si souhaité pour la prévisualisation en direct) et édités **uniquement** via `ChromeEditorModal` (boutons **« Modifier le Header »** et **« Modifier le Footer »** de `EditorBar`, avec gestion complète des liens de menu et revalidation globale `revalidatePath("/", "layout")`).
   - Les pages dynamiques sans route dédiée passent par `cms_pages` et `src/app/[slug]/page.tsx` (`getPageBySlug(slug)`).

3. **Toujours rendre les éléments nativement éditables.**
   - Encapsule chaque nouvelle section (Hero, Features, FAQ, Testimonials, CTA…) dans **`<EditableSection scope="..." label="...">`** avec un libellé clair en français.
   - Utilise **`<EditableText>`** (barre flottante Gras / Italique / Souligné / couleurs détectées du site + sélecteur libre, avec sanitization HTML XSS stricte) pour tout texte visible.
   - Utilise **`<EditableImage>`** (avec `alt` éditable) pour toute image éditoriale.
   - Utilise **`<EditableIcon>`** pour toute icône modifiable.

4. **Toujours enregistrer les valeurs par défaut dans `supabase/seed.sql` (ou `cms_content`).**
   - À chaque nouveau `scope` ou nouveau champ créé, ajoute ou mets à jour l'entrée correspondante dans `supabase/seed.sql` (INSERT idempotent `ON CONFLICT (scope) DO NOTHING`) afin que `/edit` et le serveur MCP connaissent immédiatement le schéma du contenu.

5. **Verrouiller la structure, le design et le SEO.**
   - Ne rends **jamais** éditables : la hiérarchie des titres (`h1`–`h6`), les slugs/URLs, les balises sémantiques, ni les classes Tailwind / styles CSS.
   - Le client ne modifie que le **contenu** (textes, images, textes `alt`, icônes autorisées, métadonnées SEO) — il ne peut jamais casser le design ni le référencement.

6. **SEO des pages (obligatoire) & Gestion du Blog (conditionnelle) dans `EditorBar`.**
   - Passe **systématiquement** `initialSeoPages` (`{ label, scope, url, seoTitle, seoDescription }[]`) avec **au minimum la page d'accueil (`/`)** à `<EditorBar>` dans `src/app/layout.tsx` pour activer **« SEO des pages »** (`SeoEditorModal`).
   - **Blog & Articles (toujours affiché dès le départ + verrouillage inline strict)** : les 4 menus (**Modifier le Header**, **Modifier le Footer**, **Gérer le blog**, **SEO des pages**) sont toujours visibles dans `EditorBar`. Dans `src/app/layout.tsx`, charge **toujours** le scope `articles` (fallback `{ categories: [], items: [] }`) et passe `initialArticles`, `initialCategories` et `blogScope="articles"` à `<EditorBar>`. Tant qu'il n'y a aucun article, la modale **« Gérer le blog »** affiche *« Vous n'avez pas encore d'articles de blog sur votre site web »* ; dès qu'un blog/article est ajouté en cours de dev, il y apparaît **instantanément**. **Règle d'édition stricte** : le **titre**, le **slug** et la **catégorie** s'éditent **uniquement** dans **« Gérer le blog »** (`BlogEditorModal.tsx`), jamais en édition visuelle inline. Sur `/blog`, seul l'en-tête de la page est éditable (cartes en lecture seule + `<ArticleDraftImage>`). Sur `/blog/[slug]`, `title`, `category`, `slug` et `date` sont en HTML simple (non éditables inline) : l'éditeur visuel ne modifie **que le contenu** (`<EditableText>`) et **les images** (`<EditableImage>` avec `position` / `positionPath`, `zoom` / `zoomPath`).

7. **Sécurité & brouillons.**
   - Ne jamais importer `SUPABASE_SERVICE_ROLE_KEY` ni `src/coreai-cms/supabase.ts` admin dans un composant client (`"use client"`).
   - Conserver le mode brouillon par défaut sur le serveur MCP (`MCP_ALLOW_DIRECT_PUBLISH=false`).
   - Ne jamais autoriser les uploads SVG ni les suppressions destructives sans validation serveur explicite.

---

## Modèle minimal d'une nouvelle section

```tsx
import { EditableImage, EditableSection, EditableText } from "@/coreai-cms/components";
import { getContentOrFallback } from "@/coreai-cms/storage";

export async function HeroSection() {
  const scope = "home";
  const data = await getContentOrFallback(scope, {
    hero: {
      title: "Titre principal par défaut",
      subtitle: "Sous-titre par défaut",
      image: "/images/hero.webp",
      imageAlt: "Description SEO de l'image",
    },
  });

  return (
    <EditableSection scope={scope} label="Section Hero" id="hero" className="py-20">
      <EditableText
        scope={scope}
        path="hero.title"
        value={data.hero.title}
        as="h1"
        label="Titre principal (H1)"
        required
        className="text-4xl font-bold tracking-tight"
      />
      <EditableText
        scope={scope}
        path="hero.subtitle"
        value={data.hero.subtitle}
        as="p"
        label="Sous-titre"
        className="mt-4 text-lg text-slate-600"
      />
      <EditableImage
        scope={scope}
        path="hero.image"
        altPath="hero.imageAlt"
        src={data.hero.image}
        alt={data.hero.imageAlt}
        label="Image principale"
        className="mt-8 w-full rounded-xl object-cover"
      />
    </EditableSection>
  );
}
```
