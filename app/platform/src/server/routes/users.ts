import z from "zod";
import { requireAuth } from "../context";

export const getCurrentUser = requireAuth
  .route({
    method: "GET",
    path: "/users/me",
    tags: ["Users"],
    description: "Get the current authenticated user's information",
  })
  .output(
    z.object({
      user: z
        .object({
          id: z.string(),
          email: z.string().optional(),
          name: z.string().optional(),
          picture: z.string().optional(),
          emailVerified: z.boolean().optional(),
        })
        .nullable(),
    })
  )
  .handler(async ({ context }) => {
    return {
      user: context.user
        ? {
            id: context.user.id,
            email: context.user.email,
            name: context.user.name,
            picture: context.user.picture,
            emailVerified: context.user.emailVerified,
          }
        : null,
    };
  });

export const usersRouter = {
  getCurrentUser,
};
