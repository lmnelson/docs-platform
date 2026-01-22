import {
  S3Client,
  PutObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
  CreateBucketCommand,
  PutBucketWebsiteCommand,
  PutBucketPolicyCommand,
  HeadBucketCommand,
} from "@aws-sdk/client-s3"

const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
})

const bucketPrefix = process.env.AWS_S3_BUCKET_PREFIX || "docs-platform"

export function getBucketName(subdomain: string): string {
  return `${bucketPrefix}-${subdomain}`
}

export async function ensureBucketExists(bucketName: string): Promise<void> {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: bucketName }))
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "name" in error &&
      error.name === "NotFound"
    ) {
      // Create the bucket
      await s3Client.send(
        new CreateBucketCommand({
          Bucket: bucketName,
        })
      )

      // Configure bucket for static website hosting
      await s3Client.send(
        new PutBucketWebsiteCommand({
          Bucket: bucketName,
          WebsiteConfiguration: {
            IndexDocument: { Suffix: "index.html" },
            ErrorDocument: { Key: "index.html" },
          },
        })
      )

      // Set bucket policy for public read access
      const policy = {
        Version: "2012-10-17",
        Statement: [
          {
            Sid: "PublicReadGetObject",
            Effect: "Allow",
            Principal: "*",
            Action: "s3:GetObject",
            Resource: `arn:aws:s3:::${bucketName}/*`,
          },
        ],
      }

      await s3Client.send(
        new PutBucketPolicyCommand({
          Bucket: bucketName,
          Policy: JSON.stringify(policy),
        })
      )
    } else {
      throw error
    }
  }
}

export async function uploadFiles(
  bucketName: string,
  files: Map<string, string>
): Promise<void> {
  // Upload all files in parallel
  const uploadPromises = Array.from(files.entries()).map(([key, content]) => {
    const contentType = key.endsWith(".html")
      ? "text/html"
      : key.endsWith(".css")
        ? "text/css"
        : key.endsWith(".js")
          ? "application/javascript"
          : "text/plain"

    return s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: content,
        ContentType: contentType,
      })
    )
  })

  await Promise.all(uploadPromises)
}

export async function clearBucket(bucketName: string): Promise<void> {
  // List all objects
  const listResponse = await s3Client.send(
    new ListObjectsV2Command({
      Bucket: bucketName,
    })
  )

  if (!listResponse.Contents || listResponse.Contents.length === 0) {
    return
  }

  // Delete all objects
  await s3Client.send(
    new DeleteObjectsCommand({
      Bucket: bucketName,
      Delete: {
        Objects: listResponse.Contents.map((obj) => ({ Key: obj.Key! })),
      },
    })
  )
}

export async function publishSite(
  subdomain: string,
  files: Map<string, string>
): Promise<{ bucketName: string; websiteUrl: string }> {
  const bucketName = getBucketName(subdomain)

  // Ensure bucket exists with proper configuration
  await ensureBucketExists(bucketName)

  // Clear existing files
  await clearBucket(bucketName)

  // Upload new files
  await uploadFiles(bucketName, files)

  const region = process.env.AWS_REGION || "us-east-1"
  const websiteUrl = `http://${bucketName}.s3-website-${region}.amazonaws.com`

  return {
    bucketName,
    websiteUrl,
  }
}
