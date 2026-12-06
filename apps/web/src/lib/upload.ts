import { supabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/client";

/**
 * Envoi d'un fichier vers le stockage Supabase avec suivi de progression.
 * (Le SDK n'expose pas la progression : on passe par XMLHttpRequest.)
 * Les règles d'accès du bucket s'appliquent avec la session du vendeur.
 */
export async function uploadWithProgress({
  bucket,
  path,
  file,
  onProgress,
  signal,
}: {
  bucket: string;
  path: string;
  file: Blob;
  onProgress?: (ratio: number) => void;
  signal?: AbortSignal;
}): Promise<void> {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new UploadError("session");

  const { url, key } = supabaseEnv();
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${url}/storage/v1/object/${bucket}/${encodedPath}`);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      reject(new UploadError(xhr.status === 413 || /maximum allowed size/i.test(xhr.responseText) ? "too_large" : "failed"));
    };
    xhr.onerror = () => reject(new UploadError("network"));
    xhr.onabort = () => reject(new UploadError("aborted"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export class UploadError extends Error {
  constructor(public reason: "session" | "too_large" | "failed" | "network" | "aborted") {
    super(reason);
  }
}

export function uploadErrorMessage(e: unknown): string {
  const reason = e instanceof UploadError ? e.reason : "failed";
  switch (reason) {
    case "too_large":
      return "Fichier trop lourd. Compressez-le ou découpez-le.";
    case "network":
      return "Connexion coupée pendant l'envoi. Réessayez.";
    case "session":
      return "Votre session a expiré. Reconnectez-vous.";
    case "aborted":
      return "Envoi annulé.";
    default:
      return "Envoi impossible. Réessayez.";
  }
}
