import "server-only";
import { eq } from "drizzle-orm";
import { getDb, type Database } from "@/server/shared/db/client";
import { users } from "@/server/shared/db/schema/iam";
import { AppError } from "@/server/shared/errors";

/** O que o emissor vê sobre a própria conta. */
export interface Profile {
  displayName: string;
  email: string;
}

const COLUMNS = { displayName: users.displayName, email: users.email };

function found(profile: Profile | undefined): Profile {
  if (profile) return profile;
  throw new AppError("NOT_FOUND", "Recurso não encontrado.", 404);
}

/** `userId` vem sempre da sessão, nunca do que o navegador enviou. */
export async function getProfile(
  userId: string,
  { db = getDb() }: { db?: Database } = {},
): Promise<Profile> {
  const [profile] = await db
    .select(COLUMNS)
    .from(users)
    .where(eq(users.id, userId));
  return found(profile);
}

/** O nome já deve chegar validado e normalizado por `displayNameSchema`. */
export async function updateProfile(
  userId: string,
  { displayName }: Pick<Profile, "displayName">,
  { db = getDb() }: { db?: Database } = {},
): Promise<Profile> {
  const [profile] = await db
    .update(users)
    .set({ displayName })
    .where(eq(users.id, userId))
    .returning(COLUMNS);
  return found(profile);
}
