import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

/**
 * PATCH /api/scores — persist a score override or flag on a news article.
 *
 * Body (JSON):
 *   { articleId, action: "override"|"flag", scoreType: "relevance"|"opportunity", ... }
 *
 * For override:
 *   { articleId, action: "override", scoreType, newScore: number, reason: string }
 *
 * For flag:
 *   { articleId, action: "flag", scoreType, reason: string, suggestedScore?: number }
 */
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { articleId, action, scoreType, reason } = body;

    if (!articleId || !action || !scoreType || !reason) {
      return NextResponse.json(
        { error: "Missing required fields: articleId, action, scoreType, reason" },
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

    if (action === "override") {
      const { newScore } = body;
      if (typeof newScore !== "number" || newScore < 0 || newScore > 100) {
        return NextResponse.json(
          { error: "newScore must be a number between 0 and 100" },
          { status: 400 },
        );
      }

      const updateData: Record<string, unknown> = {
        override_reason: reason,
      };

      if (scoreType === "relevance") {
        updateData.relevance_override = newScore;
      } else if (scoreType === "opportunity") {
        updateData.opportunity_override = newScore;
      } else {
        return NextResponse.json(
          { error: "scoreType must be 'relevance' or 'opportunity'" },
          { status: 400 },
        );
      }

      const { error } = await (supabase.from("news_articles") as any) // eslint-disable-line @typescript-eslint/no-explicit-any
        .update(updateData)
        .eq("id", articleId);

      if (error) {
        console.error("[Scores] Override update failed:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, action: "override", articleId, scoreType, newScore });
    }

    if (action === "flag") {
      const { suggestedScore } = body;

      const updateData: Record<string, unknown> = {
        flagged_incorrect: true,
        flag_reason: `[${scoreType}] ${reason}${suggestedScore != null ? ` (suggested: ${suggestedScore})` : ""}`,
      };

      const { error } = await (supabase.from("news_articles") as any) // eslint-disable-line @typescript-eslint/no-explicit-any
        .update(updateData)
        .eq("id", articleId);

      if (error) {
        console.error("[Scores] Flag update failed:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, action: "flag", articleId, scoreType });
    }

    return NextResponse.json(
      { error: "action must be 'override' or 'flag'" },
      { status: 400 },
    );
  } catch (err) {
    console.error("[Scores] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
