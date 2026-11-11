import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "./env";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  // Public bearer-link PDFs do not need an administrator session or auth refresh.
  if (/^\/cotizacion\/[^/]+\/?$/.test(request.nextUrl.pathname)) return response;
  const { url, publishableKey } = getSupabasePublicEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  // getClaims verifies the JWT and refreshes it when needed. Do not replace
  // this with getSession(), whose user payload is not independently verified.
  const { data } = await supabase.auth.getClaims();
  const isPublicRoute =
    request.nextUrl.pathname.startsWith("/login") ||
    request.nextUrl.pathname.startsWith("/auth") ||
    request.nextUrl.pathname === "/productos" ||
    request.nextUrl.pathname.startsWith("/productos/");

  if (!data?.claims && !isPublicRoute) {
    if (request.nextUrl.pathname.startsWith("/api/") || /^\/cotizaciones\/[^/]+\/pdf$/.test(request.nextUrl.pathname)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  return response;
}
