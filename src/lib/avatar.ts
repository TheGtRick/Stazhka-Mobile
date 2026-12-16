import * as DocumentPicker from "expo-document-picker";
import { supabase } from "./supabase";
import { tr } from "./i18n";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 2 * 1024 * 1024;

// Lets the user pick a photo and uploads it to the public "avatars" bucket (own folder only).
// Returns the public URL, or null if the user cancelled. Throws an Error with a readable message on problems.
export async function pickAndUploadAvatar(userId: string): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: Object.keys(TYPES),
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets || res.assets.length === 0) return null;

  const file = res.assets[0];
  const name = (file.name || "").toLowerCase();
  const type =
    file.mimeType && TYPES[file.mimeType]
      ? file.mimeType
      : name.endsWith(".png")
      ? "image/png"
      : name.endsWith(".webp")
      ? "image/webp"
      : name.endsWith(".jpg") || name.endsWith(".jpeg")
      ? "image/jpeg"
      : "";
  if (!type) throw new Error(tr("Please choose a JPG, PNG or WebP photo."));
  if (file.size && file.size > MAX) throw new Error(tr("The photo is larger than 2 MB. Please choose a smaller one."));

  let bytes: ArrayBuffer;
  try {
    const { File } = require("expo-file-system");
    bytes = await new File(file.uri).arrayBuffer();
  } catch {
    const r = await fetch(file.uri);
    bytes = await r.arrayBuffer();
  }
  if (bytes.byteLength > MAX) throw new Error(tr("The photo is larger than 2 MB. Please choose a smaller one."));

  const path = `${userId}/${Date.now()}.${TYPES[type]}`;
  const { error } = await supabase.storage.from("avatars").upload(path, bytes, { contentType: type });
  if (error) {
    if (/bucket not found/i.test(error.message)) throw new Error(tr("Photo upload is not set up yet."));
    throw new Error(error.message);
  }
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

// Deletes an old photo of this user (best effort; ignores errors).
export async function removeAvatarFile(userId: string, url: string | null | undefined) {
  const m = url?.match(/\/avatars\/(.+)$/);
  if (!m || !m[1].startsWith(userId + "/")) return;
  await supabase.storage.from("avatars").remove([decodeURIComponent(m[1])]).catch(() => {});
}
