import { S3Client } from '@aws-sdk/client-s3'

export function getBucketConfig() {
  return {
    bucketName: process.env.AWS_BUCKET_NAME ?? '',
    folderPrefix: process.env.AWS_FOLDER_PREFIX ?? '',
  }
}

// Tworzy klienta S3. Obsuguje zarwno AWS S3, jak i magazyny kompatybilne
// (np. MinIO) przez AWS_ENDPOINT_URL + path-style.
export function createS3Client() {
  const endpoint = process.env.AWS_ENDPOINT_URL || undefined
  const region = process.env.AWS_REGION || 'us-east-1'
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY

  return new S3Client({
    region,
    // Bez domyślnych checksumów SDK — presigned PUT z przeglądarki do
    // SeaweedFS/MinIO kończył się BadDigest.
    requestChecksumCalculation: 'WHEN_REQUIRED',
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    ...(accessKeyId && secretAccessKey
      ? { credentials: { accessKeyId, secretAccessKey } }
      : {}),
  })
}
