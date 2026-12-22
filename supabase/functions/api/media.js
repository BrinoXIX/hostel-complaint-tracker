// Photos stay private. Mint links only after the API scoped the list to the caller.
import { createClient } from "npm:@supabase/supabase-js@2.95.3";
const storage = createClient(
  Deno.env.get("SUPABASE_URL"),
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } },
).storage;
const name = "hostel-repairs",
  bucket = storage.from(name);
export const ready = () => true;
export async function photo({ buffer, mimetype }) {
  const type = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
  }[mimetype];
  const ok =
    type === "png"
      ? buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"
      : type === "jpg"
        ? buffer.subarray(0, 3).toString("hex") === "ffd8ff"
        : type === "webp" &&
          buffer.subarray(0, 4).toString() === "RIFF" &&
          buffer.subarray(8, 12).toString() === "WEBP";
  if (!ok) throw Object.assign(Error("Invalid image"), { status: 400 });
  const { data: existing } = await storage.getBucket(name);
  if (!existing)
    await storage.createBucket(name, {
      public: false,
      fileSizeLimit: 2097152,
      allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
    });
  const key = crypto.randomUUID() + "." + type;
  const { error } = await bucket.upload(key, buffer, { contentType: mimetype });
  if (error) throw Error("Photo upload failed");
  return { imageUrl: key, imagePublicId: key };
}
export async function destroy(id) {
  const { error } = await bucket.remove([id]);
  if (error) throw Error("Photo deletion failed");
}
export async function signImages(data) {
  const photos = data.items.filter((i) => i.imageUrl);
  if (!photos.length) return data;
  const result = await bucket.createSignedUrls(
    photos.map((i) => i.imageUrl),
    900,
  );
  photos.forEach(
    (item, i) => (item.imageUrl = result.data?.[i]?.signedUrl ?? null),
  );
  return data;
}
