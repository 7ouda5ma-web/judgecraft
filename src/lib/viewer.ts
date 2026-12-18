import { cookies } from "next/headers";
import { currentUser, type User } from "./auth";
import { GUEST_COOKIE } from "./identity";
import { ownerKey } from "./ownership";

/**
 * Who is looking at the page, and which owner string their progress lives under.
 * A signed-in account always wins over the browser's visitor id, so progress is
 * read from the account on every device.
 */
export interface Viewer {
  user: User | null;
  userId: number | null;
  guestId: string;
  owner: string;
  signedIn: boolean;
}

export async function currentViewer(): Promise<Viewer> {
  const user = await currentUser();
  const store = await cookies();
  const guestId = store.get(GUEST_COOKIE)?.value ?? "";
  return {
    user,
    userId: user?.id ?? null,
    guestId,
    owner: ownerKey(user?.id ?? null, guestId),
    signedIn: Boolean(user),
  };
}
