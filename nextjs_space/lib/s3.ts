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
