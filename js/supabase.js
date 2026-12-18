const SUPABASE_URL = ""https://hirzpkchtzkycriyalwk.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_bihsveNZ6eiov2NFYU0JHw_fl56xoUb";

window.supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
