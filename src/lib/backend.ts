import { createClient } from "@aws-amplifygen3/backend-client-js";

let client: ReturnType<typeof createClient> | undefined;

export function getBackendClient() {
  if (!client) {
    const url = process.env.AMPLIFY_BACKEND_URL;
    const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;

    if (!url || !key) {
      throw new Error(
        "Missing AMPLIFY_BACKEND_URL or AMPLIFY_BACKEND_PUBLISHABLE_KEY."
      );
    }

    client = createClient(url, key, {
      auth: {
        sessionStore: "cookie",
      },
    });
  }
  return client;
}
