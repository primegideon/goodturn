import { getBackendClient } from "@/lib/backend";

type BackendUserLike = {
  id: string;
  name?: string | null;
  email?: string | null;
  emailVerified?: boolean;
};

function deriveDisplayName(user: BackendUserLike): string {
  const fromName = user.name?.trim();
  if (fromName && fromName.length >= 2) {
    return fromName.slice(0, 80);
  }
  const fromEmail = user.email
    ?.split("@")[0]
    ?.replace(/[._-]+/g, " ")
    ?.trim();
  if (fromEmail && fromEmail.length >= 2) {
    return fromEmail.slice(0, 80);
  }
  return "Student";
}

/**
 * Ensures a signed-in, verified Amplify user has a row in public.profiles.
 * Calling `complete_onboarding` lets the database assign either the matched
 * university school or the Demo Campus sandbox for personal Gmail accounts.
 */
export async function ensureProfileExists(
  backend: ReturnType<typeof getBackendClient>,
  user: BackendUserLike
): Promise<{ created: boolean }> {
  if (!user.id || user.emailVerified !== true) return { created: false };

  const { data: profile } = await backend
    .from("profiles")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profile) return { created: false };

  try {
    const { data, error } = await backend.rpc("complete_onboarding", {
      p_full_name: deriveDisplayName(user),
    });
    if (error) return { created: false };
    const result = data as { ok?: boolean } | null;
    const created = result?.ok === true;
    if (created && typeof window !== "undefined") {
      // Trigger welcome email once for every newly onboarded verified user (including Demo Campus)
      void fetch("/api/email/welcome", {
        method: "POST",
        credentials: "same-origin",
        keepalive: true,
      }).catch(() => undefined);
    }
    return { created };
  } catch {
    // Non-blocking: subsequent visits retry cleanly if backend onboarding is unavailable
    return { created: false };
  }
}
