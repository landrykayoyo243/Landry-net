import { createHash } from "node:crypto";

export type ServerCloudinaryFolder = "projets" | "blog" | "medias";

export async function uploadBufferToCloudinary(params: {
  base64: string;
  mimeType: string;
  folder?: ServerCloudinaryFolder;
}): Promise<{ url: string; publicId: string }> {
  const cloudName = process.env["CLOUDINARY_CLOUD_NAME"]?.trim();
  const apiKey = process.env["CLOUDINARY_API_KEY"]?.trim();
  const apiSecret = process.env["CLOUDINARY_API_SECRET"]?.trim();
  const baseFolder = (process.env["CLOUDINARY_FOLDER"] || "Landry_Media")
    .trim()
    .replace(/^\/+|\/+$/g, "");

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Configuration Cloudinary manquante sur le serveur (CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET).");
  }

  const sub = params.folder ?? "medias";
  const folder = `${baseFolder}/${sub}`;
  const timestamp = Math.floor(Date.now() / 1000);
  const toSign = `folder=${folder}&timestamp=${timestamp}`;
  const signature = createHash("sha1").update(toSign + apiSecret).digest("hex");

  const form = new FormData();
  form.append("file", `data:${params.mimeType};base64,${params.base64}`);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });

  const data = (await res.json().catch(() => ({}))) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.secure_url) {
    throw new Error(data.error?.message || `Erreur Cloudinary HTTP ${res.status}`);
  }

  return {
    url: data.secure_url,
    publicId: data.public_id ?? "",
  };
}
