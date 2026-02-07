import { ORPCError } from "@orpc/client";
import { os } from "@orpc/server";
import { cookies, headers } from "next/headers";

// Define the User type
export type User = {
  id: string;
  email?: string;
  name?: string;
  picture?: string;
  emailVerified?: boolean;
};

// Helper function to decode JWT without verification
// The token was already validated when it was set during the OAuth callback
function parseJwt(token: string): Record<string, unknown> | null {
  if (!token) {
    return null;
  }
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(base64)) as Record<string, unknown>;
  } catch (error) {
    console.error("JWT decode error:", error);
    return null;
  }
}

// Base route with headers and cookies
export const route = os.use(async ({ next }) =>
  next({
    context: {
      headers: await headers(),
      cookies: await cookies(),
    },
  })
);

export const auth = route.use(async ({ context, next }) => {
  const idToken = context.cookies.get?.("id_token");
  const accessToken = context.cookies.get?.("access_token");

  if (!idToken || !accessToken) {
    return next({ context: { user: null as User | null } });
  }

  try {
    const claims = parseJwt(idToken.value);

    if (!claims || !claims.sub) {
      return next({ context: { user: null as User | null } });
    }

    // Extract user information from claims
    const user: User = {
      id: claims.sub as string,
      email: claims.email as string | undefined,
      name: claims.name as string | undefined,
      picture: claims.picture as string | undefined,
      emailVerified: claims.email_verified as boolean | undefined,
    };

    return next({ context: { user: user as User | null } });
  } catch (error) {
    console.error("Token processing error:", error);
    return next({ context: { user: null as User | null } });
  }
});

// Middleware that requires authentication
export const requireAuth = auth.use(async ({ context, next }) => {
  if (!context.user) {
    throw new ORPCError("UNAUTHORIZED", {
      message: "Authentication required",
    });
  }

  // Return the non-null user
  return next({ context: { user: context.user } });
});
