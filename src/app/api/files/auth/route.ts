import { connection } from "next/server";

import { requireOdontologaForRoute } from "@/features/files/guard";
import { getImageKit, isImageKitConfigured } from "@/lib/imagekit";

const noStore = { "Cache-Control": "no-store" };

/** ImageKit client-side upload parameters. Session + odontologa role required. */
export async function GET() {
  await connection();

  const guard = await requireOdontologaForRoute();
  if (!guard.ok) return guard.response;

  if (!isImageKitConfigured()) {
    return Response.json(
      { error: "storage_not_configured" },
      { status: 503, headers: noStore },
    );
  }

  const { client, publicKey, urlEndpoint } = getImageKit();
  const { token, expire, signature } =
    client.helper.getAuthenticationParameters();
  return Response.json(
    { token, expire, signature, publicKey, urlEndpoint },
    { headers: noStore },
  );
}
