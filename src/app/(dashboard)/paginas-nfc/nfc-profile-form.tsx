"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { ArrowUpRight, LoaderCircle, MapPin, MessageCircle, Phone, Plus, Smartphone, X } from "lucide-react";
import { saveNfcProfile, type NfcProfileState } from "./actions";
import { addressPreviewText, resolveNfcSlug, sanitizeNfcPhoneInput, slugifyNfcName } from "@/domain/nfc/profile";
import { parseNfcProfileDraft, type NfcProfileDraft } from "@/domain/nfc/draft";
import { setDashboardRefreshPaused } from "@/lib/dashboard-refresh";
import { readNfcDraft, saveNfcDraft } from "./draft-storage";

export type NfcProfileFormValues = {
  id?: string;
  name: string;
  slug: string;
  tagline: string;
  whatsapp: string;
  phone: string;
  secondaryPhone: string;
  address: string;
  imageUrl?: string | null;
};

const fieldClass = "mt-2 h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-sm text-ink outline-none transition placeholder:text-muted/70 focus:border-brand-500 focus:ring-4 focus:ring-brand-100";
const initialState: NfcProfileState = {};

export function NfcProfileForm({ initialValues, pagesBaseUrl }: { initialValues: NfcProfileFormValues; pagesBaseUrl: string }) {
  const [state, action, pending] = useActionState(saveNfcProfile, initialState);
  const draftKey = initialValues.id ?? "new";
  const [formValues, setFormValues] = useState<NfcProfileDraft>(() => ({
    name: initialValues.name, slug: initialValues.slug, customSlug: Boolean(initialValues.id),
    tagline: initialValues.tagline, whatsapp: initialValues.whatsapp, phone: initialValues.phone, secondaryPhone: initialValues.secondaryPhone,
    address: initialValues.address, removeImage: false,
  }));
  const [hasEdited, setHasEdited] = useState(false);
  const values = formValues;
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [localImageUrl, setLocalImageUrl] = useState<string | null>(null);
  const [secondaryPhoneExpanded, setSecondaryPhoneExpanded] = useState(Boolean(initialValues.secondaryPhone));

  useEffect(() => {
    setDashboardRefreshPaused(true);
    if (hasEdited) return;
    let cancelled = false;
    const savedDraft = parseNfcProfileDraft(readNfcDraft(draftKey));
    if (savedDraft) startTransition(() => {
      if (!cancelled) setFormValues(savedDraft);
    });
    return () => { cancelled = true; setDashboardRefreshPaused(false); };
  }, [draftKey, hasEdited]);

  useEffect(() => {
    return () => { if (localImageUrl) URL.revokeObjectURL(localImageUrl); };
  }, [localImageUrl]);

  function updateValues(patch: Partial<NfcProfileDraft>) {
    const next = { ...values, ...patch };
    setHasEdited(true);
    setFormValues(current => ({ ...current, ...patch }));
    saveNfcDraft(draftKey, next);
    setDashboardRefreshPaused(true);
  }

  function updateName(event: React.FormEvent<HTMLInputElement>) {
    const nextName = event.currentTarget.value;
    updateValues({ name: nextName, slug: values.customSlug && values.slug ? values.slug : slugifyNfcName(nextName) });
  }

  function updateText(field: "tagline" | "whatsapp" | "phone" | "secondaryPhone" | "address") {
    return (event: React.FormEvent<HTMLInputElement>) => {
      const value = event.currentTarget.value;
      updateValues({ [field]: field === "whatsapp" || field === "phone" ? sanitizeNfcPhoneInput(value) : value });
    };
  }

  const previewImage = values.removeImage ? null : localImageUrl ?? initialValues.imageUrl ?? null;
  const slug = resolveNfcSlug(values.name, values.slug);
  const fullUrl = `${pagesBaseUrl}/${slug || "tu-pagina"}/`;

  return <form action={action} onChange={() => setDashboardRefreshPaused(true)} className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,.85fr)]">
    {initialValues.id ? <input type="hidden" name="profileId" value={initialValues.id} /> : null}
    <input type="hidden" name="slug" value={slug} />
    <input type="hidden" name="removeImage" value={values.removeImage ? "true" : "false"} />
    <div className="space-y-5 xl:col-start-1 xl:row-start-1">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold text-ink sm:col-span-2">Nombre que verán tus clientes
          <input name="name" required maxLength={120} value={values.name} onInput={updateName} onChange={updateName} className={fieldClass} placeholder="Ej. Taller Nexus 3D" />
        </label>
        <label className="text-sm font-semibold text-ink sm:col-span-2">Enlace corto
          <div className="mt-2 flex h-12 items-center overflow-hidden rounded-xl border border-line bg-canvas text-sm text-muted">
            <span className="hidden px-3 sm:block">.../nfc/</span>
            <input aria-label="Enlace corto" value={slug} readOnly={Boolean(initialValues.id)} onChange={event => updateValues({ customSlug: true, slug: slugifyNfcName(event.currentTarget.value) })} maxLength={80} className="h-full min-w-0 flex-1 bg-transparent px-3 font-semibold text-ink outline-none read-only:cursor-not-allowed read-only:opacity-70" placeholder="mi-negocio" />
            <span className="px-3 text-muted">/</span>
          </div>
          <span className="mt-1.5 block text-xs font-normal text-muted">Se conserva para que no tengas que reprogramar la etiqueta NFC.</span>
        </label>
        <label className="text-sm font-semibold text-ink sm:col-span-2">Frase corta <span className="font-normal text-muted">(opcional)</span>
          <input name="tagline" value={values.tagline} onInput={updateText("tagline")} onChange={updateText("tagline")} maxLength={140} className={fieldClass} placeholder="Diseño, impresión y creatividad" />
        </label>
        <label className="text-sm font-semibold text-ink">WhatsApp <span className="font-normal text-muted">(con país)</span>
          <input name="whatsapp" type="tel" inputMode="numeric" value={values.whatsapp} onInput={updateText("whatsapp")} onChange={updateText("whatsapp")} maxLength={30} className={fieldClass} placeholder="+52 55 1234 5678" />
        </label>
        <label className="text-sm font-semibold text-ink">Teléfono <span className="font-normal text-muted">(opcional)</span>
          <input name="phone" type="tel" inputMode="numeric" value={values.phone} onInput={updateText("phone")} onChange={updateText("phone")} maxLength={40} className={fieldClass} placeholder="+52 55 1234 5678" />
        </label>
        {secondaryPhoneExpanded || values.secondaryPhone ? <label className="text-sm font-semibold text-ink sm:col-span-2">Teléfono adicional <span className="font-normal text-muted">(opcional)</span>
          <input name="secondaryPhone" type="tel" inputMode="numeric" value={values.secondaryPhone} onInput={updateText("secondaryPhone")} onChange={updateText("secondaryPhone")} maxLength={40} className={fieldClass} placeholder="+52 55 1234 5678" />
          {!values.secondaryPhone && <button type="button" onClick={() => setSecondaryPhoneExpanded(false)} className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"><X aria-hidden="true" className="size-3.5" /> Ocultar campo</button>}
        </label> : <button type="button" onClick={() => setSecondaryPhoneExpanded(true)} className="inline-flex min-h-11 items-center justify-center gap-2 self-end rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-brand-800 transition hover:bg-canvas sm:col-span-2 sm:justify-self-start"><Plus aria-hidden="true" className="size-4" /> Agregar teléfono adicional</button>}
        <label className="text-sm font-semibold text-ink sm:col-span-2">Dirección o enlace de Google Maps <span className="font-normal text-muted">(opcional)</span>
          <input name="address" value={values.address} onInput={updateText("address")} onChange={updateText("address")} maxLength={2048} className={fieldClass} placeholder="Escribe una dirección o pega el vínculo compartido de Maps" />
          <span className="mt-1.5 block text-xs font-normal leading-5 text-muted">En Google Maps: abre el lugar, toca Compartir y copia el vínculo. Nexus lo abrirá directamente en “Cómo llegar”.</span>
        </label>
      </div>

      <section className="rounded-2xl border border-line bg-canvas p-4 sm:p-5">
        <label className="block text-sm font-semibold text-ink" htmlFor="nfc-image">Imagen de portada <span className="font-normal text-muted">(opcional)</span></label>
        <p className="mt-1 text-xs leading-5 text-muted">Logo o foto JPG, PNG o WebP, hasta 2 MB. Se mostrará optimizada para teléfono.</p>
        <input id="nfc-image" name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { const file = event.currentTarget.files?.[0] ?? null; setImageFile(file); setLocalImageUrl(file ? URL.createObjectURL(file) : null); updateValues({ removeImage: false }); }} className="mt-3 block min-h-11 w-full cursor-pointer text-sm text-muted file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-brand-50 file:px-4 file:font-semibold file:text-brand-800" />
        {initialValues.imageUrl && !imageFile && <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-muted"><input type="checkbox" checked={values.removeImage} onChange={event => updateValues({ removeImage: event.currentTarget.checked })} className="size-4 accent-brand-700" />Quitar imagen actual</label>}
      </section>
    </div>

    <aside className="xl:sticky xl:top-28 xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:self-start">
      <div className="mb-3 flex items-center justify-between gap-3"><div><p className="section-kicker">Vista previa</p><h2 className="mt-1 text-sm font-semibold text-ink">Así se verá en un teléfono</h2></div><Smartphone aria-hidden="true" className="size-5 text-muted" /></div>
      <div className="mx-auto max-w-[350px] rounded-[2.5rem] border-[7px] border-brand-950 bg-brand-950 p-2 shadow-xl">
        <div className="overflow-hidden rounded-[1.85rem] bg-[#101820] px-3 py-7">
          <div className="mx-auto max-w-[270px] overflow-hidden rounded-[1.5rem] bg-white text-[#111b24] shadow-lg">
            <div className="bg-gradient-to-br from-white to-slate-50 px-5 pb-5 pt-7 text-center">
              {previewImage ? <div role="img" aria-label={`Imagen de ${values.name || "tu página"}`} className="mx-auto mb-4 size-[78px] rounded-[22px] bg-cover bg-center shadow-md" style={{ backgroundImage: `url("${previewImage.replaceAll('"', "%22")}")` }} /> : <div aria-hidden="true" className="mx-auto mb-4 grid size-[78px] place-items-center rounded-[22px] bg-gradient-to-br from-orange-400 to-orange-700 text-3xl font-bold text-white shadow-md">{[...values.name.trim()][0]?.toUpperCase() || "N"}</div>}
              <h3 className="break-words text-xl font-bold tracking-tight text-[#111b24]">{values.name || "Tu negocio"}</h3><p className="mt-1.5 text-xs leading-5 text-[#52616d]">{values.tagline || "Conectemos"}</p>
            </div>
            <div className="space-y-2 px-3 pb-4">
              {values.whatsapp && <PreviewAction icon={<MessageCircle aria-hidden="true" className="size-4" />} title="WhatsApp" detail="Escríbeme directamente" primary />}
              {values.phone && <PreviewAction icon={<Phone aria-hidden="true" className="size-4" />} title="Llamar" detail={values.phone} />}
              {values.secondaryPhone && <PreviewAction icon={<Phone aria-hidden="true" className="size-4" />} title="Teléfono adicional" detail={values.secondaryPhone} />}
              {values.address && <PreviewAction icon={<MapPin aria-hidden="true" className="size-4" />} title="Cómo llegar" detail={addressPreviewText(values.address)} />}
              {!values.whatsapp && !values.phone && !values.address && <p className="py-3 text-center text-xs text-[#52616d]">Agrega un dato de contacto para mostrar botones aquí.</p>}
            </div>
            <p className="pb-4 text-center text-[9px] tracking-wide text-[#687682]">HECHO CON <span className="font-bold text-[#006c9e]">NEXUS</span></p>
          </div>
        </div>
      </div>
      {initialValues.id && <div className="mx-auto mt-4 max-w-[350px] rounded-xl border border-line bg-surface px-3 py-3"><p className="text-[11px] font-semibold text-muted">URL para tu NFC</p><p className="mt-1 break-all text-xs font-medium text-brand-800">{fullUrl}</p><a href={fullUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">Abrir página <ArrowUpRight aria-hidden="true" className="size-3.5" /></a></div>}
    </aside>

    <div className="space-y-4 xl:col-start-1 xl:row-start-2">
      {state.message && <p role="status" className={`rounded-xl border p-3 text-sm leading-6 ${state.status === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{state.message}</p>}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        <Link href="/paginas-nfc" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-canvas">Cancelar</Link>
        <button disabled={pending || !slug} aria-busy={pending} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-bold text-white transition hover:bg-brand-800 disabled:cursor-wait disabled:opacity-60 sm:flex-none">
          {pending ? <><LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" /> Publicando…</> : initialValues.id ? "Guardar y publicar" : "Crear y publicar"}
        </button>
      </div>
      <p className="text-xs leading-5 text-muted">La página y sus datos serán públicos. Al publicar, GitHub registra el cambio en el historial del repositorio.</p>
    </div>
  </form>;
}

function PreviewAction({ icon, title, detail, primary = false }: { icon: React.ReactNode; title: string; detail: string; primary?: boolean }) {
  return <div className={`flex min-h-[55px] items-center gap-2 rounded-xl border px-2.5 ${primary ? "border-[#d9eee5] bg-[#eaf7f0]" : "border-[#e6ebee] bg-white"}`}><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${primary ? "bg-[#d3eee0] text-[#16804e]" : "bg-[#f0f4f6] text-[#294658]"}`}>{icon}</span><span className="min-w-0"><span className="block text-xs font-bold text-[#111b24]">{title}</span><span className="mt-0.5 block truncate text-[9px] text-[#52616d]">{detail}</span></span><ArrowUpRight aria-hidden="true" className="ml-auto size-3.5 shrink-0 text-[#687682]" /></div>;
}
