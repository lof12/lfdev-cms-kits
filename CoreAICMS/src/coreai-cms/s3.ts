import "server-only";
import {
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export interface S3Config {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicUrl: string;
  region: string;
}

let cachedClient: S3Client | null = null;
let cachedEndpoint = "";

export function isS3Configured(): boolean {
  const endpoint =
    process.env.S3_ENDPOINT?.trim() || process.env.AWS_ENDPOINT_URL_S3?.trim();
  const bucket =
    process.env.S3_BUCKET?.trim() || process.env.AWS_S3_BUCKET?.trim();
  const accessKeyId =
    process.env.S3_ACCESS_KEY_ID?.trim() ||
    process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey =
    process.env.S3_SECRET_ACCESS_KEY?.trim() ||
    process.env.AWS_SECRET_ACCESS_KEY?.trim();
  const publicUrl =
    process.env.S3_PUBLIC_URL?.trim() || process.env.AWS_PUBLIC_URL?.trim();

  return Boolean(endpoint && bucket && accessKeyId && secretAccessKey && publicUrl);
}

export function getS3Config(): S3Config {
  const endpoint = (
    process.env.S3_ENDPOINT?.trim() ||
    process.env.AWS_ENDPOINT_URL_S3?.trim() ||
    ""
  ).replace(/\/+$/, "");
  const bucket =
    process.env.S3_BUCKET?.trim() || process.env.AWS_S3_BUCKET?.trim() || "";
  const accessKeyId =
    process.env.S3_ACCESS_KEY_ID?.trim() ||
    process.env.AWS_ACCESS_KEY_ID?.trim() ||
    "";
  const secretAccessKey =
    process.env.S3_SECRET_ACCESS_KEY?.trim() ||
    process.env.AWS_SECRET_ACCESS_KEY?.trim() ||
    "";
  const publicUrl = (
    process.env.S3_PUBLIC_URL?.trim() ||
    process.env.AWS_PUBLIC_URL?.trim() ||
    ""
  ).replace(/\/+$/, "");
  const region = endpoint.includes("r2.cloudflarestorage.com")
    ? process.env.S3_REGION?.trim() || "auto"
    : process.env.S3_REGION?.trim() ||
      process.env.AWS_REGION?.trim() ||
      "auto";

  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicUrl) {
    throw new Error(
      "Configuration S3 incomplète (S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_URL). Consultez CoreAICMS/env.example."
    );
  }

  if (
    endpoint.includes("xxxxxxxxxxxx") ||
    publicUrl.includes("exemple.fr") ||
    publicUrl.includes("example.com")
  ) {
    throw new Error(
      "Stockage S3 non configuré : remplacez les valeurs d'exemple (S3_ENDPOINT, S3_PUBLIC_URL et clés) dans .env.local par vos vrais identifiants Cloudflare R2."
    );
  }

  return { endpoint, bucket, accessKeyId, secretAccessKey, publicUrl, region };
}

/**
 * Client S3-compatible optionnel (serveur uniquement) — Cloudflare R2 / S3.
 * Si non configuré dans CoreAICMS, fallback automatique sur Supabase Storage.
 */
export function getS3Client(): { client: S3Client; config: S3Config } {
  const config = getS3Config();
  if (!cachedClient || cachedEndpoint !== config.endpoint) {
    cachedClient = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      forcePathStyle: true,
    });
    cachedEndpoint = config.endpoint;
  }
  return { client: cachedClient, config };
}

export function buildS3PublicUrl(key: string): string {
  const { publicUrl, endpoint, bucket } = getS3Config();
  const base = publicUrl === endpoint ? `${publicUrl}/${bucket}` : publicUrl;
  return `${base}/${encodeURIComponent(key).replace(/%2F/g, "/")}`;
}

export async function s3ListObjects(limit = 200): Promise<string[]> {
  const { client, config } = getS3Client();
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: config.bucket,
      MaxKeys: limit,
    })
  );
  return (res.Contents ?? [])
    .map((obj) => obj.Key || "")
    .filter(Boolean);
}

export async function s3UploadObject(
  key: string,
  body: Buffer,
  contentType: string
): Promise<string> {
  const { client, config } = getS3Client();
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  return buildS3PublicUrl(key);
}
