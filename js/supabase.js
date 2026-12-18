const SUPABASE_URL = "https://kubdgzbplyycqzbxinys.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_cqtP8EHjrGeV2TOwii9YEg_pHtxGC8E";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
