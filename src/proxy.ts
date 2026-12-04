// src/proxy.ts
import { NextResponse, type NextRequest } from "next/server";

// Única ruta que exige sesión: crear reportes.
// Ver el dashboard, el detalle y el mapa es público para poder compartir links.
const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

export default function proxy(request: NextRequest) {
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));

  if (!hasSession) {
    const login = new URL("/login", request.url);
    login.searchParams.set("callbackUrl", request.nextUrl.pathname);
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/new-report/:path*"],
};
