export const MAX_NFC_IMAGE_BYTES = 2 * 1024 * 1024;

export type NfcProfileContent = {
  name: string;
  tagline?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
  secondaryPhone?: string | null;
  address?: string | null;
  mapUrl?: string | null;
  imageUrl?: string | null;
};

export function slugifyNfcName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function resolveNfcSlug(name: string, slug: string) {
  return slug || slugifyNfcName(name);
}

export function normalizeNfcPhone(value: string, kind: "phone" | "whatsapp") {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < (kind === "whatsapp" ? 8 : 7) || digits.length > 15) return null;
  return kind === "whatsapp" ? digits : `${trimmed.startsWith("+") ? "+" : ""}${digits}`;
}

export function sanitizeNfcPhoneInput(value: string) {
  const digits = value.replace(/\D/g, "");
  return value.trimStart().startsWith("+") ? `+${digits}` : digits;
}

export function googleMapsShareUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    const isShortLink = host === "maps.app.goo.gl" || (host === "goo.gl" && url.pathname.startsWith("/maps/"));
    const isMapsPage = ["google.com", "www.google.com", "maps.google.com", "google.com.mx", "www.google.com.mx"]
      .includes(host) && /^\/maps(?:\/|$)/i.test(url.pathname);
    return isShortLink || isMapsPage ? url.toString() : null;
  } catch {
    return null;
  }
}

export function googleMapsCoordinatePinUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!googleMapsShareUrl(url.toString())) return null;
    const center = url.pathname.match(/\/maps\/place\/\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,|\/|$)/i)
      ?? url.pathname.match(/\/maps\/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,|\/|$)/i);
    if (!center) return null;
    const pinUrl = new URL("https://www.google.com/maps/search/");
    pinUrl.searchParams.set("api", "1");
    pinUrl.searchParams.set("query", `${center[1]},${center[2]}`);
    return pinUrl.toString();
  } catch {
    return null;
  }
}

