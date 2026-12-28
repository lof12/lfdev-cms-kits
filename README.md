# `lfdev-cms-kits`

Cinq kits CMS **ultra-rapides, légers, gratuits et prêts à l'emploi** pour modifier facilement les textes, images et pages de votre site **Next.js / Vercel** directement en ligne, sans coder.

## Lequel choisir ?

- **Site vitrine existant** (déjà codé, sur GitHub + Vercel) → **[`FastAICMS/`](./FastAICMS/)** *(zéro base de données, tout est sauvegardé sur GitHub)*.
- **Site dynamique / e-commerce existant** (déjà codé, avec Supabase) → **[`PowerAICMS/`](./PowerAICMS/)**.
- **Nouveau site vitrine sans BDD** (démarrage à zéro, CMS-First) → **[`LiteAICMS/`](./LiteAICMS/)** *(JSON + API GitHub)*.
- **Nouveau site complet sur Supabase** (démarrage à zéro, CMS-First) → **[`CoreAICMS/`](./CoreAICMS/)** *(Postgres + Storage + RLS)*.
- **Nouveau site complet sur Neon** (démarrage à zéro, CMS-First) → **[`CoreAICMS-Neon/`](./CoreAICMS-Neon/)** *(Neon Serverless Postgres + stockage S3-compatible)*.

## Tableau comparatif des 5 kits

| Critère | [`FastAICMS/`](./FastAICMS/) | [`PowerAICMS/`](./PowerAICMS/) | [`LiteAICMS/`](./LiteAICMS/) | [`CoreAICMS/`](./CoreAICMS/) | [`CoreAICMS-Neon/`](./CoreAICMS-Neon/) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Moment d'installation** | Greffé après coup (site existant) | Greffé après coup (site existant) | Starter **CMS-First** (avant le dev) | Starter **CMS-First** (avant le dev) | Starter **CMS-First** (avant le dev) |
| **Stockage** | JSON + API GitHub | Supabase Postgres (JSONB) | JSON (`src/content/`) + API GitHub | Supabase Postgres (`cms_content`, `cms_pages`, `cms_globals`) | **Neon Serverless Postgres** (`@neondatabase/serverless`) |
| **Médias** | `public/media/` (GitHub) | Supabase Storage (`cms-media`) | `public/media/` (GitHub) | Supabase Storage (`cms-media`) | S3-compatible (**Neon Object Storage** / **Cloudflare R2** via `@aws-sdk/client-s3`) |
| **Mise en ligne** | ~30 s (rebuild Vercel) | Instantanée (`< 1 s`, `revalidateTag`) | ~30 s (rebuild Vercel) | Instantanée (`< 1 s`, `revalidateTag`) | Instantanée (`< 1 s`, `revalidateTag`) |
| **Routes API** | `/api/fastai-cms/*` | `/api/powerai-cms/*` | `/api/liteai-cms/*` | `/api/coreai-cms/*` | `/api/coreai-cms/*` |
| **Brouillons MCP** | `mcp-drafts.json` (par défaut) | `cms_drafts` (`MCP_ALLOW_DIRECT_PUBLISH=false`) | `mcp-drafts.json` (par défaut) | `cms_drafts` (`MCP_ALLOW_DIRECT_PUBLISH=false`) | `cms_drafts` (`MCP_ALLOW_DIRECT_PUBLISH=false`) |
| **`CMS_RULES.md`** | Non | Non | **Oui** (`AGENTS.md` / `.cursorrules`) | **Oui** (`AGENTS.md` / `.cursorrules`) | **Oui** (`AGENTS.md` / `.cursorrules`) |

## Installation en 30 secondes (même sans savoir coder)

1. Téléchargez ce dépôt (**Code → Download ZIP**) et copiez le dossier choisi (**`FastAICMS/`**, **`PowerAICMS/`**, **`LiteAICMS/`**, **`CoreAICMS/`** ou **`CoreAICMS-Neon/`**) à la racine de votre projet Next.js.
2. Ouvrez votre projet dans **Antigravity** ou **Cursor**.
3. Copiez-collez ce message dans le chat de l'IA :

```text
Lis le fichier FastAICMS/INSTALL_PROMPT.md et suis toutes les étapes pour installer le CMS sur mon site. Explique-moi simplement ce que tu fais et ce que je dois copier sur Vercel.
```

*(Adaptez le chemin selon votre kit : `PowerAICMS/INSTALL_PROMPT.md`, `LiteAICMS/INSTALL_PROMPT.md`, `CoreAICMS/INSTALL_PROMPT.md` ou `CoreAICMS-Neon/INSTALL_PROMPT.md`.)*

## Standards communs

- **Poids plume (`< 1 Mo`)** : aucune dépendance lourde, zéro back-office usine à gaz.
- **Édition visuelle `/edit`** : édition inline directement sur les vraies pages du site, avec hiérarchie `Hn`, slugs/URLs et classes Tailwind verrouillés.
- **Connecteur MCP (`/api/mcp`)** : mode **brouillon par défaut** (aucune publication directe via l'IA sans validation), zéro suppression destructive.
- **Sécurité renforcée** : session `HttpOnly` signée **HMAC-SHA256**, anti-force brute, honeypot / **Turnstile** (PoW SHA-256 locale sur les starters), validation stricte **Zod**, blocage SVG / SSRF, et **RLS Supabase** (`service_role` uniquement pour les écritures) côté `PowerAICMS` et `CoreAICMS`.
- **Variantes autonomes** : **`CoreAICMS`** (Supabase) et **`CoreAICMS-Neon`** (Neon) sont deux dossiers distincts et totalement indépendants.

## Arborescence globale

```text
lfdev-cms-kits/
├── FastAICMS/       # Greffé après coup — JSON + API GitHub
├── PowerAICMS/      # Greffé après coup — Supabase (Postgres + Storage + RLS)
├── LiteAICMS/       # Starter CMS-First — JSON + API GitHub + CMS_RULES.md
├── CoreAICMS/       # Starter CMS-First — Supabase + cms_pages + cms_globals + CMS_RULES.md
├── CoreAICMS-Neon/  # Starter CMS-First — Neon Postgres + S3 (R2 / Neon Storage) + CMS_RULES.md
├── LICENSE
└── README.md
```

## En savoir plus

- 🇫🇷 **[Présentation et guide complet sur LF Development](https://www.lfdevelopment.fr/editeur-visuel-site-next-js/)**
- 🇬🇧 **[Full overview and guide on LF Development](https://www.lfdevelopment.fr/en/visual-editor-next-js-site/)**

## Licence

Distribué gratuitement sous licence **[MIT](./LICENSE)** (utilisation personnelle et commerciale autorisée).
