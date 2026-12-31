"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPrisma } from "@/db/client";
import { googleMapsShareUrl, MAX_NFC_IMAGE_BYTES, normalizeNfcPhone } from "@/domain/nfc/profile";
import { requireAdministrator } from "@/lib/auth/require-authenticated-user";
import { nfcPublicUrl, publishNfcProfile, removeNfcProfileFromPages } from "@/lib/nfc/github-pages";
import { resolveGoogleMapsDestination } from "@/lib/nfc/google-maps";

export type NfcProfileState = { status?: "error" | "success"; message?: string; url?: string };

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function validImage(bytes: Uint8Array, mime: string) {
  if (!bytes.length || bytes.length > MAX_NFC_IMAGE_BYTES) return null;
  if (mime === "image/jpeg" && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (mime === "image/png" && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)) return "png";
  if (mime === "image/webp" && bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "webp";
  return null;
}

export async function saveNfcProfile(_previous: NfcProfileState, form: FormData): Promise<NfcProfileState> {
  const actor = await requireAdministrator();
  if (!process.env.NFC_GITHUB_TOKEN) return { status: "error", message: "Falta configurar NFC_GITHUB_TOKEN en el servidor de Nexus." };
  const name = text(form, "name");
  const slug = text(form, "slug");
  const tagline = text(form, "tagline");
  const rawWhatsapp = text(form, "whatsapp");
  const rawPhone = text(form, "phone");
  const rawSecondaryPhone = text(form, "secondaryPhone");
  const address = text(form, "address");
  const profileId = text(form, "profileId");

  if (!name || name.length > 120) return { status: "error", message: "El nombre debe tener entre 1 y 120 caracteres." };
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return { status: "error", message: "Usa un enlace corto con letras minúsculas, números y guiones." };
  if (tagline.length > 140 || address.length > 2048) return { status: "error", message: "Revisa la longitud de la descripción o dirección." };
  if (/^https?:\/\//i.test(address) && !googleMapsShareUrl(address)) return { status: "error", message: "Pega un enlace HTTPS válido de Google Maps o escribe la dirección." };
  const whatsapp = rawWhatsapp ? normalizeNfcPhone(rawWhatsapp, "whatsapp") : null;
  const phone = rawPhone ? normalizeNfcPhone(rawPhone, "phone") : null;
  const secondaryPhone = rawSecondaryPhone ? normalizeNfcPhone(rawSecondaryPhone, "phone") : null;
  if (rawWhatsapp && !whatsapp) return { status: "error", message: "WhatsApp debe incluir el código de país y tener entre 8 y 15 dígitos." };
  if (rawPhone && !phone) return { status: "error", message: "El teléfono debe tener entre 7 y 15 dígitos." };
  if (rawSecondaryPhone && !secondaryPhone) return { status: "error", message: "El teléfono adicional debe tener entre 7 y 15 dígitos." };
  if (!whatsapp && !phone && !secondaryPhone && !address) return { status: "error", message: "Agrega al menos una forma de contacto." };
  const mapUrl = /^https:\/\//i.test(address) ? await resolveGoogleMapsDestination(address) : null;

  const file = form.get("image");
  let upload: { bytes: Uint8Array; extension: string } | undefined;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_NFC_IMAGE_BYTES) return { status: "error", message: "La imagen no puede superar 2 MB." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const extension = validImage(bytes, file.type);
    if (!extension) return { status: "error", message: "Sube una imagen JPG, PNG o WebP válida de máximo 2 MB." };
    upload = { bytes, extension };
  }

  const prisma = getPrisma();
  let publishedId = "";
  let publishedSlug = "";
  try {
    const current = profileId
      ? await prisma.nfcProfile.findFirst({ where: { id: profileId, businessId: actor.businessId } })
      : null;
    if (profileId && !current) return { status: "error", message: "El perfil ya no existe. Recarga la página." };
    if (current && slug !== current.slug) return { status: "error", message: "El enlace de un perfil existente no se puede cambiar para conservar su URL NFC." };
    const duplicate = await prisma.nfcProfile.findFirst({ where: { businessId: actor.businessId, slug, ...(current ? { id: { not: current.id } } : {}) }, select: { id: true } });
    if (duplicate) return { status: "error", message: "Ya existe una página con ese enlace. Prueba otro nombre corto." };

    const requestedImagePath = upload ? `card.${upload.extension}` : text(form, "removeImage") === "true" ? null : current?.imagePath ?? null;
    const saved = current
      ? await prisma.nfcProfile.update({ where: { id: current.id }, data: { name, tagline: tagline || null, whatsapp, phone, secondaryPhone, address: address || null, mapUrl, publishedAt: null } })
      : await prisma.nfcProfile.create({ data: { businessId: actor.businessId, name, slug, tagline: tagline || null, whatsapp, phone, secondaryPhone, address: address || null, mapUrl } });

    const imageUrl = requestedImagePath ? nfcPublicUrl(saved.slug) + requestedImagePath : null;
    const published = await publishNfcProfile({
      name: saved.name, slug: saved.slug, tagline: saved.tagline, whatsapp: saved.whatsapp,
      phone: saved.phone, secondaryPhone: saved.secondaryPhone, address: saved.address, mapUrl: saved.mapUrl, imageUrl,
    }, upload);
    await prisma.nfcProfile.update({ where: { id: saved.id }, data: { imagePath: published.imagePath ? published.imagePath.split("/").at(-1)! : null, publishedAt: new Date() } });
    publishedId = saved.id;
    publishedSlug = saved.slug;
  } catch (error) {
    console.error("Unable to save or publish NFC profile", error);
    return { status: "error", message: error instanceof Error && error.message.includes("NFC_GITHUB_TOKEN")
      ? error.message
      : "No se pudo publicar la página. Revisa la configuración de GitHub y vuelve a intentar." };
  }
  revalidatePath("/paginas-nfc");
  revalidatePath(`/paginas-nfc/${publishedId}`);
  redirect(`/paginas-nfc?publicado=${encodeURIComponent(publishedSlug)}`);
}

export async function republishNfcProfile(profileId: string): Promise<NfcProfileState> {
  const actor = await requireAdministrator();
  const profile = await getPrisma().nfcProfile.findFirst({ where: { id: profileId, businessId: actor.businessId } });
  if (!profile) return { status: "error", message: "El perfil ya no existe." };
  try {
    const mapUrl = profile.mapUrl ?? (profile.address && /^https:\/\//i.test(profile.address)
      ? await resolveGoogleMapsDestination(profile.address)
      : null);
    const imageUrl = profile.imagePath ? nfcPublicUrl(profile.slug) + profile.imagePath : null;
    await publishNfcProfile({ name: profile.name, slug: profile.slug, tagline: profile.tagline, whatsapp: profile.whatsapp, phone: profile.phone, secondaryPhone: profile.secondaryPhone, address: profile.address, mapUrl, imageUrl });
    await getPrisma().nfcProfile.update({ where: { id: profile.id }, data: { mapUrl, publishedAt: new Date() } });
    revalidatePath("/paginas-nfc");
    return { status: "success", message: "Página publicada correctamente.", url: nfcPublicUrl(profile.slug) };
  } catch (error) {
    console.error("Unable to republish NFC profile", error);
    return { status: "error", message: "No se pudo publicar. Revisa la configuración de GitHub y vuelve a intentar." };
  }
}

export async function deleteNfcProfile(
  profileId: string,
  _previous: NfcProfileState,
  _formData: FormData,
): Promise<NfcProfileState> {
  void _previous;
  void _formData;
  const actor = await requireAdministrator();
  const prisma = getPrisma();
  const profile = await prisma.nfcProfile.findFirst({ where: { id: profileId, businessId: actor.businessId } });
  if (!profile) return { status: "error", message: "El perfil ya no existe. Recarga la página." };
  try {
    await removeNfcProfileFromPages(profile.slug);
    await prisma.nfcProfile.deleteMany({ where: { id: profile.id, businessId: actor.businessId } });
  } catch (error) {
    console.error("Unable to delete NFC profile", error);
    return { status: "error", message: error instanceof Error && error.message.includes("NFC_GITHUB_TOKEN")
      ? error.message
      : "No se pudo eliminar la página publicada. Revisa la conexión con GitHub y vuelve a intentar." };
  }
  revalidatePath("/paginas-nfc");
  redirect(`/paginas-nfc?eliminado=${encodeURIComponent(profile.slug)}`);
}
