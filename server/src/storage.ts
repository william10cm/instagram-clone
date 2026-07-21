import multer from "multer";
import path from "path";
import crypto from "crypto";
import dotenv from "dotenv";
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";

dotenv.config();

const storage = multer.memoryStorage();

function fileFilter(
  _req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Only image files are allowed."));
  }
}

export const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

const s3 = new S3Client({ region: process.env.AWS_REGION });

const BUCKET = process.env.S3_BUCKET as string;

export async function saveImage(file: Express.Multer.File): Promise<string> {
  const key = `${crypto.randomBytes(16).toString("hex")}${path.extname(
    file.originalname
  )}`;

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    })
  );

  return `https://${BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
}

export async function deleteImage(imageUrl: string): Promise<void> {
  const key = decodeURIComponent(new URL(imageUrl).pathname.slice(1));

  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}
