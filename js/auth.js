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
        "admin", "administrator", "support", "staff",
        "system", "root", "api", "null", "undefined",
        "login", "signup", "settings", "help", "about",
        "terms", "privacy", "moderator", "mod"
    ];

    if (reserved.includes(username.toLowerCase())) {
        return "This username is reserved.";
    }

    return null;
}

async function checkUsername(username) {
    const checkNumber = ++usernameCheckNumber;
    usernameAvailable = false;

    const validationError = validateUsername(username);

    if (validationError) {
        showUsernameStatus(validationError, "invalid");
        return false;
    }

    if (!supabaseClient) {
        showUsernameStatus(
            "Supabase connection is missing. Please refresh the page.",
            "error"
        );
        return false;
    }

    showUsernameStatus("Checking username...", "checking");

    try {
        const { data, error } = await supabaseClient.rpc(
            "is_username_available",
            {
                candidate_username: username
            }
        );

        if (checkNumber !== usernameCheckNumber) {
            return false;
        }

        if (error) {
            console.error("Username check error:", error);
            showUsernameStatus(
                `Username check failed: ${error.message}`,
                "error"
            );
            return false;
        }

        if (data === true) {
            usernameAvailable = true;
            showUsernameStatus("Username is available!", "available");
            return true;
        }

        if (data === false) {
            showUsernameStatus("That username is already taken.", "taken");
            return false;
        }

        showUsernameStatus(
            "The username check returned an unexpected response.",
            "error"
        );

        return false;

    } catch (error) {
        console.error("Username check exception:", error);

        if (checkNumber === usernameCheckNumber) {
            showUsernameStatus(
                `Username check failed: ${error.message}`,
                "error"
            );
        }

        return false;
    }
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

    const validationError = validateUsername(username);

    if (validationError) {
        showUsernameStatus(validationError, "invalid");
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

    try {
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

        window.location.href = "home/home.html";

    } catch (error) {
        showMessage(loginMessage, error.message, "error");
        loginButton.disabled = false;
        loginButton.textContent = "Log in";
    }
});

signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    showMessage(signupMessage, "");

    const username = usernameInput.value.trim();
    const email = document.getElementById("signupEmail").value.trim();
    const password = document.getElementById("signupPassword").value;
    const confirmPassword =
        document.getElementById("signupConfirmPassword").value;

    const validationError = validateUsername(username);

    if (validationError) {
        showMessage(signupMessage, validationError, "error");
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
            "Please fix the username issue before creating your account.",
            "error"
        );

        signupButton.disabled = false;
        signupButton.textContent = "Create account";
        return;
    }

    signupButton.textContent = "Creating account...";

    try {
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
                "Account created, but no session was returned. Check that email confirmation is disabled in Supabase.",
                "error"
            );

            signupButton.disabled = false;
            signupButton.textContent = "Create account";
            return;
        }

        showMessage(
            signupMessage,
            "Account created! Welcome to JEEF.",
            "success"
        );

        window.location.href = "home/home.html";

    } catch (error) {
        console.error("Signup error:", error);

        showMessage(
            signupMessage,
            `Signup failed: ${error.message}`,
            "error"
        );

        signupButton.disabled = false;
        signupButton.textContent = "Create account";
    }
});

async function restoreSession() {
    if (!supabaseClient) {
        return;
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (!error && data.session) {
        window.location.replace("home/home.html");
    }
}

restoreSession();
