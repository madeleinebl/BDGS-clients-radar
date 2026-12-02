import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

/**
 * PATCH /api/opportunities — update opportunity fields.
 *
 * Supported actions:
 *   - "override_score": { opportunityId, newScore: number, reason: string }
 *   - "flag_score":     { opportunityId, reason: string, suggestedScore?: number }
 *   - "update_status":  { opportunityId, status: string }
 *   - "update_client_status": { opportunityId, clientStatus: string }
 */
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { opportunityId, action } = body;

    if (!opportunityId || !action) {
      return NextResponse.json(
        { error: "Missing required fields: opportunityId, action" },
        { status: 400 },
      );
    }

    let supabase;
    try {
      supabase = createServerClient();
    } catch {
      return NextResponse.json(
        { error: "Supabase not configured" },
        { status: 503 },
      );
    }

    if (action === "override_score") {
      const { newScore, reason } = body;
      if (typeof newScore !== "number" || newScore < 0 || newScore > 100) {
        return NextResponse.json(
          { error: "newScore must be a number between 0 and 100" },
          { status: 400 },
        );
      }
      if (!reason?.trim()) {
        return NextResponse.json(
          { error: "reason is required for score override" },
          { status: 400 },
        );
      }

      const { error } = await (supabase.from("opportunities") as any)
        .update({
          score_override: newScore,
          score_override_reason: reason.trim(),
          priority_score: newScore, // Update displayed score
          priority_level: newScore >= 80 ? "A" : newScore >= 60 ? "B" : newScore >= 40 ? "C" : "D",
        })
        .eq("id", opportunityId);

      if (error) {
        console.error("[Opportunities] Override failed:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, action: "override_score", opportunityId, newScore });
    }

    if (action === "flag_score") {
      const { reason, suggestedScore } = body;
      if (!reason?.trim()) {
        return NextResponse.json(
          { error: "reason is required for flagging" },
          { status: 400 },
        );
      }

      // Store flag in score_override_reason with a prefix
      const flagText = `[FLAGGED] ${reason.trim()}${suggestedScore != null ? ` (suggested: ${suggestedScore})` : ""}`;

      const { error } = await (supabase.from("opportunities") as any)
        .update({
          score_override_reason: flagText,
        })
        .eq("id", opportunityId);

      if (error) {
        console.error("[Opportunities] Flag failed:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, action: "flag_score", opportunityId });
    }

    if (action === "update_status") {
      const validStatuses = ["new", "under_review", "qualified", "pursuing", "won", "lost", "dismissed"];
      if (!validStatuses.includes(body.status)) {
        return NextResponse.json(
          { error: `Invalid status. Must be one of: ${validStatuses.join(", ")}` },
          { status: 400 },
        );
      }

      const { error } = await (supabase.from("opportunities") as any)
        .update({ status: body.status })
        .eq("id", opportunityId);

      if (error) {
        console.error("[Opportunities] Status update failed:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, action: "update_status", opportunityId, status: body.status });
    }

    if (action === "update_client_status") {
      const validClientStatuses = ["existing_client", "prospect", "former_client", "unknown"];
      if (!validClientStatuses.includes(body.clientStatus)) {
        return NextResponse.json(
          { error: `Invalid clientStatus. Must be one of: ${validClientStatuses.join(", ")}` },
          { status: 400 },
        );
      }

      const { error } = await (supabase.from("opportunities") as any)
        .update({ client_status: body.clientStatus })
        .eq("id", opportunityId);

      if (error) {
        console.error("[Opportunities] Client status update failed:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, action: "update_client_status", opportunityId, clientStatus: body.clientStatus });
    }

    return NextResponse.json(
      { error: "action must be one of: override_score, flag_score, update_status, update_client_status" },
      { status: 400 },
    );
  } catch (err) {
    console.error("[Opportunities] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
