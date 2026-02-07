import { NextRequest, NextResponse } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Define public routes that don't require authentication
  const publicRoutes = ["/login", "/api/status", "/api/auth/callback"];

  // Check if the current path is a public route
  const isPublicRoute = publicRoutes.some((route) =>
    pathname.startsWith(route)
  );

  // Allow all RPC calls (they handle their own auth)
  const isRpcRoute = pathname.startsWith("/rpc");

  // Allow Next.js internals and static files
  const isNextInternal =
    pathname.startsWith("/_next") ||
    pathname.startsWith("/static") ||
    pathname === "/favicon.ico" ||
    /\.(ico|png|jpg|jpeg|svg|gif|webp|css|js|woff|woff2|ttf|eot)$/.test(
      pathname
    );

  // Skip middleware for public routes, RPC routes, and Next.js internals
  if (isPublicRoute || isRpcRoute || isNextInternal) {
    return NextResponse.next();
  }

  // Check for authentication cookies
  const accessToken = request.cookies.get("access_token");
  const idToken = request.cookies.get("id_token");
  const refreshToken = request.cookies.get("refresh_token");

  // If no auth tokens are found, redirect to login
  if (!accessToken && !idToken && !refreshToken) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  // User is authenticated, allow the request
  return NextResponse.next();
}

// Configure which routes the middleware should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
