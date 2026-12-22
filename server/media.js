import sharp from "sharp";
import { v2 as cloud } from "cloudinary";
export function ready() {
  const env = process.env;
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = env;
  const configured = cloud_name && api_key && api_secret;
  if (configured)
    cloud.config({ cloud_name, api_key, api_secret, secure: true });
  return Boolean(configured);
}
const formats = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
};
export async function photo(file) {
  let buffer;
  try {
    const img = sharp(file.buffer, { limitInputPixels: 25000000 });
    if ((await img.metadata()).format !== formats[file.mimetype]) throw Error();
    buffer = await img
      .rotate()
      .resize({ width: 2000, withoutEnlargement: true })
      .webp()
      .toBuffer();
  } catch {
    throw Object.assign(Error("Invalid or oversized image"), { status: 400 });
  }
  if (!ready())
    return {
      warning:
        "Photo storage is unavailable. Complaint saved without the photo.",
    };
  const asset = await new Promise((resolve, reject) =>
    cloud.uploader
      .upload_stream({ folder: "hostel" }, (err, r) =>
        err ? reject(Error("Upload failed")) : resolve(r),
      )
      .end(buffer),
  );
  return { imageUrl: asset.secure_url, imagePublicId: asset.public_id };
}

export function destroy(id) {
  return cloud.uploader.destroy(id, { invalidate: true });
}
export async function signImages(data) {
  return data;
}
