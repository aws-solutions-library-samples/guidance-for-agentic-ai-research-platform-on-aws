import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import z from "zod";
import { requireAuth } from "../context";

// Parse S3 URI into bucket and key
function parseS3Uri(uri: string): { bucket: string; key: string } {
  const s3UriRegex = /^s3:\/\/([^/]+)\/(.+)$/;
  const match = uri.match(s3UriRegex);

  if (!match) {
    throw new Error("Invalid S3 URI format. Expected: s3://bucket/key");
  }

  return {
    bucket: match[1],
    key: match[2],
  };
}

export const getPresignedUrl = requireAuth
  .route({
    method: "POST",
    path: "/s3/presigned-url",
    tags: ["S3"],
    description:
      "Generate a presigned URL for downloading a file from S3. The URL expires in 60 seconds.",
  })
  .input(
    z.object({
      s3Uri: z
        .string()
        .regex(
          /^s3:\/\/[^/]+\/.+$/,
          "Must be a valid S3 URI (s3://bucket/key)"
        ),
    })
  )
  .output(
    z.object({
      url: z.string(),
      expiresIn: z.number(),
      fileName: z.string(),
    })
  )
  .handler(async ({ input }) => {
    try {
      // Parse the S3 URI
      const { bucket, key } = parseS3Uri(input.s3Uri);

      // Extract filename from key
      const fileName = key.split("/").pop() || "download";

      // Encode filename for Content-Disposition header (RFC 5987)
      // This handles non-ASCII characters properly
      const encodedFileName = encodeURIComponent(fileName);

      // Create S3 client
      const s3Client = new S3Client({ region: "us-east-1" });

      // Create command for getting the object
      const command = new GetObjectCommand({
        Bucket: bucket,
        Key: key,
        // Set response headers to force download using RFC 5987 encoding for Unicode support
        ResponseContentDisposition: `attachment; filename="${fileName.replace(
          /[^\x00-\x7F]/g,
          "_"
        )}"; filename*=UTF-8''${encodedFileName}`,
      });

      // Generate presigned URL with 60 second expiration
      const expiresIn = 60;
      const presignedUrl = await getSignedUrl(s3Client, command, {
        expiresIn,
      });

      return {
        url: presignedUrl,
        expiresIn,
        fileName,
      };
    } catch (error) {
      console.error("Error generating presigned URL:", error);
      throw new Error(
        `Failed to generate presigned URL: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  });

export const s3Router = {
  getPresignedUrl,
};
