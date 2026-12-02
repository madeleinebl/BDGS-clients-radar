import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase/server";

/**
 * PATCH /api/companies — update company fields (notes, watchlisted, etc.)
 *
 * Body (JSON):
 *   { companyId: string, notes?: string, watchlisted?: boolean }
 */
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { companyId, ...fields } = body;

    if (!companyId) {
      return NextResponse.json(
        { error: "Missing required field: companyId" },
        { status: 400 },
      );
    }

    // Only allow updating specific fields
    const allowed = ["notes", "watchlisted", "monitoring_status", "priority"];
    const updateData: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in fields) {
        updateData[key] = fields[key];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No valid fields to update. Allowed: " + allowed.join(", ") },
        { status: 400 },
      );
    }

    updateData.updated_at = new Date().toISOString();

    let supabase;
    try {
      supabase = createServerClient();
    } catch {
      return NextResponse.json(
        { error: "Supabase not configured" },
        { status: 503 },
      );
    }

    const { error } = await (supabase.from("companies") as any) // eslint-disable-line @typescript-eslint/no-explicit-any -- Supabase types resolve to `never`
      .update(updateData)
      .eq("id", companyId);

    if (error) {
      console.error("[Companies] Update failed:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, companyId, updated: Object.keys(updateData) });
  } catch (err) {
    console.error("[Companies] Unexpected error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
