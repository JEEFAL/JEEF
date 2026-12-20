
const supabaseClient = window.supabaseClient;

const themeSelect = document.getElementById("themeSelect");
const saveAppearanceButton = document.getElementById("saveAppearanceButton");
const appearanceMessage = document.getElementById("appearanceMessage");

const usernameInput = document.getElementById("usernameInput");
const usernameButton = document.getElementById("usernameButton");
const usernameMessage = document.getElementById("usernameMessage");

const passwordInput = document.getElementById("passwordInput");
const passwordButton = document.getElementById("passwordButton");
const passwordMessage = document.getElementById("passwordMessage");

const logoutButton = document.getElementById("logoutButton");
const deleteAccountButton = document.getElementById("deleteAccountButton");
const deleteMessage = document.getElementById("deleteMessage");

const imageSettings = {
    backgroundImage: {
        input: document.getElementById("backgroundInput"),
        preview: document.getElementById("backgroundPreview")
    },
    mainImage: {
        input: document.getElementById("mainInput"),
        preview: document.getElementById("mainPreview")
    },
    sideImage: {
        input: document.getElementById("sideInput"),
        preview: document.getElementById("sidePreview")
    },
    buttonsImage: {
        input: document.getElementById("buttonsInput"),
        preview: document.getElementById("buttonsPreview")
    }
};

let currentUser = null;
let preferences = {
    theme: "dark",
    backgroundImage: "",
    mainImage: "",
    sideImage: "",
    buttonsImage: ""
};

function showMessage(element, message, success = false) {
    element.textContent = message;
    element.style.color = success ? "#8bd49a" : "#ff8585";
}

function renderPreview(key, url) {
    const preview = imageSettings[key].preview;

    if (!url) {
        preview.textContent = "No image";
        return;
    }

    preview.innerHTML = "";

    const image = document.createElement("img");
    image.src = url;
    image.alt = "Customization preview";

    preview.appendChild(image);
}

function renderAllPreviews() {
    Object.keys(imageSettings).forEach(key => {
        renderPreview(key, preferences[key]);
    });
}

async function loadPreferences() {
    const { data, error } = await supabaseClient
        .from("profiles")
        .select("ui_preferences")
        .eq("id", currentUser.id)
        .single();

    if (error) {
        throw error;
    }

    preferences = {
        ...preferences,
        ...(data.ui_preferences || {})
    };

    themeSelect.value = preferences.theme || "dark";
    renderAllPreviews();
}

async function savePreferences() {
    saveAppearanceButton.disabled = true;
    saveAppearanceButton.textContent = "Saving...";

    const updatedPreferences = {
        ...preferences,
        theme: themeSelect.value
    };

    const { error } = await supabaseClient
        .from("profiles")
        .update({
            ui_preferences: updatedPreferences
        })
        .eq("id", currentUser.id);

    saveAppearanceButton.disabled = false;
    saveAppearanceButton.textContent = "Save appearance";

    if (error) {
        showMessage(appearanceMessage, error.message);
        return;
    }

    preferences = updatedPreferences;
    showMessage(appearanceMessage, "Your appearance settings have been saved.", true);
}

