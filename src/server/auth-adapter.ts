import {
  type Adapter,
  type AdapterAccount,
  type AdapterSession,
  type AdapterUser,
  type VerificationToken,
} from "next-auth/adapters";

import {
  Prisma,
  type PrismaClient,
  type User,
  UserRole,
} from "@/generated/prisma/client";

/**
 * NextAuth's Prisma adapter, typed against the generated client. The published
 * ones (`@next-auth/prisma-adapter`, `@auth/prisma-adapter`) are typed against
 * `@prisma/client`, which the `prisma-client` generator no longer fills in.
 */
export function prismaAdapter(db: PrismaClient): Adapter {
  return {
    createUser: async (user: Omit<AdapterUser, "id">) =>
      toAdapterUser(await db.user.create({ data: user })),

    getUser: async (id: string) =>
      toAdapterUserOrNull(await db.user.findUnique({ where: { id } })),

    getUserByEmail: async (email: string) =>
      toAdapterUserOrNull(await db.user.findUnique({ where: { email } })),

    async getUserByAccount(
      provider_providerAccountId: Pick<
        AdapterAccount,
        "provider" | "providerAccountId"
      >,
    ) {
      const account = await db.account.findUnique({
        where: { provider_providerAccountId },
        select: { user: true },
      });
      return toAdapterUserOrNull(account?.user ?? null);
    },

    updateUser: async ({
      id,
      ...data
    }: Partial<AdapterUser> & Pick<AdapterUser, "id">) =>
      toAdapterUser(await db.user.update({ where: { id }, data })),

    async deleteUser(id: string) {
      await db.user.delete({ where: { id } });
    },

    async linkAccount(account: AdapterAccount) {
      // Only the columns we have: providers can return more token fields
      await db.account.create({
        data: {
          userId: account.userId,
          type: account.type,
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          refresh_token: account.refresh_token,
          access_token: account.access_token,
          expires_at: account.expires_at,
          token_type: account.token_type,
          scope: account.scope,
          id_token: account.id_token,
          session_state: account.session_state,
        },
      });
    },

    async unlinkAccount(
      provider_providerAccountId: Pick<
        AdapterAccount,
        "provider" | "providerAccountId"
      >,
    ) {
      await db.account.delete({ where: { provider_providerAccountId } });
    },

    async getSessionAndUser(sessionToken: string) {
      const userAndSession = await db.session.findUnique({
        where: { sessionToken },
        include: { user: true },
      });
      if (!userAndSession) return null;
      const { user, ...session } = userAndSession;
      return { user: toAdapterUser(user), session };
    },

    createSession: (session: AdapterSession) =>
      db.session.create({ data: session }),

    updateSession: (
      session: Partial<AdapterSession> & Pick<AdapterSession, "sessionToken">,
    ) =>
      db.session.update({
        where: { sessionToken: session.sessionToken },
        data: session,
      }),

    async deleteSession(sessionToken: string) {
      await db.session.delete({ where: { sessionToken } });
    },

    createVerificationToken: (verificationToken: VerificationToken) =>
      db.verificationToken.create({ data: verificationToken }),

    async useVerificationToken(
      identifier_token: Pick<VerificationToken, "identifier" | "token">,
    ) {
      try {
        return await db.verificationToken.delete({
          where: { identifier_token },
        });
      } catch (error) {
        // Already used
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2025"
        ) {
          return null;
        }
        throw error;
      }
    },
  };
}

/**
 * The schema allows a User without an email or role; NextAuth's types (and
 * ours, in auth.ts) don't. Every sign-in method gives an email, and a missing
 * role means a regular user.
 */
function toAdapterUser(user: User): AdapterUser {
  if (!user.email) throw new Error(`User ${user.id} has no email`);
  return { ...user, email: user.email, role: user.role ?? UserRole.USER };
}

function toAdapterUserOrNull(user: User | null) {
  return user && toAdapterUser(user);
}
