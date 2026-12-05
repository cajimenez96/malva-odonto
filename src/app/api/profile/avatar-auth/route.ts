import { connection } from "next/server";

import { requireActiveUserForRoute } from "@/features/profile/guard";
import { getImageKit, isImageKitConfigured } from "@/lib/imagekit";

const noStore = { "Cache-Control": "no-store" };

/** ImageKit client-side upload parameters for avatars. Any active signed-in user. */
export async function GET() {
  await connection();

  const guard = await requireActiveUserForRoute();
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
