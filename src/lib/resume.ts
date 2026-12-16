import { Linking } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { supabase } from "./supabase";
import { tr } from "./i18n";

export interface UploadedResume {
  path: string;
  name: string;
}

// Lets the user pick a PDF and uploads it to the private "resumes" bucket.
// Returns null if the user cancelled. Throws an Error with a readable message on problems.
export async function pickAndUploadResume(userId: string): Promise<UploadedResume | null> {
  const res = await DocumentPicker.getDocumentAsync({
    type: "application/pdf",
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets || res.assets.length === 0) return null;

  const file = res.assets[0];
  const name = file.name || "resume.pdf";
  if (!name.toLowerCase().endsWith(".pdf")) throw new Error(tr("Please choose a PDF file."));
  if (file.size && file.size > 5 * 1024 * 1024)
    throw new Error(tr("The PDF is larger than 5 MB. Please choose a smaller file."));

  const path = await uploadPdfFromUri(userId, file.uri);
  return { path, name };
}

// Reads a local PDF file and uploads it to the private "resumes" bucket.
// Newer Expo versions reject the old FormData {uri,...} trick ("Unsupported FormDataPart"),
// so we read the file bytes and upload them directly.
export async function uploadPdfFromUri(userId: string, uri: string): Promise<string> {
  const path = `${userId}/${Date.now()}.pdf`;
  let bytes: ArrayBuffer;
  try {
    const { File } = require("expo-file-system");
    bytes = await new File(uri).arrayBuffer();
  } catch {
    const r = await fetch(uri);
    bytes = await r.arrayBuffer();
  }
  const { error } = await supabase.storage
    .from("resumes")
    .upload(path, bytes, { contentType: "application/pdf" });
  if (error) throw new Error(error.message);
  return path;
}

// Opens a resume in the phone's PDF viewer / browser through a temporary private link.
export async function openResume(path: string) {
  const { data, error } = await supabase.storage.from("resumes").createSignedUrl(path, 600);
  if (error || !data?.signedUrl) throw new Error(error?.message ?? tr("Could not open the file."));
  await Linking.openURL(data.signedUrl);
}
