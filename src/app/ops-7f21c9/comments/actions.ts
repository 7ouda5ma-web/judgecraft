"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { hideComment } from "@/lib/comments";

/** Only the owner removes a comment; the row stays for the audit trail. */
export async function hideCommentAction(formData: FormData) {
  const user = await currentUser();
  if (!user) redirect("/ops-7f21c9/signin");
  if (user.role !== "owner") redirect("/");
  const id = Number(formData.get("id"));
  if (Number.isFinite(id) && id > 0) hideComment(id);
  revalidatePath("/ops-7f21c9/comments");
}
