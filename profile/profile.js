const supabaseClient = window.supabaseClient;

const $ = id => document.getElementById(id);

let currentUser = null;
let viewedProfile = null;
let viewingOwnProfile = false;
let profilePosts = [];

const profileContent = $("profileContent");
const pageStatus = $("pageStatus");
const profilePostsContainer = $("profilePosts");
const managePostsContainer = $("managePosts");

function makeElement(tag, className, text) {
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

function isVideo(item) {
    const type = String(item.content_type || "").toLowerCase();
    const url = String(item.media_url || "").toLowerCase().split("?")[0];

    return type === "video" || /\.(mp4|webm|mov|m4v|ogg)$/i.test(url);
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

    const requestedUser = new URLSearchParams(location.search).get("user");
    const profileId = requestedUser || currentUser.id;

    viewingOwnProfile = profileId === currentUser.id;

    const { data, error } = await supabaseClient
        .from("profiles")
        .select("*")
        .eq("id", profileId)
        .maybeSingle();

    if (error) {
        pageStatus.textContent = "Couldn't load this profile: " + error.message;
        return;
    }

    if (!data) {
        pageStatus.textContent = "Couldn't find that profile.";
        return;
    }

    viewedProfile = data;

    renderProfile(data);

    if (viewingOwnProfile) {
        $("profileActions").hidden = false;
    }

    await loadPosts();

    profileContent.hidden = false;
    pageStatus.hidden = true;
}

function renderProfile(profile) {
    const username = profile.username || "User";
    const displayName = profile.display_name || username;

    $("profileName").textContent = displayName;
    $("profileUsername").textContent = "@" + username;
    $("profilePronouns").textContent = profile.pronouns || "";
    $("profileBio").textContent = profile.description || "Nothing here yet.";

    $("profileBanner").style.backgroundImage = profile.banner_url
        ? `url("${profile.banner_url}")`
        : "none";

    profileContent.style.backgroundImage = profile.profile_background
        ? `url("${profile.profile_background}")`
        : "none";

    const shape = ["circle", "square", "star", "octagon"].includes(profile.avatar_shape)
        ? profile.avatar_shape
        : "circle";

    $("avatarWrap").dataset.shape = shape;

    $("avatarFallback").textContent = displayName.charAt(0).toUpperCase() || "?";

    const avatar = $("profileAvatar");

    avatar.onerror = () => {
        avatar.classList.remove("visible");
        $("avatarFallback").hidden = false;
    };

    if (profile.avatar_url) {
        avatar.src = profile.avatar_url;
        avatar.classList.add("visible");
        $("avatarFallback").hidden = true;
    } else {
        avatar.removeAttribute("src");
        avatar.classList.remove("visible");
        $("avatarFallback").hidden = false;
    }

    document.title = `JEEF — ${displayName}`;
}

async function loadPosts() {
    const { data, error } = await supabaseClient
        .from("content")
        .select("id, user_id, content_type, body, media_url, is_published, created_at")
        .eq("user_id", viewedProfile.id)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

    if (error) {
        profilePostsContainer.innerHTML = "";
        profilePostsContainer.appendChild(
            makeElement("div", "no-posts", "Couldn't load posts: " + error.message)
        );
        return;
    }

    profilePosts = data || [];

    $("contentCount").textContent =
        `${profilePosts.length} ${profilePosts.length === 1 ? "post" : "posts"}`;

    renderPosts();
    renderManagePosts();
}

function renderPosts() {
    profilePostsContainer.innerHTML = "";

    if (profilePosts.length === 0) {
        profilePostsContainer.appendChild(
            makeElement(
                "div",
                "no-posts",
                viewingOwnProfile
                    ? "You haven't shared anything yet."
                    : "They haven't shared anything yet."
            )
        );
        return;
    }

    profilePosts.forEach(post => {
        const card = makeElement("article", "profile-post");

        if (post.body) {
            card.appendChild(
                makeElement("div", "profile-post-body", post.body)
            );
        }

        if (post.media_url) {
            if (isVideo(post)) {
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
            makeElement("div", "profile-post-footer", formatDate(post.created_at))
        );

        profilePostsContainer.appendChild(card);
    });
}

function renderManagePosts() {
    managePostsContainer.innerHTML = "";

    if (!profilePosts.length) {
        managePostsContainer.appendChild(
            makeElement("div", "no-posts", "Your posts will show up here.")
        );
        return;
    }

    profilePosts.forEach(post => {
        const item = makeElement("div", "manage-post");
        const info = makeElement("div", "manage-post-info");

        info.appendChild(
            makeElement(
                "strong",
                "",
                isVideo(post) ? "Video" : "Post"
            )
        );

        info.appendChild(
            makeElement(
                "span",
                "",
                (post.body || "No text") + " · " + formatDate(post.created_at)
            )
        );

        const deleteButton = makeElement("button", "delete-button", "Delete");
        deleteButton.type = "button";

        deleteButton.addEventListener("click", () => deletePost(post, deleteButton));

        item.append(info, deleteButton);
        managePostsContainer.appendChild(item);
    });
}

async function uploadFile(bucket, file, folder) {
    if (!file) return null;

    const safeName = file.name
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "-");

    const path = `${currentUser.id}/${folder}-${crypto.randomUUID()}-${safeName}`;

    const { error } = await supabaseClient.storage
        .from(bucket)
        .upload(path, file, {
            contentType: file.type,
            upsert: false
        });

    if (error) throw error;

    const { data } = supabaseClient.storage
        .from(bucket)
        .getPublicUrl(path);

    return data.publicUrl;
}

function validateImage(file) {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
        throw new Error("Please choose an image file.");
    }

    if (file.size > 10 * 1024 * 1024) {
        throw new Error("Images must be 10 MB or smaller.");
    }
}

