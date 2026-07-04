// This file handles WHERE uploaded photos are saved.
//
// It now uploads photos to an AWS S3 bucket (cloud storage) instead of the
// local "uploads/" folder. Thanks to keeping all storage logic in this one
// file, the rest of the app barely changed: the post route just calls
// saveImage() and gets back a public URL to store in the database.

import multer from "multer";
import path from "path";
import crypto from "crypto";
import dotenv from "dotenv";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

// Make sure environment variables (AWS keys, region, bucket) are loaded.
dotenv.config();

// Keep the uploaded file in memory (as bytes) so we can forward it straight
// to S3, instead of first writing it to disk.
const storage = multer.memoryStorage();

// Only allow image files through. Anything else is rejected.
function fileFilter(
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true); // accept the file
  } else {
    cb(new Error("Only image files are allowed."));
  }
}

// The configured multer middleware used in the post route. It reads a single
// uploaded file from a form field named "image" and caps the size at 5 MB.
export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

// The S3 client. It automatically picks up your AWS credentials from the
// environment variables AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.
const s3 = new S3Client({ region: process.env.AWS_REGION });

const BUCKET = process.env.S3_BUCKET as string;

// Upload one image file to S3 and return its public URL.
// The URL is what we save in the database and what the frontend loads.
export async function saveImage(file: Express.Multer.File): Promise<string> {
  // A random, unique name keeps two uploads from overwriting each other.
  const key = `${crypto.randomBytes(16).toString("hex")}${path.extname(
    file.originalname
  )}`;

  // PutObjectCommand uploads the file's bytes to the bucket under that name.
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: file.buffer, // the image bytes held in memory
      ContentType: file.mimetype, // so browsers know it's an image
    })
  );

  // The public URL follows S3's standard format. The bucket policy you add
  // in the AWS console is what makes these objects readable by anyone.
  return `https://${BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
}

// Delete one image from S3, given the public URL we stored in the database.
// We recover the object's "key" (its name in the bucket) from the URL's path,
// then ask S3 to remove it. Deleting a key that no longer exists is not an
// error in S3, so this is safe to call even if the file is already gone.
export async function deleteImage(imageUrl: string): Promise<void> {
  // The key is the URL path without its leading slash, e.g.
  // "https://bucket.s3.region.amazonaws.com/abc123.jpg" -> "abc123.jpg".
  const key = decodeURIComponent(new URL(imageUrl).pathname.slice(1));

  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}
