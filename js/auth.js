const supabaseClient = window.supabaseClient;




const reservedUsernames = [
    "admin",
    "administrator",
    "support",
    "staff",
    "system",
    "root",
    "api",
    "null",
    "undefined",
    "login",
    "signup",
    "settings",
    "help",
    "about",
    "terms",
    "privacy",
    "moderator",
    "mod"
];

function validateUsername(username) {

    username = username.trim();

    if (username.length < 3) {
        return "Username must be at least 3 characters.";
    }

    if (username.length > 20) {
        return "Username cannot exceed 20 characters.";
    }

    if (!/^[A-Za-z0-9_]+$/.test(username)) {
        return "Only letters, numbers, and underscores are allowed.";
    }

    if (reservedUsernames.includes(username.toLowerCase())) {
        return "This username is reserved.";
    }

    return null;
}




function getAuthError(error) {

    const message = error.message.toLowerCase();

    if (
        message.includes("profiles_username_lower_idx") ||
        message.includes("username") &&
        (message.includes("duplicate") || message.includes("unique"))
    ) {
        return "That username is already taken.";
    }

    if (message.includes("invalid login credentials")) {
        return "Incorrect email or password.";
    }

    if (message.includes("already registered")) {
        return "An account with this email already exists.";
    }

    if (message.includes("password")) {
        return "Please check your password.";
    }

    return error.message;
}




const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const message = document.getElementById("loginMessage");
    const button = loginForm.querySelector("button");

    message.textContent = "Logging in...";
    button.disabled = true;

    try {

        const { data, error } =
            await supabaseClient.auth.signInWithPassword({
                email,
                password
            });

        if (error) throw error;

        message.textContent = "Successfully logged in!";

        console.log("Logged in:", data.user);

    } catch (error) {

        message.textContent = getAuthError(error);

    } finally {

        button.disabled = false;

    }

});




const signupForm = document.getElementById("signupForm");

signupForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const username = document
        .getElementById("signupUsername")
        .value.trim();

    const email = document
        .getElementById("signupEmail")
        .value.trim();

    const password = document
        .getElementById("signupPassword")
        .value;

    const confirmPassword = document
        .getElementById("confirmPassword")
        .value;

    const message = document.getElementById("signupMessage");
    const button = signupForm.querySelector("button");

    message.textContent = "";

    

    const usernameError = validateUsername(username);

    if (usernameError) {
        message.textContent = usernameError;
        return;
    }

    

    if (password.length < 8) {
        message.textContent =
            "Password must be at least 8 characters.";
        return;
    }

    if (password !== confirmPassword) {
        message.textContent =
            "Your passwords do not match.";
        return;
    }

    button.disabled = true;
    message.textContent = "Creating your account...";

    try {

        const { data, error } =
            await supabaseClient.auth.signUp({

                email,
                password,

                options: {
                    data: {
                        username: username
                    }
                }

            });

        if (error) throw error;

        if (data.session) {

            message.textContent =
                "Your account has been created!";

        } else {

            message.textContent =
                "Account created! Check your email to confirm your account.";

        }

        console.log("New account:", data.user);

    } catch (error) {

        message.textContent = getAuthError(error);

    } finally {

        button.disabled = false;

    }

});




async function checkSession() {

    const { data, error } =
        await supabaseClient.auth.getSession();

    if (error) {
        console.error(error.message);
        return;
    }

    if (data.session) {
        console.log(
            "Existing session:",
            data.session.user.email
        );
    }

}

checkSession();




supabaseClient.auth.onAuthStateChange(
    (event, session) => {

        console.log("Authentication event:", event);

        if (session) {
            console.log(
                "Current account:",
                session.user.email
            );
        }

    }
);
