// Reference HMAC v2 signer for the BEYOND artifact transition.
// The live artifact signer is server-side and not in this workspace;
// this file is the exact code shape to copy into it. Secret is passed
// in by the caller from secure storage — never hardcode or log it.
// v1 remains accepted by the gateway; do not retire v1 until every
// signer sends v2 and production logs show zero v1 use.
import { createHash, createHmac, randomUUID } from "node:crypto";

export function signGatewayRequest({ secret, method, route, bodyText = "",
  timestamp = String(Math.floor(Date.now() / 1000)),
  requestId = randomUUID(), version = "2" }) {
  if (!secret) throw new Error("gateway secret unavailable");
  const bodyHash = createHash("sha256").update(bodyText).digest("hex");
  const signed = version === "2"
    ? `v2.${method}.${route}.${timestamp}.${requestId}.${bodyHash}`
    : `${timestamp}.${requestId}.${bodyHash}`;
  const signature = createHmac("sha256", secret).update(signed).digest("hex");
  const headers = {
    "x-beyond-timestamp": timestamp,
    "x-beyond-request-id": requestId,
    "x-beyond-signature": signature,
  };
  if (version === "2") headers["x-beyond-signature-version"] = "2";
  return headers;
}
