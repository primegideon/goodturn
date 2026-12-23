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
): Promise<void> {
  if (!user.id || user.emailVerified === false) return;

  const { data: profile } = await backend
    .from("profiles")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profile) return;

  try {
    await backend.rpc("complete_onboarding", {
      p_full_name: deriveDisplayName(user),
    });
  } catch {
    // Non-blocking: subsequent visits retry cleanly if backend onboarding is unavailable
  }
}
