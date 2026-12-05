"use server";

import { NotFoundError } from "@imagekit/nodejs";
import { revalidatePath } from "next/cache";

import { failure, success, type ActionResult } from "@/lib/action-result";
import { getImageKit, isImageKitConfigured } from "@/lib/imagekit";
import { createClient } from "@/lib/supabase/server";

import { getCurrentProfile } from "../auth/queries";
import {
  AVATAR_MAX_BYTES,
  AVATAR_STORAGE_NOT_CONFIGURED_MESSAGE,
  avatarFolder,
  isAvatarMime,
} from "./constants";
import {
  saveWorkingHoursSchema,
  updateAvatarSchema,
  updateProfileSchema,
  type MyProfile,
  type UpdateAvatarInput,
  type UpdateProfileValues,
  type WorkingSlot,
} from "./schemas";

const SESSION_INVALID = "Sesión no válida";
const GENERIC = "No se pudo completar la operación. Intentá de nuevo.";

/** Layout shows the name and photo, so refresh every dashboard page. */
function refreshShell() {
  revalidatePath("/", "layout");
}

export async function getMyProfile(): Promise<ActionResult<MyProfile>> {
  const current = await getCurrentProfile();
  if (!current) return failure(SESSION_INVALID);

  const supabase = await createClient();
  const [userRes, profileRes, hoursRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("profiles")
      .select("id, first_name, last_name, full_name, phone, avatar_url, role")
      .eq("id", current.id)
      .single(),
    supabase
      .from("working_hours")
      .select("weekday, start_time, end_time")
      .eq("profile_id", current.id)
      .order("weekday")
      .order("start_time"),
  ]);
  if (profileRes.error || hoursRes.error) {
    return failure("No se pudo cargar tu perfil.");
  }

  return success({
    ...profileRes.data,
    email: userRes.data.user?.email ?? "",
    working_hours: (hoursRes.data ?? []).map((h) => ({
      weekday: h.weekday,
      start_time: h.start_time.slice(0, 5),
      end_time: h.end_time.slice(0, 5),
    })),
  });
}

export async function updateMyProfile(
  input: UpdateProfileValues,
): Promise<ActionResult<{ id: string }>> {
  const current = await getCurrentProfile();
  if (!current) return failure(SESSION_INVALID);

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      "Revisá los datos ingresados.",
      parsed.error.flatten().fieldErrors,
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({
      first_name: parsed.data.first_name,
      last_name: parsed.data.last_name,
      phone: parsed.data.phone === "" ? null : parsed.data.phone,
    })
    .eq("id", current.id)
    .select("id");
  if (error || !data || data.length === 0) return failure(GENERIC);

  refreshShell();
  return success({ id: current.id });
}

/** Best-effort removal of a file in ImageKit; never throws. */
async function deleteFromImageKit(fileId: string): Promise<void> {
  try {
    await getImageKit().client.files.delete(fileId);
  } catch {
    // Already gone or unreachable: nothing else to do here.
  }
}

/** Best-effort cleanup of every previous avatar of this profile except the current one. */
async function deleteOldAvatars(
  profileId: string,
  keepFileId: string,
): Promise<void> {
  try {
    const assets = await getImageKit().client.assets.list({
      path: avatarFolder(profileId),
      type: "file",
    });
    for (const asset of assets) {
      if (
        asset.type === "file" &&
        asset.fileId &&
        asset.fileId !== keepFileId
      ) {
        await deleteFromImageKit(asset.fileId);
      }
    }
  } catch {
    // Old avatars are only wasted storage; never fail the update for them.
  }
}

/**
 * Called after a direct upload. Never trusts client metadata: the file is re-fetched
 * from ImageKit and must exist, be public, live under the caller's avatar folder and
 * be an allowed image within the size limit.
 */
export async function updateMyAvatar(
  input: UpdateAvatarInput,
): Promise<ActionResult<{ avatar_url: string }>> {
  const current = await getCurrentProfile();
  if (!current) return failure(SESSION_INVALID);

  const parsed = updateAvatarSchema.safeParse(input);
  if (!parsed.success) return failure("Datos de la foto inválidos");
  if (!isImageKitConfigured()) {
    return failure(AVATAR_STORAGE_NOT_CONFIGURED_MESSAGE);
  }

  const fileId = parsed.data.imagekit_file_id;
  const { client, urlEndpoint } = getImageKit();

  let details;
  try {
    details = await client.files.get(fileId);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return failure("No se encontró la foto subida");
    }
    return failure("No se pudo verificar la foto subida");
  }

  const filePath = details.filePath ?? "";
  const url = details.url ?? "";
  const size = details.size ?? 0;
  // Only a file inside the caller's own folder may ever be discarded: an id of
  // someone else's file is refused without touching it.
  const ownFile =
    filePath.startsWith(avatarFolder(current.id)) && !filePath.includes("..");
  if (!ownFile) {
    return failure("La foto subida no es válida");
  }
  const valid =
    details.isPrivateFile !== true &&
    isAvatarMime(details.mime) &&
    size > 0 &&
    size <= AVATAR_MAX_BYTES &&
    url.startsWith(urlEndpoint);
  if (!valid) {
    await deleteFromImageKit(fileId);
    return failure("La foto subida no es válida y fue descartada");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ avatar_url: url })
    .eq("id", current.id)
    .select("id");
  if (error || !data || data.length === 0) {
    await deleteFromImageKit(fileId);
    return failure(GENERIC);
  }

  await deleteOldAvatars(current.id, fileId);
  refreshShell();
  return success({ avatar_url: url });
}

/** Replaces the caller's weekly schedule atomically (RPC), always for auth.uid(). */
export async function saveMyWorkingHours(
  input: WorkingSlot[],
): Promise<ActionResult<{ count: number }>> {
  const current = await getCurrentProfile();
  if (!current) return failure(SESSION_INVALID);

  const parsed = saveWorkingHoursSchema.safeParse(input);
  if (!parsed.success) {
    return failure(
      parsed.error.issues[0]?.message ?? "Revisá el horario ingresado.",
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("replace_my_working_hours", {
    p_slots: parsed.data,
  });
  if (error) return failure(GENERIC);

  revalidatePath("/agenda");
  return success({ count: parsed.data.length });
}
