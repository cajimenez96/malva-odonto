import { connection } from "next/server";

import { SIGNED_URL_TTL_SECONDS } from "@/features/files/constants";
import { requireOdontologaForRoute } from "@/features/files/guard";
import { fileIdSchema } from "@/features/files/schemas";
import { getImageKit, isImageKitConfigured } from "@/lib/imagekit";
import { createClient } from "@/lib/supabase/server";

const noStore = { "Cache-Control": "no-store" };

/** 15-minute signed URL for a private patient file. Session + odontologa role required. */
export async function GET(request: Request) {
  await connection();

  const guard = await requireOdontologaForRoute();
  if (!guard.ok) return guard.response;

  const params = new URL(request.url).searchParams;
  const parsed = fileIdSchema.safeParse(params.get("fileId"));
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_file_id" },
      { status: 400, headers: noStore },
    );
  }

  // RLS client: only rows the doctor may read.
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("patient_files")
    .select("file_path")
    .eq("id", parsed.data)
    .maybeSingle();
  if (!row) {
    return Response.json(
      { error: "not_found" },
      { status: 404, headers: noStore },
    );
  }

  if (!isImageKitConfigured()) {
    return Response.json(
      { error: "storage_not_configured" },
      { status: 503, headers: noStore },
    );
  }

  const download = params.get("download") === "1";
  const { client, urlEndpoint } = getImageKit();
  const signedUrl = client.helper.buildSrc({
    urlEndpoint,
    src: row.file_path,
    signed: true,
    expiresIn: SIGNED_URL_TTL_SECONDS,
  });
  if (!signedUrl) {
    return Response.json(
      { error: "storage_unavailable" },
      { status: 503, headers: noStore },
    );
  }
  // ImageKit rejects a signature that covers ik-attachment (403), so the
  // download flag is appended after signing.
  const url = download ? withAttachment(signedUrl) : signedUrl;
  return Response.json({ url }, { headers: noStore });
}

function withAttachment(signedUrl: string) {
  const url = new URL(signedUrl);
  url.searchParams.set("ik-attachment", "true");
  return url.toString();
}
