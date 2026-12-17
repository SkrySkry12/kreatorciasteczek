import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand, CreateMultipartUploadCommand, UploadPartCommand, CompleteMultipartUploadCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { createS3Client, getBucketConfig } from './aws-config'
import { sanitizeFileName } from './security'

// Inline serwujemy tylko bezpieczne obrazy rastrowe. Wszystko inne
// (PDF/AI/EPS, ewentualne stare SVG) idzie jako załącznik do pobrania,
// żeby plik klienta nigdy nie wykonał się w przeglądarce admina.
function shouldServeInline(contentType: string): boolean {
  return contentType === 'image/png' || contentType === 'image/jpeg' || contentType === 'image/jpg'
}

// Upload logo jest ZAWSZE prywatny — klient nie decyduje o widoczności.
// `size` jest wiązany z podpisem (ContentLength), więc presigned URL
// przyjmie tylko plik o dokładnie zadeklarowanym rozmiarze.
export async function generatePresignedUploadUrl(
  fileName: string,
  contentType: string,
  size: number
): Promise<{ uploadUrl: string; cloud_storage_path: string }> {
  const s3 = createS3Client()
  const { bucketName, folderPrefix } = getBucketConfig()
  const safeName = sanitizeFileName(fileName)
  const cloud_storage_path = `${folderPrefix}uploads/${Date.now()}-${safeName}`

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
    ContentType: contentType,
    ContentLength: size,
  })

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 })
  return { uploadUrl, cloud_storage_path }
}

export async function initiateMultipartUpload(
  fileName: string,
  contentType: string
): Promise<{ uploadId: string; cloud_storage_path: string }> {
  const s3 = createS3Client()
  const { bucketName, folderPrefix } = getBucketConfig()
  const safeName = sanitizeFileName(fileName)
  const cloud_storage_path = `${folderPrefix}uploads/${Date.now()}-${safeName}`

  const command = new CreateMultipartUploadCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
    ContentType: contentType,
  })

  const response = await s3.send(command)
  return { uploadId: response.UploadId ?? '', cloud_storage_path }
}

export async function getPresignedUrlForPart(
  cloud_storage_path: string,
  uploadId: string,
  partNumber: number
): Promise<string> {
  const s3 = createS3Client()
  const { bucketName } = getBucketConfig()
  const command = new UploadPartCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
    UploadId: uploadId,
    PartNumber: partNumber,
  })
  return getSignedUrl(s3, command, { expiresIn: 3600 })
}

export async function completeMultipartUpload(
  cloud_storage_path: string,
  uploadId: string,
  parts: { ETag: string; PartNumber: number }[]
): Promise<void> {
  const s3 = createS3Client()
  const { bucketName } = getBucketConfig()
  const command = new CompleteMultipartUploadCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
    UploadId: uploadId,
    MultipartUpload: { Parts: parts },
  })
  await s3.send(command)
}

export async function getFileUrl(
  cloud_storage_path: string,
  contentType: string,
  // Parametr zachowany dla zgodności wywołań, ale ignorowany:
  // pliki logo zawsze serwujemy przez podpisany, czasowy URL.
  _isPublic = false
): Promise<string> {
  const { bucketName } = getBucketConfig()
  const s3 = createS3Client()
  const command = new GetObjectCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
    ResponseContentDisposition: shouldServeInline(contentType) ? 'inline' : 'attachment',
  })
  return getSignedUrl(s3, command, { expiresIn: 3600 })
}

export async function deleteFile(cloud_storage_path: string): Promise<void> {
  const s3 = createS3Client()
  const { bucketName } = getBucketConfig()
  const command = new DeleteObjectCommand({
    Bucket: bucketName,
    Key: cloud_storage_path,
  })
  await s3.send(command)
}

// --- Weryfikacja sygnatury pliku (magic bytes) ---
// Rozszerzenie i Content-Type deklaruje klient, więc przy zamówieniu warto
// sprawdzić pierwsze bajty obiektu w storage. Funkcja NIE jest jeszcze
// podpięta w endpointach zamówień — robi to agent główny.

export type MagicBytesKind = 'png' | 'jpeg' | 'pdf'

// Sygnatury na początku pliku (offset 0). Uwaga: %PDF- dla plików AI
// (nowoczesne AI to PDF) też przejdzie jako 'pdf'; EPS (%!PS) nie przejdzie
// żadnej z tych sygnatur.
const MAGIC_BYTES: Record<MagicBytesKind, readonly number[]> = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  jpeg: [0xff, 0xd8, 0xff],
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d], // "%PDF-"
}

const MAGIC_BYTES_READ_LENGTH = 8 // długość najdłuższej sygnatury (PNG)

// Czyta co najwyżej `length` pierwszych bajtów body odpowiedzi S3, bez
// ściągania całego obiektu (gdyby storage zignorował nagłówek Range).
async function readFirstBytes(body: unknown, length: number): Promise<Uint8Array> {
  if (!body) return new Uint8Array(0)

  const stream = body as AsyncIterable<Uint8Array>
  if (typeof stream[Symbol.asyncIterator] === 'function') {
    const chunks: Uint8Array[] = []
    let total = 0
    for await (const chunk of stream) {
      const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk as ArrayBuffer)
      chunks.push(bytes)
      total += bytes.length
      if (total >= length) break
    }
    const out = new Uint8Array(Math.min(total, length))
    let offset = 0
    for (const chunk of chunks) {
      const slice = chunk.subarray(0, out.length - offset)
      out.set(slice, offset)
      offset += slice.length
      if (offset >= out.length) break
    }
    return out
  }

  const withTransform = body as {
    transformToByteArray?: () => Promise<Uint8Array>
  }
  if (typeof withTransform.transformToByteArray === 'function') {
    const all = await withTransform.transformToByteArray()
    return all.subarray(0, length)
  }

  return new Uint8Array(0)
}

/**
 * Sprawdza, czy obiekt pod `path` zaczyna się sygnaturą oczekiwanego typu.
 * `expectedKind` może być jednym typem albo listą dopuszczalnych typów
 * (np. ['png', 'jpeg'] dla logo z kreatora, 'png' dla podglądu, 'pdf' dla
 * logo PDF/AI). Pobiera tylko pierwsze bajty (Range GET).
 *
 * Fail-closed: zwraca false dla pustej ścieżki/listy typów, braku obiektu,
 * za krótkiego pliku, niezgodnej sygnatury i każdego błędu S3. Nigdy nie rzuca.
 */
export async function verifyObjectMagicBytes(
  path: string,
  expectedKind: MagicBytesKind | readonly MagicBytesKind[]
): Promise<boolean> {
  const kinds: readonly MagicBytesKind[] = Array.isArray(expectedKind)
    ? expectedKind
    : [expectedKind]
  if (!path || kinds.length === 0) return false

  try {
    const s3 = createS3Client()
    const { bucketName } = getBucketConfig()
    const response = await s3.send(
      new GetObjectCommand({
        Bucket: bucketName,
        Key: path,
        Range: `bytes=0-${MAGIC_BYTES_READ_LENGTH - 1}`,
      })
    )
    const head = await readFirstBytes(response.Body, MAGIC_BYTES_READ_LENGTH)
    return kinds.some((kind) => {
      const signature = MAGIC_BYTES[kind]
      return (
        head.length >= signature.length &&
        signature.every((byte, i) => head[i] === byte)
      )
    })
  } catch {
    return false
  }
}
