import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe config (no Node-only code like bcrypt/Prisma) so it can be
 * imported from `middleware.ts`. The credentials `authorize` callback that
 * needs Prisma + bcrypt is added on top of this in `src/auth.ts`, which is
 * only ever evaluated in the Node runtime.
 */
export const authConfig = {
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as never;
      }
      return session;
    },
  },
  providers: [],
} satisfies NextAuthConfig;