function validateContentFile(file, type) {
    if (!file) return;

    if (type === "video") {
        if (!file.type.startsWith("video/")) {
            throw new Error("Please choose a video file.");
        }

        if (file.size > 100 * 1024 * 1024) {
            throw new Error("Videos must be 100 MB or smaller.");
        }
    } else {
        if (!file.type.startsWith("image/")) {
            throw new Error("Please choose an image for your post.");
        }

        if (file.size > 10 * 1024 * 1024) {
            throw new Error("Images must be 10 MB or smaller.");
        }
    }
}

$("profileForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!viewingOwnProfile || !viewedProfile) return;

    const button = $("saveProfileButton");
    button.disabled = true;
    button.textContent = "Saving...";
    $("editMessage").textContent = "";

    try {
        const avatarFile = $("avatarInput").files[0];
        const bannerFile = $("bannerInput").files[0];
        const backgroundFile = $("backgroundInput").files[0];

        validateImage(avatarFile);
        validateImage(bannerFile);
        validateImage(backgroundFile);

        let avatarUrl = viewedProfile.avatar_url || null;
        let bannerUrl = viewedProfile.banner_url || null;
        let backgroundUrl = viewedProfile.profile_background || null;

        if (avatarFile) {
            avatarUrl = await uploadFile("profile-assets", avatarFile, "avatar");
        }

        if (bannerFile) {
            bannerUrl = await uploadFile("profile-assets", bannerFile, "banner");
        }

        if (backgroundFile) {
            backgroundUrl = await uploadFile("profile-assets", backgroundFile, "background");
        }

        const updates = {
            display_name: $("displayNameInput").value.trim(),
            pronouns: $("pronounsInput").value.trim(),
            description: $("bioInput").value.trim(),
            avatar_url: avatarUrl,
            banner_url: bannerUrl,
            profile_background: backgroundUrl,
            avatar_shape: $("avatarShapeInput").value,
            updated_at: new Date().toISOString()
        };

        const { data, error } = await supabaseClient
            .from("profiles")
            .update(updates)
            .eq("id", currentUser.id)
            .select()
            .single();

        if (error) throw error;

        viewedProfile = data;
        renderProfile(data);

        $("avatarInput").value = "";
        $("bannerInput").value = "";
        $("backgroundInput").value = "";

        $("editPanel").hidden = true;
        $("editMessage").textContent = "Your profile has been saved.";
    } catch (error) {
        $("editMessage").textContent = "Couldn't save: " + error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Save changes";
    }
});

