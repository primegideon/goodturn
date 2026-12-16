"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Info, ShieldCheck } from "lucide-react";
import { getBackendClient } from "@/lib/backend";
import { Area, School } from "@/lib/types";
import { GoodTurnBrand } from "@/components/GoodTurnBrand";

const AREA_TYPE_LABEL: Record<Area["area_type"], string> = {
  hall: "Halls",
  hostel: "Hostels",
  off_campus: "Off-Campus",
};

export default function OnboardingPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>("");
  const [school, setSchool] = useState<School | null>(null);
  const [areas, setAreas] = useState<Area[]>([]);
  const [fullName, setFullName] = useState("");
  const [areaId, setAreaId] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadOnboardingContext() {
      try {
        const backend = getBackendClient();
        const { data: sessionData } = await backend.auth.getSession();
        const user = sessionData?.session?.user;

        if (!user) {
          router.replace("/auth");
          return;
        }
        if (user.emailVerified === false) {
          router.replace("/auth?verify=pending");
          return;
        }

        const { data: existingProfile } = await backend
          .from("profiles")
          .select("user_id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (!active) return;
        if (existingProfile) {
          router.replace("/feed");
          return;
        }

        const email = (user.email ?? "").trim().toLowerCase();
        const domain = email.split("@")[1] ?? "";

        const { data: domainMatch } = await backend
          .from("school_domains")
          .select("school_id")
          .eq("domain", domain)
          .maybeSingle();

        let targetSchool: School | null = null;
        if (domainMatch?.school_id) {
          const { data: matchedSchool } = await backend
            .from("schools")
            .select("*")
            .eq("id", domainMatch.school_id)
            .single();
          targetSchool = (matchedSchool as School | null) ?? null;
        }

        if (!targetSchool) {
          const { data: sandboxSchool } = await backend
            .from("schools")
            .select("*")
            .eq("is_sandbox", true)
            .limit(1)
            .single();
          targetSchool = (sandboxSchool as School | null) ?? null;
        }

        if (!targetSchool) {
          throw new Error("No campus configuration available.");
        }

        const { data: schoolAreas, error: areasError } = await backend
          .from("areas")
          .select("*")
          .eq("school_id", targetSchool.id)
          .order("area_type", { ascending: true })
          .order("name", { ascending: true });

        if (areasError) {
          throw areasError;
        }

        if (!active) return;
        const areaList = (schoolAreas as Area[] | null) ?? [];
        setUserId(user.id);
        setUserEmail(email);
        setSchool(targetSchool);
        setAreas(areaList);
        if (areaList.length > 0) {
          setAreaId(String(areaList[0].id));
        }
        if (user.name && user.name !== email.split("@")[0]) {
          setFullName(user.name);
        }
      } catch (err) {
        if (!active) return;
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Could not load campus onboarding."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    loadOnboardingContext();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      setErrorMessage("Enter your name (2 to 80 characters).");
      return;
    }
    if (!school || !areaId || !userId) {
      setErrorMessage("Select your campus area to continue.");
      return;
    }

    setSubmitting(true);
    try {
      const backend = getBackendClient();
      const { data: rpcData, error } = await backend.rpc(
        "complete_onboarding",
        {
          p_area_id: Number(areaId),
          p_full_name: trimmedName,
        }
      );

      if (error) {
        setErrorMessage(
          error.message || "Could not save your campus profile."
        );
        return;
      }

      const result = rpcData as { ok?: boolean; error?: string } | null;
      if (!result?.ok) {
        setErrorMessage(result?.error || "Could not save your campus profile.");
        return;
      }

      router.replace("/feed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    const backend = getBackendClient();
    await backend.auth.signOut();
    router.replace("/");
  }

  return (
    <div className="min-h-screen flex flex-col ambient-canvas">
      <header className="w-full">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
          <GoodTurnBrand href="/" />
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex min-h-10 items-center rounded-full border border-stone-200 bg-white px-4 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-stone-50 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[440px] animate-enter">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-7">
            {loading ? (
              <div className="space-y-4">
                <div className="h-6 w-48 rounded bg-stone-100" />
                <div className="h-4 w-full rounded bg-stone-100" />
                <div className="h-16 w-full rounded-xl bg-stone-100" />
                <div className="h-11 w-full rounded-xl bg-stone-100" />
                <div className="h-11 w-full rounded-xl bg-stone-100" />
              </div>
            ) : (
              <>
                <h1 className="text-xl font-semibold tracking-[-0.02em] text-zinc-900">
                  Complete Your Profile
                </h1>
                <p className="mt-1 text-sm text-stone-600">
                  Enter your name and primary campus area so classmates nearby can
                  coordinate handoffs with you.
                </p>

                {school && (
                  <div className="mt-5 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600">
                        <ShieldCheck className="h-4 w-4 text-teal-700" />
                        Assigned Campus
                      </span>
                      <span className="text-xs text-stone-500 truncate max-w-[180px]">
                        {userEmail}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-zinc-900">
                      {school.name}
                    </p>

                    {school.is_sandbox && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950">
                        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-amber-700" />
                        <span>
                          Your email domain is not linked to a registered school
                          yet, so you are entering the Demo Campus sandbox.
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="profile-name"
                      className="block text-sm font-medium text-zinc-800"
                    >
                      Your Name
                    </label>
                    <input
                      id="profile-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Ama Mensah"
                      className="mt-1.5 w-full min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-stone-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-area"
                      className="block text-sm font-medium text-zinc-800"
                    >
                      Primary Campus Area
                    </label>
                    <select
                      id="profile-area"
                      required
                      value={areaId}
                      onChange={(e) => setAreaId(e.target.value)}
                      className="mt-1.5 w-full min-h-11 rounded-xl border border-stone-200 bg-white px-3.5 text-sm text-zinc-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                    >
                      {(["hall", "hostel", "off_campus"] as const).map(
                        (groupType) => {
                          const groupAreas = areas.filter(
                            (a) => a.area_type === groupType
                          );
                          if (groupAreas.length === 0) return null;
                          return (
                            <optgroup
                              key={groupType}
                              label={AREA_TYPE_LABEL[groupType]}
                            >
                              {groupAreas.map((area) => (
                                <option key={area.id} value={area.id}>
                                  {area.name}
                                </option>
                              ))}
                            </optgroup>
                          );
                        }
                      )}
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !school}
                    className="w-full min-h-11 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-transform duration-150 hover:bg-zinc-800 active:scale-[0.97] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? "Entering Campus..." : "Enter Campus"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>

      {errorMessage && (
        <div
          role="alert"
          className="fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 animate-enter"
        >
          <div className="flex items-center gap-2.5 rounded-xl bg-red-600 px-4 py-3 text-sm font-medium text-white shadow-lg">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}
    </div>
  );
}
