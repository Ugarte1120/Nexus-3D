import "server-only";
import { googleMapsCoordinatePinUrl, googleMapsShareUrl } from "@/domain/nfc/profile";

function isShortMapsHost(url: URL) {
  return url.hostname === "maps.app.goo.gl" || (url.hostname === "goo.gl" && url.pathname.startsWith("/maps/"));
}

export async function resolveGoogleMapsDestination(value: string) {
  const safeUrl = googleMapsShareUrl(value);
  if (!safeUrl) return null;
  let current = new URL(safeUrl);

  for (let attempt = 0; attempt < 5 && isShortMapsHost(current); attempt += 1) {
    try {
      const response = await fetch(current, {
        method: "HEAD",
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      if (!location) break;
      const next = new URL(location, current);
      if (!googleMapsShareUrl(next.toString())) return safeUrl;
      current = next;
    } catch {
      return safeUrl;
    }
  }

  return googleMapsCoordinatePinUrl(current.toString()) ?? current.toString();
}
