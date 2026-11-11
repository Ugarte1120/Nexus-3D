export function appOrigin(): string {
  const configured = process.env.NEXUS_APP_URL;
  if (!configured && process.env.NODE_ENV === "production") {
    throw new Error("Configura NEXUS_APP_URL con la URL pública de la aplicación.");
  }
  const url = new URL(configured || "http://localhost:3000");
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))
    || url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("NEXUS_APP_URL debe ser un origen HTTPS válido (HTTP solo en localhost).");
  }
  return url.origin;
}
