import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { fetchIcs, israelTodayISO, moodleItems } from "@/lib/moodle";

/**
 * Daily Moodle sync (Vercel Cron, see vercel.json), so deadlines arrive even on days you don't open the app.
 * Optional: needs CRON_SECRET and SUPABASE_SECRET_KEY set in Vercel (server-only, never NEXT_PUBLIC_).
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!secretKey) return NextResponse.json({ skipped: "SUPABASE_SECRET_KEY not set" });

  const sb = createClient(SUPABASE_URL, secretKey, { auth: { persistSession: false } });
  const { data: rows, error } = await sb.from("integration_settings").select("user_id, moodle_url").not("moodle_url", "is", null);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const results = [];
  for (const row of rows ?? []) {
    try {
      const items = moodleItems(await fetchIcs(row.moodle_url), israelTodayISO());
      const { data, error: rpcError } = await sb.rpc("_ingest", { p_user: row.user_id, p_source: "moodle", p_account: "Moodle", p_items: items });
      if (rpcError) throw new Error(rpcError.message);
      await sb.from("integration_settings").update({ moodle_synced_at: new Date().toISOString(), moodle_error: null }).eq("user_id", row.user_id);
      results.push(data);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await sb.from("integration_settings").update({ moodle_error: message.slice(0, 500) }).eq("user_id", row.user_id);
      results.push({ error: message });
    }
  }
  return NextResponse.json({ synced: results.length, results });
}
