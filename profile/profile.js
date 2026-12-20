const supabaseClient = window.supabaseClient;

const pageStatus = document.getElementById("pageStatus");
const profileContent = document.getElementById("profileContent");
const profileBanner = document.getElementById("profileBanner");
const profileAvatar = document.getElementById("profileAvatar");
const avatarFallback = document.getElementById("avatarFallback");
const profileName = document.getElementById("profileName");
const profileUsername = document.getElementById("profileUsername");
const profilePronouns = document.getElementById("profilePronouns");
const profileBio = document.getElementById("profileBio");
const profileActions = document.getElementById("profileActions");
const profilePosts = document.getElementById("profilePosts");
const contentCount = document.getElementById("contentCount");
const editPanel = document.getElementById("editPanel");
const profileForm = document.getElementById("profileForm");
const editMessage = document.getElementById("editMessage");
const saveProfileButton = document.getElementById("saveProfileButton");

const logoutButton = document.getElementById("logoutButton");
const shopButton = document.getElementById("shopButton");

const displayNameInput = document.getElementById("displayNameInput");
const pronounsInput = document.getElementById("pronounsInput");
const bioInput = document.getElementById("bioInput");
const avatarInput = document.getElementById("avatarInput");
const bannerInput = document.getElementById("bannerInput");
const avatarShapeInput = document.getElementById("avatarShapeInput");
const backgroundInput = document.getElementById("backgroundInput");

let currentUser = null;
let viewedProfile = null;
let viewingOwnProfile = false;

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
}

function formatDate(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

async function loadProfilePage() {
    if (!supabaseClient) {
        pageStatus.textContent = "Couldn't connect to JEEF.";
        return;
    }

    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.replace("../index.html");
        return;
    }

    currentUser = sessionData.session.user;

    const requestedUser = new URLSearchParams(window.location.search).get("user");

    const profileId = requestedUser || currentUser.id;

    viewingOwnProfile = profileId === currentUser.id;

    const { data: profile, error } = await supabaseClient
        .from("profiles")
        .select("*")
        .eq("id", profileId)
        .maybeSingle();

    if (error) {
        pageStatus.textContent = "Couldn't load this profile: " + error.message;
        return;
    }

    if (!profile) {
        pageStatus.textContent = "Couldn't find that profile.";
        return;
    }

    viewedProfile = profile;

    renderProfile(profile);
    await loadProfilePosts(profile.id);
}

function renderProfile(profile) {
    const username = profile.username || "User";
    const displayName = profile.display_name || username;

    profileName.textContent = displayName;
    profileUsername.textContent = "@" + username;
    profilePronouns.textContent = profile.pronouns || "";
    profileBio.textContent = profile.description || "Nothing here yet.";

    profileBanner.style.backgroundImage = profile.banner_url
        ? `url("${profile.banner_url}")`
        : "none";

    profileBanner.style.backgroundColor = "#242424";

    if (profile.profile_background) {
        profileContent.style.backgroundImage =
            `url("${profile.profile_background}")`;
        profileContent.style.backgroundSize = "cover";
        profileContent.style.backgroundPosition = "center";
    } else {
        profileContent.style.backgroundImage = "none";
    }

    const shape = ["circle", "square", "star", "octagon"].includes(profile.avatar_shape)
        ? profile.avatar_shape
        : "circle";

    document.querySelector(".avatar-wrap").dataset.shape = shape;

    avatarFallback.textContent = displayName.charAt(0).toUpperCase() || "?";

    if (profile.avatar_url) {
        profileAvatar.src = profile.avatar_url;
        profileAvatar.classList.add("visible");
        avatarFallback.hidden = true;

        profileAvatar.onerror = () => {
            profileAvatar.classList.remove("visible");
            avatarFallback.hidden = false;
        };
    } else {
        profileAvatar.removeAttribute("src");
        profileAvatar.classList.remove("visible");
        avatarFallback.hidden = false;
    }

    profileActions.hidden = !viewingOwnProfile;

    profileContent.hidden = false;
    pageStatus.hidden = true;

    document.title = `JEEF — ${displayName}`;
}

