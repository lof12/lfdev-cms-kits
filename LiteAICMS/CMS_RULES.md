# CMS_RULES.md — Règle d'or LiteAICMS (CMS-First, zéro BDD)

> **À copier / inclure dans `AGENTS.md`, `.cursorrules` ou le prompt système du projet dès l'initialisation.**  
> Ces consignes s'appliquent à **chaque page, section et composant** créé ou modifié sur ce site vitrine.

---

## Règles impératives

1. **Zéro contenu en dur dans les composants React / TSX.**
   - Aucun texte métier (titres, sous-titres, paragraphes, boutons, FAQ, témoignages, coordonnées, liens de navigation) ni URL d'image ne doit être codé en dur dans un composant.
   - Les seules chaînes acceptables en dur sont les labels techniques d'accessibilité (`aria-label` génériques), les classes Tailwind et les libellés d'édition (`label="..."`).

2. **Toujours stocker le contenu dans `src/content/*.json`.**
   - Les éléments transverses (logo, nom du site, coordonnées, réseaux, header, footer) vont dans **`src/content/globals.json`** (lu via `getGlobals()`) ou dans les fichiers globaux `src/content/siteSettings.json` et `src/content/navigation.json`.
   - **Header & Footer obligatoirement globaux et sans édition inline** : **jamais** d'édition visuelle inline (`EditableText`, `EditableImage`, `EditableSection`) dans le Header ni le Footer. Ils doivent toujours être rendus en lecture pure depuis les fichiers globaux (`src/content/siteSettings.json` / `src/content/navigation.json`, ou `src/content/globals.json` via `siteFile` / `navFile`, avec `useLiveContentValue` si souhaité pour la prévisualisation en direct) et édités **uniquement** via `ChromeEditorModal` (boutons **« Modifier le Header »** et **« Modifier le Footer »** de `EditorBar`, avec gestion complète des liens de menu : ajout, édition, réorganisation glisser-déposer / flèches, suppression).
   - Le contenu de chaque page va dans **`src/content/pages/<slug>.json`** et est lu via `getPageContent(slug)`.
   - À chaque nouveau champ ou nouvelle section, mets immédiatement à jour le fichier JSON correspondant dans `src/content/`.

3. **Toujours rendre les éléments nativement éditables.**
   - Encapsule chaque nouvelle section (Hero, Features, FAQ, Testimonials, CTA…) dans **`<EditableSection file="pages/home.json" label="...">`** avec un libellé clair en français.
   - Utilise **`<EditableText>`** (barre flottante Gras / Italique / Souligné / couleurs détectées du site + sélecteur libre, avec sanitization HTML XSS stricte) pour tout texte visible.
   - Utilise **`<EditableImage>`** (avec `alt` éditable) pour toute image éditoriale.
   - Utilise **`<EditableIcon>`** pour toute icône modifiable.

4. **Verrouiller la structure, le design et le SEO.**
   - Ne rends **jamais** éditables : la hiérarchie des titres (`h1`–`h6`), les slugs/URLs, les balises sémantiques, ni les classes Tailwind / styles CSS.
   - Le client ne modifie que le **contenu** (textes, images, `alt`, icônes autorisées, métadonnées SEO) — il ne peut jamais casser le design ni le référencement.

5. **SEO des pages (obligatoire) & Gestion du Blog (conditionnelle) dans `EditorBar`.**
   - Passe **systématiquement** `initialSeoPages` (`{ label, file, url, seoTitle, seoDescription }[]`) avec **au minimum la page d'accueil (`/`)** à `<EditorBar>` dans `src/app/layout.tsx` pour activer **« SEO des pages »** (`SeoEditorModal`).
   - **Blog & Articles (toujours affiché dès le départ + verrouillage inline strict)** : les 4 menus (**Modifier le Header**, **Modifier le Footer**, **Gérer le blog**, **SEO des pages**) sont toujours visibles dans `EditorBar`. Dans `src/app/layout.tsx`, charge **toujours** `articles.json` s'il existe (fallback `[]`) et passe `initialArticles`, `initialCategories` et `blogFile="articles.json"` à `<EditorBar>`. Tant qu'il n'y a aucun article, la modale **« Gérer le blog »** affiche *« Vous n'avez pas encore d'articles de blog sur votre site web »* ; dès qu'un blog/article est ajouté en cours de dev, il y apparaît **instantanément**. **Règle d'édition stricte** : le **titre**, le **slug** et la **catégorie** s'éditent **uniquement** dans **« Gérer le blog »** (`BlogEditorModal.tsx`), jamais en édition visuelle inline. Sur `/blog`, seul l'en-tête de la page est éditable (cartes en lecture seule + `<ArticleDraftImage>`). Sur `/blog/[slug]`, `title`, `category`, `slug` et `date` sont en HTML simple (non éditables inline) : l'éditeur visuel ne modifie **que le contenu** (`<EditableText>`) et **les images** (`<EditableImage>` avec `position` / `positionPath`, `zoom` / `zoomPath`).

6. **Sécurité & brouillons.**
   - Ne jamais importer de token GitHub (`GITHUB_TOKEN`) ni de secret serveur (`EDITOR_SECRET`, `MCP_API_KEY`) dans un composant client (`"use client"`).
   - Toutes les modifications IA via MCP passent d'abord par les brouillons (`mcp-drafts.json`) pour validation humaine dans `/edit`.
   - Ne jamais autoriser les uploads SVG ni les suppressions destructives.

---

## Modèle minimal d'une nouvelle section

```tsx
import {
  EditableImage,
  EditableSection,
  EditableText,
} from "@/liteai-cms/components";
import { getPageContent } from "@/liteai-cms/content";

export async function HeroSection() {
  const file = "pages/home.json";
  const page = getPageContent<{
    hero: {
      title: string;
      subtitle: string;
      image: string;
      imageAlt: string;
    };
  }>("home");

  if (!page) return null;

  return (
    <EditableSection file={file} label="Section Hero" id="hero" className="py-20">
      <EditableText
        file={file}
        path="hero.title"
        value={page.hero.title}
        as="h1"
        label="Titre principal (H1)"
        required
        className="text-4xl font-bold tracking-tight"
      />
      <EditableText
        file={file}
        path="hero.subtitle"
        value={page.hero.subtitle}
        as="p"
        label="Sous-titre"
        className="mt-4 text-lg text-slate-600"
      />
      <EditableImage
        file={file}
        path="hero.image"
        altPath="hero.imageAlt"
        src={page.hero.image}
        alt={page.hero.imageAlt}
        label="Image principale"
        className="mt-8 w-full rounded-xl object-cover"
      />
    </EditableSection>
  );
}
```
