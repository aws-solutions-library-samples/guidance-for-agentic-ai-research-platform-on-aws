import { ORPCError } from "@orpc/client";
import * as openid from "openid-client";
import z from "zod";
import { route } from "../context";
import { withPrisma } from "@/lib/prisma";

function getRequiredEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const ISSUER_URL = getRequiredEnvVar("AUTH_ISSUER_URL");
const CLIENT_ID = getRequiredEnvVar("AUTH_CLIENT_ID");
const CLIENT_SECRET = getRequiredEnvVar("AUTH_CLIENT_SECRET");
const REDIRECT_URI = getRequiredEnvVar("AUTH_REDIRECT_URI");

async function initializeClient() {
  const client = await openid.discovery(
    new URL(ISSUER_URL),
    CLIENT_ID,
    CLIENT_SECRET
  );

  return client;
}

function generateState() {
  return openid.randomState();
}

function generateNonce() {
  return openid.randomNonce();
}

export const login = route
  .route({
    method: "GET",
    path: "/auth/login",
    tags: ["Authentication"],
    description:
      "Initiate OAuth login flow and redirect to authorization server",
  })
  .handler(async ({ context }) => {
    try {
      const client = await initializeClient();

      const state = generateState();
      const nonce = generateNonce();
      const codeVerifier = openid.randomPKCECodeVerifier();
      const codeChallenge = await openid.calculatePKCECodeChallenge(
        codeVerifier
      );

      const authorizationUrl = openid.buildAuthorizationUrl(client, {
        redirect_uri: REDIRECT_URI,
        scope: "openid email profile",
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: "S256",
      });

      context.cookies.set("oauth_state", state, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 600, // 10 minutes
      });

      context.cookies.set("oauth_nonce", nonce, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 600,
      });

      context.cookies.set("pkce_verifier", codeVerifier, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 600,
      });

      return { url: authorizationUrl.href };
    } catch (e) {
      throw new ORPCError("INTERNAL_SERVER_ERROR", { message: `${e}` });
    }
  });

export const callback = route
  .route({
    method: "GET",
    path: "/auth/callback",
    successStatus: 307,
    outputStructure: "detailed",
    tags: ["Authentication"],
    description:
      "Handle OAuth callback and exchange authorization code for tokens",
  })
  .input(
    z.object({
      code: z.string(),
      state: z.string(),
    })
  )
  .output(
    z.object({
      status: z.literal(307).optional().describe("Redirect to platform"),
      headers: z
        .object({
          location: z.string().describe("Redirect URL"),
        })
        .optional(),
      body: z.any().optional(),
    })
  )
  .handler(async ({ input, context }) => {
    try {
      const client = await initializeClient();
      const storedState = context.cookies.get?.("oauth_state");
      const storedNonce = context.cookies.get?.("oauth_nonce");
      const codeVerifier = context.cookies.get?.("pkce_verifier");

      if (!storedState) {
        throw new ORPCError("UNAUTHORIZED", {
          message: "Missing state parameter",
        });
      }

      if (!codeVerifier || !storedNonce) {
        throw new ORPCError("UNAUTHORIZED", {
          message: "Missing PKCE verifier or nonce",
        });
      }

      // Construct the callback URL with query parameters
      const callbackUrl = new URL(REDIRECT_URI);
      callbackUrl.searchParams.set("code", input.code);
      callbackUrl.searchParams.set("state", input.state);

      // Exchange authorization code for tokens
      // The library will validate the state internally
      const tokens = await openid.authorizationCodeGrant(client, callbackUrl, {
        pkceCodeVerifier: codeVerifier.value,
        expectedNonce: storedNonce.value,
        expectedState: storedState.value,
      });

      // Get validated ID token claims
      const claims = tokens.claims();

      if (!claims) {
        throw new ORPCError("UNAUTHORIZED", {
          message: "No ID token returned",
        });
      }

      // Clear temporary OAuth cookies
      context.cookies.delete("oauth_state");
      context.cookies.delete("oauth_nonce");
      context.cookies.delete("pkce_verifier");

      // Store tokens in secure cookies
      context.cookies.set("access_token", tokens.access_token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 3600, // 1 hour
      });

      if (tokens.refresh_token) {
        context.cookies.set("refresh_token", tokens.refresh_token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 2592000, // 30 days
        });
      }

      if (tokens.id_token) {
        context.cookies.set("id_token", tokens.id_token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 3600,
        });
      }

      // Upsert user to database
      await withPrisma(async (db) => {
        await db.user.upsert({
          where: {
            id: String(claims.sub),
          },
          create: {
            id: String(claims.sub),
            name: String(claims.name || claims.email || "Unknown User"),
            email: String(claims.email),
          },
          update: {
            name: String(claims.name || claims.email || "Unknown User"),
          },
        });
      });

      return {
        headers: {
          location: process.env.PLATFORM_BASE_URL ?? "/",
        },
      };
    } catch (e) {
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: e instanceof Error ? e.message : String(e),
      });
    }
  });

export const logout = route
  .route({
    method: "POST",
    path: "/auth/logout",
    tags: ["Authentication"],
    description: "Log out the current user by clearing authentication cookies",
  })
  .handler(async ({ context }) => {
    try {
      // Clear all authentication cookies
      context.cookies.delete("access_token");
      context.cookies.delete("refresh_token");
      context.cookies.delete("id_token");

      return { success: true };
    } catch (e) {
      throw new ORPCError("INTERNAL_SERVER_ERROR", {
        message: e instanceof Error ? e.message : String(e),
      });
    }
  });

export const authRouter = {
  login: login,
  callback: callback,
  logout: logout,
};