async function loadProfilePosts(profileId) {
    profilePosts.innerHTML = "";

    const { data: posts, error } = await supabaseClient
        .from("content")
        .select("id, content_type, body, media_url, created_at")
        .eq("user_id", profileId)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

    if (error) {
        profilePosts.appendChild(
            createElement("div", "no-posts", "Couldn't load their posts: " + error.message)
        );
        contentCount.textContent = "Posts unavailable";
        return;
    }

    if (!posts || posts.length === 0) {
        contentCount.textContent = "0 posts";

        profilePosts.appendChild(
            createElement(
                "div",
                "no-posts",
                viewingOwnProfile
                    ? "You haven't posted anything yet."
                    : "They haven't posted anything yet."
            )
        );

        return;
    }

    contentCount.textContent =
        `${posts.length} ${posts.length === 1 ? "post" : "posts"}`;

    posts.forEach(post => {
        profilePosts.appendChild(createPostCard(post));
    });
}

function createPostCard(post) {
    const card = createElement("article", "profile-post");

    if (post.body) {
        card.appendChild(
            createElement("div", "profile-post-body", post.body)
        );
    }

    if (post.media_url) {
        const type = String(post.content_type || "").toLowerCase();
        const url = post.media_url.toLowerCase().split("?")[0];
        const video = type === "video" ||
            /\.(mp4|webm|mov|m4v|ogg)$/i.test(url);

        if (video) {
            const media = document.createElement("video");
            media.className = "profile-post-media";
            media.src = post.media_url;
            media.controls = true;
            media.playsInline = true;
            media.preload = "metadata";
            card.appendChild(media);
        } else {
            const media = document.createElement("img");
            media.className = "profile-post-media";
            media.src = post.media_url;
            media.alt = "Post image";
            media.loading = "lazy";
            card.appendChild(media);
        }
    }

    card.appendChild(
        createElement("div", "profile-post-footer", formatDate(post.created_at))
    );

    return card;
}

function openEditor() {
    if (!viewingOwnProfile || !viewedProfile) return;

    displayNameInput.value = viewedProfile.display_name || "";
    pronounsInput.value = viewedProfile.pronouns || "";
    bioInput.value = viewedProfile.description || "";
    avatarShapeInput.value = viewedProfile.avatar_shape || "circle";
    backgroundInput.value = viewedProfile.profile_background || "";

    editMessage.textContent = "";
    editPanel.hidden = false;

    editPanel.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function closeEditor() {
    editPanel.hidden = true;
}

async function uploadImage(file, folder) {
    if (!file) return null;

    if (!file.type.startsWith("image/")) {
        throw new Error("Please choose an image file.");
    }

    const extension = file.name.split(".").pop().toLowerCase();
    const filePath = `${currentUser.id}/${folder}-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabaseClient.storage
        .from("profile-assets")
        .upload(filePath, file, {
            upsert: true,
            contentType: file.type
        });

    if (uploadError) {
        throw uploadError;
    }

    const { data } = supabaseClient.storage
        .from("profile-assets")
        .getPublicUrl(filePath);

    return data.publicUrl;
}

profileForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (!viewingOwnProfile || !viewedProfile) return;

    saveProfileButton.disabled = true;
    saveProfileButton.textContent = "Saving...";
    editMessage.textContent = "";

    try {
        let avatarUrl = viewedProfile.avatar_url || null;
        let bannerUrl = viewedProfile.banner_url || null;

        if (avatarInput.files[0]) {
            avatarUrl = await uploadImage(avatarInput.files[0], "avatar");
        }

        if (bannerInput.files[0]) {
            bannerUrl = await uploadImage(bannerInput.files[0], "banner");
        }

        const updates = {
            display_name: displayNameInput.value.trim(),
            pronouns: pronounsInput.value.trim(),
            description: bioInput.value.trim(),
            avatar_url: avatarUrl,
            banner_url: bannerUrl,
            avatar_shape: avatarShapeInput.value,
            profile_background: backgroundInput.value.trim() || null,
            updated_at: new Date().toISOString()
        };

        const { data, error } = await supabaseClient
            .from("profiles")
            .update(updates)
            .eq("id", currentUser.id)
            .select()
            .single();

        if (error) {
            throw error;
        }

        viewedProfile = data;
        renderProfile(data);
        closeEditor();

        avatarInput.value = "";
        bannerInput.value = "";
    } catch (error) {
        editMessage.textContent = "Couldn't save your changes: " + error.message;
    } finally {
        saveProfileButton.disabled = false;
        saveProfileButton.textContent = "Save changes";
    }
});

document.getElementById("editProfileButton").addEventListener("click", openEditor);
document.getElementById("closeEditButton").addEventListener("click", closeEditor);

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        logoutButton.disabled = false;
        alert(error.message);
        return;
    }

    window.location.replace("../index.html");
});

shopButton.addEventListener("click", () => {
    alert("The shop isn't ready yet.");
});

loadProfilePage();