async function uploadImage(key, file) {
    if (!file || !file.type.startsWith("image/")) {
        showMessage(appearanceMessage, "Please choose a valid image file.");
        return;
    }

    if (file.size > 8 * 1024 * 1024) {
        showMessage(appearanceMessage, "Images must be 8 MB or smaller.");
        return;
    }

    showMessage(appearanceMessage, "Uploading image...");

    const extension = file.name.split(".").pop().toLowerCase();
    const filePath = `${currentUser.id}/ui/${key}-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabaseClient
        .storage
        .from("profile-assets")
        .upload(filePath, file, {
            upsert: true,
            contentType: file.type
        });

    if (uploadError) {
        showMessage(appearanceMessage, uploadError.message);
        return;
    }

    const { data } = supabaseClient
        .storage
        .from("profile-assets")
        .getPublicUrl(filePath);

    preferences[key] = data.publicUrl;
    renderPreview(key, data.publicUrl);

    const { error: saveError } = await supabaseClient
        .from("profiles")
        .update({
            ui_preferences: {
                ...preferences,
                theme: themeSelect.value
            }
        })
        .eq("id", currentUser.id);

    if (saveError) {
        showMessage(appearanceMessage, saveError.message);
        return;
    }

    showMessage(appearanceMessage, "Image uploaded and saved.", true);
}

async function removeImage(key) {
    preferences[key] = "";
    renderPreview(key, "");

    const { error } = await supabaseClient
        .from("profiles")
        .update({
            ui_preferences: {
                ...preferences,
                theme: themeSelect.value
            }
        })
        .eq("id", currentUser.id);

    if (error) {
        showMessage(appearanceMessage, error.message);
        return;
    }

    showMessage(appearanceMessage, "Image removed from your settings.", true);
}

async function changeUsername() {
    const username = usernameInput.value.trim();

    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
        showMessage(usernameMessage, "Username must be 3–20 characters using only letters, numbers, and underscores.");
        return;
    }

    usernameButton.disabled = true;
    usernameButton.textContent = "Updating...";

    const { error } = await supabaseClient.rpc("change_my_username", {
        new_username: username
    });

    usernameButton.disabled = false;
    usernameButton.textContent = "Update username";

    if (error) {
        showMessage(usernameMessage, error.message);
        return;
    }

    showMessage(usernameMessage, "Your username has been updated.", true);
    usernameInput.value = "";
}

async function changePassword() {
    const password = passwordInput.value;

    if (password.length < 6) {
        showMessage(passwordMessage, "Your password must be at least 6 characters.");
        return;
    }

    passwordButton.disabled = true;
    passwordButton.textContent = "Updating...";

    const { error } = await supabaseClient.auth.updateUser({
        password
    });

    passwordButton.disabled = false;
    passwordButton.textContent = "Update password";

    if (error) {
        showMessage(passwordMessage, error.message);
        return;
    }

    passwordInput.value = "";
    showMessage(passwordMessage, "Your password has been updated.", true);
}

async function logout() {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        showMessage(document.getElementById("pageMessage"), error.message);
        return;
    }

    window.location.href = "../index.html";
}

async function deleteAccount() {
    const confirmed = window.confirm(
        "Are you sure you want to permanently delete your JEEF account? This cannot be undone."
    );

    if (!confirmed) {
        return;
    }

    deleteAccountButton.disabled = true;
    deleteAccountButton.textContent = "Deleting...";

    const { error } = await supabaseClient.functions.invoke("delete-account");

    deleteAccountButton.disabled = false;
    deleteAccountButton.textContent = "Delete account";

    if (error) {
        showMessage(
            deleteMessage,
            "Account deletion is not available yet. The secure deletion function still needs to be installed."
        );
        return;
    }

    await supabaseClient.auth.signOut();
    window.location.href = "../index.html";
}

async function initializeSettings() {
    if (!supabaseClient) {
        showMessage(
            document.getElementById("pageMessage"),
            "Supabase could not load. Check your connection script."
        );
        return;
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (error || !data.session) {
        window.location.href = "../index.html";
        return;
    }

    currentUser = data.session.user;

    try {
        await loadPreferences();
    } catch (error) {
        showMessage(
            document.getElementById("pageMessage"),
            "Could not load your saved settings: " + error.message
        );
    }
}

document.querySelectorAll(".upload-button").forEach(button => {
    button.addEventListener("click", () => {
        document.getElementById(button.dataset.input).click();
    });
});

Object.keys(imageSettings).forEach(key => {
    imageSettings[key].input.addEventListener("change", event => {
        const file = event.target.files[0];

        if (file) {
            uploadImage(key, file);
        }

        event.target.value = "";
    });
});

document.querySelectorAll("[data-remove]").forEach(button => {
    button.addEventListener("click", () => {
        removeImage(button.dataset.remove);
    });
});

saveAppearanceButton.addEventListener("click", savePreferences);
usernameButton.addEventListener("click", changeUsername);
passwordButton.addEventListener("click", changePassword);
logoutButton.addEventListener("click", logout);
deleteAccountButton.addEventListener("click", deleteAccount);

initializeSettings();