$("contentForm").addEventListener("submit", async event => {
    event.preventDefault();

    if (!viewingOwnProfile) return;

    const button = $("publishButton");
    const message = $("contentMessage");
    const type = $("contentTypeInput").value;
    const body = $("contentTextInput").value.trim();
    const file = $("contentMediaInput").files[0];

    if (!body && !file) {
        message.textContent = "Add some text or choose a file first.";
        return;
    }

    button.disabled = true;
    button.textContent = "Sharing...";
    message.textContent = "";

    try {
        validateContentFile(file, type);

        let mediaUrl = null;

        if (file) {
            mediaUrl = await uploadFile("content-media", file, type);
        }

        const { error } = await supabaseClient
            .from("content")
            .insert({
                user_id: currentUser.id,
                content_type: type,
                body: body || null,
                media_url: mediaUrl,
                is_published: true
            });

        if (error) throw error;

        $("contentTextInput").value = "";
        $("contentMediaInput").value = "";
        message.textContent = "Shared!";

        await loadPosts();
    } catch (error) {
        message.textContent = "Couldn't share that: " + error.message;
    } finally {
        button.disabled = false;
        button.textContent = "Share it";
    }
});

async function deletePost(post, button) {
    if (!confirm("Delete this post? This can't be undone.")) return;

    button.disabled = true;
    button.textContent = "Deleting...";

    const { error } = await supabaseClient
        .from("content")
        .delete()
        .eq("id", post.id)
        .eq("user_id", currentUser.id);

    if (error) {
        alert("Couldn't delete that post: " + error.message);
        button.disabled = false;
        button.textContent = "Delete";
        return;
    }

    if (post.media_url) {
        const buckets = ["content-media"];
        for (const bucket of buckets) {
            const marker = `/storage/v1/object/public/${bucket}/`;

            if (post.media_url.includes(marker)) {
                const path = decodeURIComponent(post.media_url.split(marker)[1]);

                await supabaseClient.storage.from(bucket).remove([path]);
            }
        }
    }

    await loadPosts();
}

function openPanel(panelToOpen) {
    $("editPanel").hidden = panelToOpen !== "edit";
    $("managePanel").hidden = panelToOpen !== "manage";

    panelToOpen === "edit"
        ? $("editPanel").scrollIntoView({ behavior: "smooth" })
        : $("managePanel").scrollIntoView({ behavior: "smooth" });
}

$("editProfileButton").addEventListener("click", () => {
    $("displayNameInput").value = viewedProfile.display_name || "";
    $("pronounsInput").value = viewedProfile.pronouns || "";
    $("bioInput").value = viewedProfile.description || "";
    $("avatarShapeInput").value = viewedProfile.avatar_shape || "circle";

    $("editMessage").textContent = "";
    openPanel("edit");
});

$("manageContentButton").addEventListener("click", () => {
    openPanel("manage");
});

$("closeEditButton").addEventListener("click", () => {
    $("editPanel").hidden = true;
});

$("closeManageButton").addEventListener("click", () => {
    $("managePanel").hidden = true;
});

$("contentTypeInput").addEventListener("change", () => {
    const type = $("contentTypeInput").value;
    $("contentMediaInput").accept =
        type === "video" ? "video/*" : "image/*";
});

$("logoutButton").addEventListener("click", async () => {
    $("logoutButton").disabled = true;

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        $("logoutButton").disabled = false;
        alert(error.message);
        return;
    }

    window.location.replace("../index.html");
});

$("shopButton").addEventListener("click", () => {
    alert("The shop isn't ready yet.");
});

loadProfilePage();
