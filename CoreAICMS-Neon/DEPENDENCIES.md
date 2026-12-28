# Dépendances requises par `CoreAICMS-Neon`

`CoreAICMS-Neon` repose sur **Next.js (App Router)**, **Neon Serverless Postgres (`@neondatabase/serverless`)**, un stockage médias **S3-compatible (`@aws-sdk/client-s3`)** et un jeu minimal de dépendances éprouvées.

## Dépendances npm

| Paquet | Rôle |
| :--- | :--- |
| `@neondatabase/serverless` | Client PostgreSQL serverless Neon (requêtes SQL paramétrées anti-injection côté serveur) |
| `@aws-sdk/client-s3` | Client S3-compatible pour l'upload et la liste des médias (Neon Object Storage ou Cloudflare R2) |
| `server-only` | Garde-fou Next.js garantissant que `neon.ts`, `s3.ts`, `storage.ts`, `pages.ts` et `auth.ts` ne sont jamais importés dans le bundle client |
| `zod` | Validation stricte des payloads sur les routes API `/api/coreai-cms/*` |
| `lucide-react` | Icônes UI de la barre d'édition, modales et composant `EditableIcon` |
| `next` (App Router 14+) | Routes API, cookies serveur `next/headers`, `next/cache` (`unstable_cache`, `revalidateTag`, `revalidatePath`), `next/navigation` |
| `react` / `react-dom` (18 ou 19) | Composants clients et contexte `EditorProvider` |
| `tailwindcss` (v3 ou v4) | Styles de la page `/edit`, barre d'édition et modales |

### Commande d'installation

```bash
npm install @neondatabase/serverless @aws-sdk/client-s3 server-only zod lucide-react
```

## APIs Node.js natives utilisées
- `node:crypto` (HMAC-SHA256, `timingSafeEqual`, `randomBytes`)
- `node:dns/promises` (résolution DNS anti-SSRF sur `upload_image_from_url`)
- `node:path` / `node:fs` (sanitisation de noms de fichiers et scripts d'audit `scripts/`)

Aucune dépendance Supabase ni service CMS payant n'est requis.
