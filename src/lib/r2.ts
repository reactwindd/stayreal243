import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const ALLOWED_RECEIPT_MIMES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
] as const;

export const ALLOWED_PRODUCT_IMAGE_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_PRESIGNED_EXPIRY_SECONDS = 900; // 15 minutes

function getR2Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error("Cloudflare R2 environment variables are not configured.");
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
  });

  return { client, bucket };
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );
}

/**
 * Verify file signature (magic bytes) against declared MIME type
 * so spoofed extensions or Content-Type headers are rejected.
 */
export function validateReceiptBytes(
  bytes: Uint8Array,
  declaredMime: string
): boolean {
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_RECEIPT_BYTES) {
    return false;
  }

  if (declaredMime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  if (declaredMime === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }

  if (declaredMime === "application/pdf") {
    return (
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46
    );
  }

  if (declaredMime === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }

  return false;
}

export async function uploadPrivateReceipt(params: {
  orderId: string;
  fileName: string;
  mimeType: string;
  body: Uint8Array;
}): Promise<string> {
  if (
    !ALLOWED_RECEIPT_MIMES.includes(
      params.mimeType as (typeof ALLOWED_RECEIPT_MIMES)[number]
    )
  ) {
    throw new Error("Unsupported receipt MIME type. Use JPG, PNG, or PDF.");
  }

  if (!validateReceiptBytes(params.body, params.mimeType)) {
    throw new Error("Receipt failed size (max 5MB) or file signature check.");
  }

  const { client, bucket } = getR2Client();
  const ext =
    params.mimeType === "application/pdf"
      ? "pdf"
      : params.mimeType === "image/png"
        ? "png"
        : "jpg";
  const key = `receipts/${params.orderId}/${crypto.randomUUID()}.${ext}`;

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: params.body,
      ContentType: params.mimeType,
      ContentDisposition: "inline",
    })
  );

  return key;
}

export async function getReceiptPresignedUrl(
  key: string,
  expiresInSeconds = MAX_PRESIGNED_EXPIRY_SECONDS
): Promise<string> {
  const boundedExpiry = Math.min(
    Math.max(60, expiresInSeconds),
    MAX_PRESIGNED_EXPIRY_SECONDS
  );
  const { client, bucket } = getR2Client();

  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
    { expiresIn: boundedExpiry }
  );
}

export async function getR2ObjectBytes(key: string): Promise<{
  body: ReadableStream<Uint8Array> | Uint8Array;
  contentType: string;
  contentLength?: number;
} | null> {
  const { client, bucket } = getR2Client();
  const result = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  );

  if (!result.Body) return null;

  const stream =
    typeof result.Body.transformToWebStream === "function"
      ? (result.Body.transformToWebStream() as ReadableStream<Uint8Array>)
      : await result.Body.transformToByteArray();

  return {
    body: stream,
    contentType: result.ContentType || "image/jpeg",
    contentLength: result.ContentLength,
  };
}

export async function uploadProductPhoto(params: {
  mimeType: string;
  body: Uint8Array;
}): Promise<string> {
  if (
    !ALLOWED_PRODUCT_IMAGE_MIMES.includes(
      params.mimeType as (typeof ALLOWED_PRODUCT_IMAGE_MIMES)[number]
    )
  ) {
    throw new Error("Unsupported image type. Use JPG, PNG, or WEBP.");
  }

  if (!validateReceiptBytes(params.body, params.mimeType)) {
    throw new Error("Image failed size (max 5MB) or file signature check.");
  }

  const { client, bucket } = getR2Client();
  const ext =
    params.mimeType === "image/png"
      ? "png"
      : params.mimeType === "image/webp"
        ? "webp"
        : "jpg";
  const key = `products/${crypto.randomUUID()}.${ext}`;

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: params.body,
      ContentType: params.mimeType,
      ContentDisposition: "inline",
    })
  );

  return key;
}
