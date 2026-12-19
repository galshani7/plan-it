import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { fetchIcs, israelTodayISO, moodleItems } from "@/lib/moodle";

/** Read your Moodle calendar link and import new/changed deadlines into University. */
export async function POST() {
  const sb = await getServerSupabase();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const { data: settings, error } = await sb.from("integration_settings").select("moodle_url").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!settings?.moodle_url) return NextResponse.json({ skipped: "not_connected" });

  let items;
  try {
    items = moodleItems(await fetchIcs(settings.moodle_url), israelTodayISO());
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await sb.rpc("ingest_moodle", { p_items: [], p_error: message });
    return NextResponse.json({ error: message }, { status: 502 });
  }

  const { data, error: rpcError } = await sb.rpc("ingest_moodle", { p_items: items });
  if (rpcError) return NextResponse.json({ error: rpcError.message }, { status: 500 });
  return NextResponse.json({ found: items.length, ...(data as object) });
}
