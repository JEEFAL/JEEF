const supabaseClient = window.supabaseClient;

const usernameDisplay = document.getElementById("username");
const logoutButton = document.getElementById("logoutButton");

async function loadHome() {
    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.replace("../index.html");
        return;
    }

    const user = sessionData.session.user;

    const { data: profile, error } = await supabaseClient
        .from("profiles")
        .select("username")
        .eq("id", user.id)
        .single();

    if (error || !profile) {
        usernameDisplay.textContent =
            user.user_metadata?.username || "there";
        return;
    }

    usernameDisplay.textContent = profile.username;
}

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        logoutButton.disabled = false;
        logoutButton.textContent = "Log out";
        alert(error.message);
        return;
    }

    window.location.replace("../index.html");
});

loadHome();
