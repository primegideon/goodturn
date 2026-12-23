const SAFE_CODE_MESSAGES: Record<string, string> = {
  "23505": "You have already submitted this.",
  "42501": "You do not have permission to perform this action.",
  "22P02": "Please check your input and try again.",
  PGRST116: "This item could not be found.",
  PGRST301: "Your session expired. Please sign in again.",
};

const SAFE_EXACT_MESSAGES = new Set([
  "Incorrect PIN",
  "Too many incorrect attempts. Locked temporarily.",
  "Too many incorrect PIN attempts. Ask the requester to release the request.",
  "Too many wrong attempts. Try again in a few minutes.",
  "This claim timed out and returned to the open feed.",
  "Request is not claimed by you",
  "Request not found.",
  "Requests cannot be edited once claimed or completed.",
  "Expired requests cannot be edited.",
  "You can post at most 5 requests per day.",
  "Complete your verified campus profile first.",
  "Title must be between 3 and 120 characters.",
  "Details must be between 3 and 1000 characters.",
  "Rough location must be between 3 and 80 characters.",
  "Meetup note must be between 3 and 300 characters.",
  "Invalid urgency level.",
  "Verified account required.",
  "Verified campus profile required",
  "Display name must be between 2 and 80 characters.",
  "Message must be between 1 and 1000 characters.",
  "Conversation not found.",
  "You are not a participant in this handoff.",
  "This conversation is closed and read-only.",
  "Reply target not found in this conversation.",
  "Message not found.",
  "You can only edit your own messages.",
]);

export function getFriendlyErrorMessage(
  err: unknown,
  fallback = "Something went wrong. Please try again."
): string {
  if (!err) return fallback;

  const code =
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as { code?: unknown }).code === "string"
      ? (err as { code: string }).code
      : undefined;

  if (code && SAFE_CODE_MESSAGES[code]) {
    return SAFE_CODE_MESSAGES[code];
  }

  const rawMessage =
    typeof err === "string"
      ? err
      : typeof err === "object" &&
          err !== null &&
          "message" in err &&
          typeof (err as { message?: unknown }).message === "string"
        ? (err as { message: string }).message
        : "";

  const trimmed = rawMessage.trim();
  if (trimmed && SAFE_EXACT_MESSAGES.has(trimmed)) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (lower.includes("duplicate key") || lower.includes("already exists")) {
    return "You have already submitted this.";
  }
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "Unable to reach the server. Check your connection and try again.";
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return "The request timed out. Please try again.";
  }
  if (lower.includes("jwt") || lower.includes("not authenticated")) {
    return "Your session expired. Please sign in again.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts right now. Please wait a moment and try again.";
  }

  return fallback;
}
