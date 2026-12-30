import "server-only";
import type { NfcProfileContent } from "@/domain/nfc/profile";
import { renderNfcHtml } from "@/domain/nfc/profile";

type GitHubContent = { sha?: string };

function configuration() {
  const token = process.env.NFC_GITHUB_TOKEN;
  const owner = process.env.NFC_GITHUB_OWNER || "Ugarte1120";
  const repository = process.env.NFC_GITHUB_REPOSITORY || "Nexus-3D";
  const branch = process.env.NFC_GITHUB_BRANCH || "main";
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repository) || !/^[A-Za-z0-9._/-]+$/.test(branch)) {
    throw new Error("La configuración de GitHub Pages no es válida.");
  }
  return { token, owner, repository, branch };
}

async function request(path: string, init: RequestInit = {}) {
  const { token, owner, repository } = configuration();
  if (!token) throw new Error("Falta configurar NFC_GITHUB_TOKEN en el servidor de Nexus.");
  const response = await fetch(`https://api.github.com/repos/${owner}/${repository}/contents/${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  return response;
}

async function existingSha(path: string) {
  const response = await request(path);
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`GitHub no pudo revisar el archivo (${response.status}).`);
  const content = await response.json() as GitHubContent;
  return content.sha;
}

async function putFile(path: string, message: string, bytes: Uint8Array) {
  const { branch } = configuration();
  const sha = await existingSha(path);
  const response = await request(path, {
    method: "PUT",
    body: JSON.stringify({
      message,
      content: Buffer.from(bytes).toString("base64"),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!response.ok) {
    const details = await response.json().catch(() => null) as { message?: string } | null;
    console.error("GitHub Pages publish failed", { status: response.status, message: details?.message });
    throw new Error("GitHub no pudo publicar el archivo. Revisa los permisos del token y vuelve a intentar.");
  }
}

async function deleteFile(path: string, message: string) {
  const { branch } = configuration();
  const sha = await existingSha(path);
  if (!sha) return;
  const response = await request(path, {
    method: "DELETE",
    body: JSON.stringify({ message, sha, branch }),
  });
  if (!response.ok) {
    const details = await response.json().catch(() => null) as { message?: string } | null;
    console.error("GitHub Pages delete failed", { status: response.status, message: details?.message });
    throw new Error("GitHub no pudo retirar la página. Revisa los permisos del token y vuelve a intentar.");
  }
}

export function nfcPublicUrl(slug: string) {
  const { owner, repository } = configuration();
  return `https://${owner.toLowerCase()}.github.io/${encodeURIComponent(repository)}/nfc/${encodeURIComponent(slug)}/`;
}

export function nfcPagesBaseUrl() {
  const { owner, repository } = configuration();
  return `https://${owner.toLowerCase()}.github.io/${encodeURIComponent(repository)}/nfc`;
}

export async function publishNfcProfile(profile: NfcProfileContent & { slug: string }, image?: { bytes: Uint8Array; extension: string }) {
  const basePath = `docs/nfc/${profile.slug}`;
  let imagePath = profile.imageUrl ?? null;
  if (image) {
    const assetPath = `${basePath}/card.${image.extension}`;
    await putFile(assetPath, `Actualizar imagen NFC: ${profile.slug}`, image.bytes);
    imagePath = nfcPublicUrl(profile.slug) + `card.${image.extension}`;
  }
  const html = renderNfcHtml({ ...profile, imageUrl: imagePath });
  await putFile(`${basePath}/index.html`, `Publicar página NFC: ${profile.slug}`, Buffer.from(html, "utf8"));
  return { url: nfcPublicUrl(profile.slug), imagePath };
}

export async function removeNfcProfileFromPages(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    throw new Error("El enlace de la página NFC no es válido.");
  }
  const basePath = `docs/nfc/${slug}`;
  await deleteFile(`${basePath}/index.html`, `Retirar página NFC: ${slug}`);
  for (const extension of ["jpg", "png", "webp"]) {
    await deleteFile(`${basePath}/card.${extension}`, `Retirar imagen NFC: ${slug}`);
  }
}
