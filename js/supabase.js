
const SUPABASE_URL = "https://kubdgzbplyycqzbxinys.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_cqtP8EHjrGeV2TOwii9YEg_pHtxGC8E";

if (!window.supabase) {
    document.body.insertAdjacentHTML(
        "beforeend",
        "<p>ERROR: Supabase library did not load.</p>"
    );
} else {
    window.supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_ANON_KEY
    );

    window.supabaseClient.auth.getSession().then(({ error }) => {
        const message = error
            ? "Supabase connection error: " + error.message
            : "Supabase client connected successfully!";

        document.body.insertAdjacentHTML(
            "beforeend",
            "<p>" + message + "</p>"
        );
    });
}