export function addressPreviewText(value: string) {
  return googleMapsShareUrl(value) ? "Ubicación compartida de Google Maps" : value;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

function safeImageUrl(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function renderNfcHtml(profile: NfcProfileContent) {
  const name = escapeHtml(profile.name);
  const tagline = profile.tagline?.trim() ? escapeHtml(profile.tagline.trim()) : "Conectemos";
  const rawAddress = profile.address?.trim() ?? "";
  const address = rawAddress ? escapeHtml(googleMapsShareUrl(rawAddress) ? "Ubicación compartida de Google Maps" : rawAddress) : null;
  const imageUrl = safeImageUrl(profile.imageUrl);
  const whatsappDigits = profile.whatsapp?.replace(/\D/g, "") ?? "";
  const phoneDigits = profile.phone?.replace(/\D/g, "") ?? "";
  const secondaryPhoneDigits = profile.secondaryPhone?.replace(/\D/g, "") ?? "";
  const mapUrl = rawAddress
    ? googleMapsShareUrl(profile.mapUrl) ?? googleMapsCoordinatePinUrl(rawAddress) ?? googleMapsShareUrl(rawAddress) ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(rawAddress)}`
    : null;
  const buttons = [
    whatsappDigits ? `<a class="action action-primary" href="https://wa.me/${whatsappDigits}" aria-label="Escribir por WhatsApp"><span class="icon">${whatsappIcon}</span><span><strong>WhatsApp</strong><small>Escríbeme directamente</small></span><span class="arrow" aria-hidden="true">↗</span></a>` : "",
    phoneDigits ? `<a class="action" href="tel:${profile.phone!.startsWith("+") ? "+" : ""}${phoneDigits}" aria-label="Llamar por teléfono"><span class="icon">${phoneIcon}</span><span><strong>Llamar</strong><small>${escapeHtml(profile.phone!)}</small></span><span class="arrow" aria-hidden="true">↗</span></a>` : "",
    secondaryPhoneDigits ? `<a class="action" href="tel:${profile.secondaryPhone!.startsWith("+") ? "+" : ""}${secondaryPhoneDigits}" aria-label="Llamar al teléfono adicional"><span class="icon">${phoneIcon}</span><span><strong>Teléfono adicional</strong><small>${escapeHtml(profile.secondaryPhone!)}</small></span><span class="arrow" aria-hidden="true">↗</span></a>` : "",
    address && mapUrl ? `<a class="action" href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir dirección en mapas"><span class="icon">${pinIcon}</span><span><strong>Cómo llegar</strong><small>${address}</small></span><span class="arrow" aria-hidden="true">↗</span></a>` : "",
  ].filter(Boolean).join("\n");
  const photo = imageUrl
    ? `<img class="portrait" src="${escapeHtml(imageUrl)}" alt="Imagen de ${name}" />`
    : `<div class="monogram" aria-hidden="true">${escapeHtml([...profile.name.trim()][0]?.toUpperCase() ?? "N")}</div>`;

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#101820" />
  <meta name="description" content="${escapeHtml(profile.name)} · ${tagline}" />
  <title>${name} | Contacto</title>
  <style>
    :root{color-scheme:light;--ink:#111b24;--muted:#687682;--accent:#e9773d;--line:#e6ebee}
    *{box-sizing:border-box}body{margin:0;min-height:100svh;background:radial-gradient(ellipse at 50% -12%,#345064 0,#182733 30%,#101820 72%);font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:var(--ink);display:flex;justify-content:center;padding:max(24px,env(safe-area-inset-top)) 16px max(24px,env(safe-area-inset-bottom))}
    .shell{width:min(100%,440px);margin:auto}.card{overflow:hidden;border:1px solid rgba(255,255,255,.48);border-radius:30px;background:#fff;box-shadow:0 28px 80px rgba(0,0,0,.28)}.hero{padding:34px 25px 27px;text-align:center;background:linear-gradient(160deg,#fff 52%,#f8fafb)}
    .portrait,.monogram{display:block;width:104px;height:104px;margin:0 auto 20px;border-radius:30px;object-fit:cover;box-shadow:0 8px 24px rgba(20,40,55,.16)}.monogram{display:grid;place-items:center;background:linear-gradient(140deg,#ed8c55,#c95329);color:#fff;font-size:42px;font-weight:750;letter-spacing:-.06em}
    h1{margin:0;color:var(--ink);font-size:clamp(26px,7vw,34px);line-height:1.1;letter-spacing:-.045em}.tagline{margin:10px 0 0;color:var(--muted);font-size:15px;line-height:1.5}.actions{display:grid;gap:11px;padding:0 18px 19px}.action{min-height:76px;display:flex;align-items:center;gap:13px;padding:12px 14px;border:1px solid var(--line);border-radius:19px;color:var(--ink);text-decoration:none;background:#fff;transition:transform .15s ease,border-color .15s ease,box-shadow .15s ease}.action:hover{transform:translateY(-1px);border-color:#cbd5db;box-shadow:0 8px 20px rgba(19,38,50,.07)}.action:focus-visible{outline:3px solid #f4ad84;outline-offset:3px}.action-primary{border-color:#d9eee5;background:#eaf7f0}.icon{display:grid;place-items:center;flex:0 0 46px;height:46px;border-radius:15px;background:#f0f4f6;color:#294658}.action-primary .icon{background:#d3eee0;color:#16804e}.icon svg{width:21px;height:21px}.action strong,.action small{display:block}.action strong{font-size:15px;line-height:1.3}.action small{margin-top:3px;max-width:240px;overflow:hidden;color:var(--muted);font-size:12px;line-height:1.4;text-overflow:ellipsis}.arrow{margin-left:auto;color:#81909a;font-size:19px}.footer{padding:0 20px 23px;text-align:center;color:#8b969e;font-size:11px;letter-spacing:.035em}.footer span{color:#006c9e;font-weight:750}@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;transition:none!important}}
  </style>
</head>
<body><main class="shell"><article class="card"><header class="hero">${photo}<h1>${name}</h1><p class="tagline">${tagline}</p></header><nav class="actions" aria-label="Opciones de contacto">${buttons || `<p class="tagline">Pronto encontrarás aquí mis datos de contacto.</p>`}</nav><footer class="footer">Hecho con <span>Nexus</span></footer></article></main></body>
</html>`;
}

const whatsappIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20l1.2-4.4A8.4 8.4 0 1 1 20 11.5Z"/><path d="M8.7 8.2c.2-.5.5-.5.8-.5h.4c.2 0 .4 0 .5.4l.7 1.7c.1.3.1.5-.1.7l-.5.6c-.2.2-.2.4-.1.6.5.8 1.2 1.5 2 2 .2.1.4.1.6-.1l.7-.8c.2-.2.4-.2.7-.1l1.6.8c.3.1.4.3.4.5 0 .4-.2 1.2-.7 1.6-.5.5-1.2.7-2 .5-1-.2-2.3-.8-3.5-1.9-1.1-1-2-2.4-2.2-3.4-.2-.8 0-1.6.4-2.1Z"/></svg>';
const phoneIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16.5v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 1.1 3.7 2 2 0 0 1 3.1 1.5h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L7 9.5a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.9.6 2.9.7a2 2 0 0 1 1.7 2.1Z"/></svg>';
const pinIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>';
