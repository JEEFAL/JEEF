const supabaseClient = window.supabaseClient;

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");

const loginButton = document.getElementById("loginButton");
const signupButton = document.getElementById("signupButton");

const loginMessage = document.getElementById("loginMessage");
const signupMessage = document.getElementById("signupMessage");
const usernameInput = document.getElementById("signupUsername");
const usernameStatus = document.getElementById("usernameStatus");

let usernameAvailable = false;
let usernameCheckNumber = 0;
let usernameTimer = null;

function showMessage(element, message, type = "") {
    element.textContent = message;
    element.className = `form-message ${type}`;
}

function showUsernameStatus(message, type = "") {
    usernameStatus.textContent = message;
    usernameStatus.className = `username-status ${type}`;
}

function validateUsername(username) {
    if (username.length < 3 || username.length > 20) {
        return "Username must be between 3 and 20 characters.";
    }

    if (!/^[A-Za-z0-9_]+$/.test(username)) {
        return "Use only letters, numbers, and underscores.";
    }

    const reserved = [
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

    if (reserved.includes(username.toLowerCase())) {
        return "This username is reserved.";
    }

    return null;
}

async function checkUsername(username) {
    const checkNumber = ++usernameCheckNumber;

    usernameAvailable = false;

    const error = validateUsername(username);

    if (error) {
        showUsernameStatus(error, "invalid");
        return false;
    }

    showUsernameStatus("Checking username...", "checking");

    const { data, error: checkError } = await supabaseClient.rpc(
        "is_username_available",
        {
            candidate_username: username
        }
    );

    if (checkNumber !== usernameCheckNumber) {
        return false;
    }

    if (checkError) {
        showUsernameStatus(
            "Unable to check username right now.",
            "error"
        );
        return false;
    }

    if (data === true) {
        usernameAvailable = true;
        showUsernameStatus("Username is available!", "available");
        return true;
    }

    showUsernameStatus("That username is already taken.", "taken");
    return false;
}

usernameInput.addEventListener("input", () => {
    clearTimeout(usernameTimer);

    usernameAvailable = false;
    usernameCheckNumber++;

    const username = usernameInput.value.trim();

    if (!username) {
        showUsernameStatus("");
        return;
    }

    const error = validateUsername(username);

    if (error) {
        showUsernameStatus(error, "invalid");
        return;
    }

    showUsernameStatus("Checking username...", "checking");

    usernameTimer = setTimeout(() => {
        checkUsername(username);
    }, 450);
});

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    showMessage(loginMessage, "");

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    loginButton.disabled = true;
    loginButton.textContent = "Logging in...";

    const { error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        showMessage(loginMessage, error.message, "error");
        loginButton.disabled = false;
        loginButton.textContent = "Log in";
        return;
    }

    window.location.href = "home.html";
});

signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    showMessage(signupMessage, "");

    const username = usernameInput.value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;
    const confirmPassword = document.getElementById("signupConfirmPassword").value;

    const usernameError = validateUsername(username);

    if (usernameError) {
        showMessage(signupMessage, usernameError, "error");
        return;
    }

    if (password.length < 8) {
        showMessage(
            signupMessage,
            "Your password must contain at least 8 characters.",
            "error"
        );
        return;
    }

    if (password !== confirmPassword) {
        showMessage(
            signupMessage,
            "Your passwords do not match.",
            "error"
        );
        return;
    }

    signupButton.disabled = true;
    signupButton.textContent = "Checking username...";

    const available = await checkUsername(username);

    if (!available) {
        showMessage(
            signupMessage,
            "Please choose an available username before signing up.",
            "error"
        );

        signupButton.disabled = false;
        signupButton.textContent = "Create account";
        return;
    }

    signupButton.textContent = "Creating account...";

    const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
            data: {
                username
            }
        }
    });

    if (error) {
        showMessage(signupMessage, error.message, "error");
        signupButton.disabled = false;
        signupButton.textContent = "Create account";
        return;
    }

    if (!data.session) {
        showMessage(
            signupMessage,
            "Account created, but no login session was returned. Check that Confirm email is OFF in Supabase.",
            "error"
        );

        signupButton.disabled = false;
        signupButton.textContent = "Create account";
        return;
    }

    showMessage(
        signupMessage,
        "Account created! Taking you to JEEF...",
        "success"
    );

    window.location.href = "home.html";
});

async function restoreSession() {
    const { data, error } = await supabaseClient.auth.getSession();

    if (!error && data.session) {
        window.location.href = "home.html";
    }
}

if (supabaseClient) {
    restoreSession();
} else {
    showMessage(
        signupMessage,
        "Supabase connection is missing. Check supabase.js.",
        "error"
    );
}
