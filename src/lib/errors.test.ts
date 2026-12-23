import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getFriendlyErrorMessage } from "./errors";

describe("getFriendlyErrorMessage", () => {
  it("maps known postgres error codes", () => {
    assert.equal(
      getFriendlyErrorMessage({ code: "23505", message: "duplicate key value violates unique constraint" }),
      "You have already submitted this."
    );
    assert.equal(
      getFriendlyErrorMessage({ code: "42501", message: "permission denied for relation requests" }),
      "You do not have permission to perform this action."
    );
  });

  it("allows allowlisted RPC messages", () => {
    assert.equal(
      getFriendlyErrorMessage("You can post at most 5 requests per day."),
      "You can post at most 5 requests per day."
    );
    assert.equal(getFriendlyErrorMessage("Incorrect PIN"), "Incorrect PIN");
  });

  it("suppresses raw internal backend/SQL errors", () => {
    assert.equal(
      getFriendlyErrorMessage(
        { message: 'ERROR: column "foo" of relation "secret_table" does not exist at line 12' },
        "Could not save."
      ),
      "Could not save."
    );
    assert.equal(
      getFriendlyErrorMessage(new Error("connect ECONNREFUSED 10.0.0.5:5432"), "Fallback"),
      "Fallback"
    );
  });

  it("handles network and session keywords cleanly", () => {
    assert.equal(
      getFriendlyErrorMessage(new Error("TypeError: Failed to fetch"), "Fallback"),
      "Unable to reach the server. Check your connection and try again."
    );
    assert.equal(
      getFriendlyErrorMessage({ message: "JWT expired" }, "Fallback"),
      "Your session expired. Please sign in again."
    );
  });
});
