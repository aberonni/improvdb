import { type AdapterAccount } from "next-auth/adapters";
import { afterAll, describe, expect, it } from "vitest";

import { UserRole } from "@/generated/prisma/client";
import { prismaAdapter } from "@/server/auth-adapter";
import { db } from "@/server/db";

/**
 * Runs against the database (see vitest.integration.config.ts). Everything it
 * creates uses RUN in its email or identifier and is deleted afterwards.
 */
const RUN = `auth-${Date.now()}`;
const adapter = prismaAdapter(db);

afterAll(async () => {
  // Accounts and sessions cascade
  await db.user.deleteMany({ where: { email: { startsWith: RUN } } });
  await db.verificationToken.deleteMany({ where: { identifier: RUN } });
});

describe("prismaAdapter", () => {
  it("creates a user and finds it by email and by account", async () => {
    const email = `${RUN}-google@example.com`;
    const user = await adapter.createUser!({
      name: "Google user",
      email,
      emailVerified: null,
      image: null,
      role: UserRole.USER,
    });
    expect(user).toMatchObject({ email, role: UserRole.USER });

    expect(await adapter.getUserByEmail!(email)).toMatchObject({
      id: user.id,
    });

    await adapter.linkAccount!({
      userId: user.id,
      type: "oauth",
      provider: "google",
      providerAccountId: RUN,
      access_token: "token",
      // A token field without a column is dropped, not an error
      refresh_token_expires_in: 3600,
    } as AdapterAccount);

    expect(
      await adapter.getUserByAccount!({
        provider: "google",
        providerAccountId: RUN,
      }),
    ).toMatchObject({ id: user.id });
  });

  it("reports a user without a role as a regular user", async () => {
    const user = await db.user.create({
      data: { email: `${RUN}-no-role@example.com`, role: null },
    });

    expect(await adapter.getUser!(user.id)).toMatchObject({
      role: UserRole.USER,
    });
  });

  it("returns null for an unknown user", async () => {
    expect(await adapter.getUserByEmail!(`${RUN}-nobody@example.com`)).toBe(
      null,
    );
  });

  it("uses a verification token once", async () => {
    const token = {
      identifier: RUN,
      token: RUN,
      expires: new Date(Date.now() + 60_000),
    };
    await adapter.createVerificationToken!(token);

    expect(
      await adapter.useVerificationToken!({ identifier: RUN, token: RUN }),
    ).toMatchObject(token);
    expect(
      await adapter.useVerificationToken!({ identifier: RUN, token: RUN }),
    ).toBe(null);
  });
});
