
const supabaseClient = window.supabaseClient;

const feedContainer = document.getElementById("feedContainer");
const usernameDisplay = document.getElementById("username");
const welcomeMessage = document.getElementById("welcomeMessage");
const refreshButton = document.getElementById("refreshButton");

const logoutButton = document.getElementById("logoutButton");
const profileButton = document.getElementById("profileButton");
const settingsButton = document.getElementById("settingsButton");
const homeButton = document.getElementById("homeButton");

const notificationsButton = document.getElementById("notificationsButton");
const notificationsPanel = document.getElementById("notificationsPanel");
const closeNotificationsButton = document.getElementById("closeNotificationsButton");
const notificationCount = document.getElementById("notificationCount");
const notificationList = document.getElementById("notificationList");
const muteNotificationsButton = document.getElementById("muteNotificationsButton");
const notificationMuteStatus = document.getElementById("notificationMuteStatus");

const favoritesButton = document.getElementById("favoritesButton");
const favoritesPanel = document.getElementById("favoritesPanel");
const favoritesList = document.getElementById("favoritesList");
const closeFavoritesButton = document.getElementById("closeFavoritesButton");

const createButton = document.getElementById("createButton");
const createModal = document.getElementById("createModal");
const closeCreateButton = document.getElementById("closeCreateButton");
const createForm = document.getElementById("createForm");
const createType = document.getElementById("createType");
const createBody = document.getElementById("createBody");
const createFile = document.getElementById("createFile");
const createFileNote = document.getElementById("createFileNote");
const createStatus = document.getElementById("createStatus");
const publishButton = document.getElementById("publishButton");

const filterButtons = document.querySelectorAll("[data-filter]");

let currentUser = null;
let allContent = [];
let currentFilter = "all";
let likedContent = new Set();
let favoriteCreators = new Set();
let commentCounts = {};
let notificationsMuted = false;
let notificationItems = [];
let loadingNotifications = false;

const themeColors = {
    dark: {
        page: "#101010",
        panel: "#191919",
        panelAlt: "#222222",
        text: "#f1f1f1",
        muted: "#a0a0a0",
        border: "#353535",
        button: "#eeeeee",
        buttonText: "#111111"
    },
    light: {
        page: "#eeeeee",
        panel: "#ffffff",
        panelAlt: "#e5e5e5",
        text: "#171717",
        muted: "#666666",
        border: "#cccccc",
        button: "#171717",
        buttonText: "#ffffff"
    },
    gray: {
        page: "#252525",
        panel: "#303030",
        panelAlt: "#3a3a3a",
        text: "#eeeeee",
        muted: "#aaaaaa",
        border: "#505050",
        button: "#dddddd",
        buttonText: "#171717"
    }
};

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const characters = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return characters[character];
    });
}

function formatDate(value) {
    if (!value) return "";

    return new Date(value).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function getProfileName(profile) {
    return profile?.display_name || profile?.username || "Creator";
}

function getProfileLink(userId) {
    return `../profile/profile.html?user=${encodeURIComponent(userId)}`;
}

function showStatus(element, message, isError = false) {
    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? "#d77b7b" : "";
}

function publicTable(tableName) {
    return supabaseClient.schema("public").from(tableName);
}

function installAppearanceStyles() {
    if (document.getElementById("jeefAppearanceStyles")) return;

    const style = document.createElement("style");
    style.id = "jeefAppearanceStyles";

    style.textContent = `
        :root {
            --ui-page: #101010;
            --ui-panel: #191919;
            --ui-panel-alt: #222222;
            --ui-text: #f1f1f1;
            --ui-muted: #a0a0a0;
            --ui-border: #353535;
            --ui-button: #eeeeee;
            --ui-button-text: #111111;
            --ui-page-image: none;
            --ui-main-image: none;
            --ui-side-image: none;
            --ui-buttons-image: none;
        }

        body {
            background-color: var(--ui-page) !important;
            background-image: var(--ui-page-image) !important;
            color: var(--ui-text) !important;
        }

        .topbar, .feed-section, .side-panel, .feed-card,
        .favorites-panel, .create-modal, .notifications-panel {
            color: var(--ui-text);
            border-color: var(--ui-border);
        }

        .topbar, .side-panel, .favorites-panel, .notifications-panel {
            background-color: var(--ui-panel);
        }

        .feed-section {
            background-color: var(--ui-panel);
            background-image: var(--ui-main-image);
        }

        .side-panel {
            background-image: var(--ui-side-image);
        }

        .top-actions button, .feed-options button,
        .favorites-panel button, .notifications-panel button,
        .create-modal button {
            background-color: var(--ui-button);
            color: var(--ui-button-text);
            background-image: var(--ui-buttons-image);
            background-size: cover;
            background-position: center;
        }

        input, textarea, select {
            color: var(--ui-text);
            border-color: var(--ui-border);
        }

        .feed-card, .comment, .notification-item, .favorite-creator {
            border-color: var(--ui-border);
        }

        .feed-card, .notification-item {
            background-color: var(--ui-panel-alt);
        }

        .feed-card a, .notification-item a, .favorite-creator {
            color: var(--ui-text);
        }

        .favorite-creator:visited,
        .favorite-creator:active,
        .favorite-creator:hover {
            color: var(--ui-text);
        }

        .muted, .feed-date, .feed-type, .notification-date {
            color: var(--ui-muted);
        }
    `;

    document.head.appendChild(style);
}

function applyUISettings(preferences = {}) {
    installAppearanceStyles();

    const theme = themeColors[preferences.theme] || themeColors.dark;

    document.documentElement.style.setProperty("--ui-page", theme.page);
    document.documentElement.style.setProperty("--ui-panel", theme.panel);
    document.documentElement.style.setProperty("--ui-panel-alt", theme.panelAlt);
    document.documentElement.style.setProperty("--ui-text", theme.text);
    document.documentElement.style.setProperty("--ui-muted", theme.muted);
    document.documentElement.style.setProperty("--ui-border", theme.border);
    document.documentElement.style.setProperty("--ui-button", theme.button);
    document.documentElement.style.setProperty("--ui-button-text", theme.buttonText);

    document.documentElement.style.setProperty(
        "--ui-page-image",
        preferences.backgroundImage ? `url("${preferences.backgroundImage}")` : "none"
    );

    document.documentElement.style.setProperty(
        "--ui-main-image",
        preferences.mainImage ? `url("${preferences.mainImage}")` : "none"
    );

    document.documentElement.style.setProperty(
        "--ui-side-image",
        preferences.sideImage ? `url("${preferences.sideImage}")` : "none"
    );

    document.documentElement.style.setProperty(
        "--ui-buttons-image",
        preferences.buttonsImage ? `url("${preferences.buttonsImage}")` : "none"
    );
}

async function loadUserRelationships() {
    if (!currentUser) return;

    const [likesResult, favoritesResult] = await Promise.all([
        publicTable("content_likes")
            .select("content_id")
            .eq("user_id", currentUser.id),
        publicTable("follows")
            .select("following_id")
            .eq("follower_id", currentUser.id)
    ]);

    if (!likesResult.error) {
        likedContent = new Set((likesResult.data || []).map(item => item.content_id));
    }

    if (!favoritesResult.error) {
        favoriteCreators = new Set((favoritesResult.data || []).map(item => item.following_id));
    }
}

async function loadFeed() {
    if (!feedContainer) return;

    feedContainer.innerHTML = "<p class='feed-loading'>Loading creations...</p>";

    const { data, error } = await publicTable("content")
        .select("id, user_id, content_type, body, media_url, is_published, created_at")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        console.error("Feed loading error:", error);
        feedContainer.innerHTML = "<p>Couldn't load the feed. Try refreshing.</p>";
        return;
    }

    allContent = data || [];

    const creatorIds = [...new Set(allContent.map(item => item.user_id))];
    const profilesById = {};

    if (creatorIds.length) {
        const { data: profiles } = await publicTable("profiles")
            .select("id, username, display_name")
            .in("id", creatorIds);

        (profiles || []).forEach(profile => {
            profilesById[profile.id] = profile;
        });
    }

    const contentIds = allContent.map(item => item.id);
    commentCounts = {};

    if (contentIds.length) {
        const { data: comments } = await publicTable("content_comments")
            .select("content_id")
            .in("content_id", contentIds);

        (comments || []).forEach(comment => {
            commentCounts[comment.content_id] = (commentCounts[comment.content_id] || 0) + 1;
        });
    }

    const { data: likes } = contentIds.length
        ? await publicTable("content_likes")
            .select("content_id")
            .in("content_id", contentIds)
        : { data: [] };

    const likeCounts = {};

    (likes || []).forEach(like => {
        likeCounts[like.content_id] = (likeCounts[like.content_id] || 0) + 1;
    });

    allContent.forEach(item => {
        item.creator = profilesById[item.user_id] || null;
        item.likeCount = likeCounts[item.id] || 0;
        item.commentCount = commentCounts[item.id] || 0;
    });

    renderFeed();
}

function createFeedCard(item) {
    const card = document.createElement("article");
    card.className = "feed-card";
    card.dataset.contentId = item.id;

    const creatorName = getProfileName(item.creator);
    const username = item.creator?.username || "creator";
    const creatorLink = getProfileLink(item.user_id);
    const isLiked = likedContent.has(item.id);
    const isFavorited = favoriteCreators.has(item.user_id);
    const isOwnContent = item.user_id === currentUser?.id;

    const mediaHTML = item.media_url
        ? item.content_type === "video"
            ? `<video class="feed-media" src="${escapeHTML(item.media_url)}" controls playsinline preload="metadata"></video>`
            : `<img class="feed-media" src="${escapeHTML(item.media_url)}" alt="Creation by ${escapeHTML(creatorName)}" loading="lazy">`
        : "";

    card.innerHTML = `
        <div class="feed-card-header">
            <div class="feed-creator">
                <a href="${creatorLink}" class="creator-name">${escapeHTML(creatorName)}</a>
                <span class="creator-username">@${escapeHTML(username)}</span>
            </div>
            <span class="feed-date">${formatDate(item.created_at)}</span>
        </div>
        ${item.body ? `<div class="feed-body">${escapeHTML(item.body).replace(/\n/g, "<br>")}</div>` : ""}
        ${mediaHTML}
        <div class="feed-card-footer">
            <span class="feed-type">${escapeHTML(item.content_type)}</span>
            <div class="feed-actions">
                <button class="like-button ${isLiked ? "active" : ""}" data-action="like">
                    ${isLiked ? "Liked" : "Like"} (${item.likeCount})
                </button>
                <button data-action="comments">Comments (${item.commentCount})</button>
                ${!isOwnContent ? `
                    <button class="favorite-button ${isFavorited ? "active" : ""}" data-action="favorite">
                        ${isFavorited ? "Favorited" : "Favorite"}
                    </button>
                ` : ""}
            </div>
        </div>
        <div class="comments-area" hidden></div>
    `;

    const video = card.querySelector("video.feed-media");

    if (video) {
        video.muted = false;
        video.defaultMuted = false;
        video.volume = 1;

        video.addEventListener("loadedmetadata", () => {
            video.muted = false;
            video.defaultMuted = false;
            video.volume = 1;
        });
    }

    card.querySelector('[data-action="like"]').addEventListener("click", () => toggleLike(item, card));

    card.querySelector('[data-action="comments"]').addEventListener("click", () => {
        const area = card.querySelector(".comments-area");

        if (area.hidden) {
            area.hidden = false;
            loadComments(item, area);
        } else {
            area.hidden = true;
        }
    });

    const favoriteAction = card.querySelector('[data-action="favorite"]');

    if (favoriteAction) {
        favoriteAction.addEventListener("click", () => toggleFavorite(item.user_id, favoriteAction));
    }

    return card;
}

function renderFeed() {
    if (!feedContainer) return;

    const filteredContent = currentFilter === "all"
        ? allContent
        : allContent.filter(item => item.content_type === currentFilter);

    feedContainer.innerHTML = "";

    if (!filteredContent.length) {
        feedContainer.innerHTML = "<p class='feed-empty'>Nothing here yet. Check back later.</p>";
        return;
    }

    filteredContent.forEach(item => feedContainer.appendChild(createFeedCard(item)));
}

async function toggleLike(item, card) {
    if (!currentUser) return;

    const button = card.querySelector('[data-action="like"]');
    button.disabled = true;

    if (likedContent.has(item.id)) {
        const { error } = await publicTable("content_likes")
            .delete()
            .eq("content_id", item.id)
            .eq("user_id", currentUser.id);

        if (!error) {
            likedContent.delete(item.id);
            item.likeCount = Math.max(0, (item.likeCount || 0) - 1);
        } else {
            console.error("Unlike error:", error);
        }
    } else {
        const { error } = await publicTable("content_likes")
            .insert({ content_id: item.id, user_id: currentUser.id });

        if (!error) {
            likedContent.add(item.id);
            item.likeCount = (item.likeCount || 0) + 1;
        } else {
            console.error("Like error:", error);
        }
    }

    button.disabled = false;
    button.textContent = `${likedContent.has(item.id) ? "Liked" : "Like"} (${item.likeCount || 0})`;
    button.classList.toggle("active", likedContent.has(item.id));
}

async function toggleFavorite(creatorId, button) {
    if (!currentUser || creatorId === currentUser.id) return;

    button.disabled = true;

    if (favoriteCreators.has(creatorId)) {
        const { error } = await publicTable("follows")
            .delete()
            .eq("follower_id", currentUser.id)
            .eq("following_id", creatorId);

        if (!error) favoriteCreators.delete(creatorId);
        else console.error("Unfavorite error:", error);
    } else {
        const { error } = await publicTable("follows")
            .insert({ follower_id: currentUser.id, following_id: creatorId });

        if (!error) favoriteCreators.add(creatorId);
        else console.error("Favorite error:", error);
    }

    button.disabled = false;
    button.textContent = favoriteCreators.has(creatorId) ? "Favorited" : "Favorite";
    button.classList.toggle("active", favoriteCreators.has(creatorId));

    if (favoritesPanel && !favoritesPanel.hidden) loadFavorites();
}

async function loadComments(item, area) {
    area.innerHTML = "<p>Loading comments...</p>";

    const { data: comments, error } = await publicTable("content_comments")
        .select("id, user_id, body, created_at")
        .eq("content_id", item.id)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Comment loading error:", error);
        area.innerHTML = "<p>Couldn't load comments.</p>";
        return;
    }

    const authorIds = [...new Set((comments || []).map(comment => comment.user_id))];
    const profilesById = {};

    if (authorIds.length) {
        const { data: profiles } = await publicTable("profiles")
            .select("id, username, display_name")
            .in("id", authorIds);

        (profiles || []).forEach(profile => {
            profilesById[profile.id] = profile;
        });
    }

    area.innerHTML = `
        <div class="comments-list">
            ${(comments || []).map(comment => {
                const profile = profilesById[comment.user_id];
                const author = getProfileName(profile);
                const link = getProfileLink(comment.user_id);

                return `
                    <div class="comment" data-comment-id="${escapeHTML(comment.id)}">
                        <div class="comment-content">
                            <a href="${link}">${escapeHTML(author)}</a>
                            <span>${escapeHTML(comment.body)}</span>
                        </div>
                        <div class="comment-meta">
                            <span>${formatDate(comment.created_at)}</span>
                            ${comment.user_id === currentUser.id
                                ? `<button data-delete-comment="${escapeHTML(comment.id)}">Delete</button>`
                                : ""}
                        </div>
                    </div>
                `;
            }).join("") || "<p>No comments yet.</p>"}
        </div>
        <form class="comment-form">
            <input name="comment" type="text" placeholder="Write a comment..." maxlength="1000" required>
            <button type="submit">Send</button>
        </form>
    `;

    area.querySelectorAll("[data-delete-comment]").forEach(button => {
        button.addEventListener("click", () => deleteComment(button.dataset.deleteComment, item, area));
    });

    const form = area.querySelector(".comment-form");

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const input = form.elements.comment;
        const body = input.value.trim();

        if (!body) return;

        const sendButton = form.querySelector("button");
        sendButton.disabled = true;

        const { error: insertError } = await publicTable("content_comments")
            .insert({ content_id: item.id, user_id: currentUser.id, body });

        sendButton.disabled = false;

        if (insertError) {
            console.error("Comment insert error:", insertError);
            alert("Couldn't send your comment. Please try again.");
            return;
        }

        item.commentCount = (item.commentCount || 0) + 1;

        const card = feedContainer.querySelector(`[data-content-id="${item.id}"]`);
        const commentButton = card?.querySelector('[data-action="comments"]');

        if (commentButton) commentButton.textContent = `Comments (${item.commentCount})`;

        await loadComments(item, area);
        await loadNotifications();
    });
}

async function deleteComment(commentId, item, area) {
    const { error } = await publicTable("content_comments")
        .delete()
        .eq("id", commentId)
        .eq("user_id", currentUser.id);

    if (error) {
        console.error("Comment deletion error:", error);
        alert("Couldn't delete that comment.");
        return;
    }

    item.commentCount = Math.max(0, (item.commentCount || 0) - 1);

    const card = feedContainer.querySelector(`[data-content-id="${item.id}"]`);
    const commentButton = card?.querySelector('[data-action="comments"]');

    if (commentButton) commentButton.textContent = `Comments (${item.commentCount})`;

    loadComments(item, area);
}

async function loadFavorites() {
    if (!favoritesList || !currentUser) return;

    favoritesList.innerHTML = "<p>Loading favorites...</p>";

    const { data: follows, error } = await publicTable("follows")
        .select("following_id")
        .eq("follower_id", currentUser.id);

    if (error) {
        console.error("Favorites loading error:", error);
        favoritesList.innerHTML = "<p>Couldn't load your favorites.</p>";
        return;
    }

    const creatorIds = (follows || []).map(item => item.following_id);

    if (!creatorIds.length) {
        favoritesList.innerHTML = "<p>You haven't favorited any creators yet.</p>";
        return;
    }

    const { data: profiles, error: profilesError } = await publicTable("profiles")
        .select("id, username, display_name")
        .in("id", creatorIds);

    if (profilesError) {
        console.error("Favorite profiles error:", profilesError);
        favoritesList.innerHTML = "<p>Couldn't load your favorite creators.</p>";
        return;
    }

    favoritesList.innerHTML = "";

    (profiles || []).forEach(profile => {
        const link = document.createElement("a");
        link.className = "favorite-creator";
        link.href = getProfileLink(profile.id);
        link.textContent = `${getProfileName(profile)} (@${profile.username || "creator"})`;
        favoritesList.appendChild(link);
    });
}

function updateFileOptions() {
    if (!createType || !createFileNote || !createFile) return;

    if (createType.value === "video") {
        createFile.accept = "video/*";
        createFileNote.textContent = "Videos up to 50 MB.";
    } else {
        createFile.accept = "image/*";
        createFileNote.textContent = "Images up to 10 MB.";
    }
}

async function uploadContentFile(file, contentType) {
    if (!file) return null;

    const isVideo = contentType === "video";
    const maxSize = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;

    if (file.size > maxSize) {
        throw new Error(isVideo
            ? "Videos must be 50 MB or smaller."
            : "Images must be 10 MB or smaller.");
    }

    const extension = file.name.split(".").pop()?.toLowerCase() || "file";
    const filePath = `${currentUser.id}/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabaseClient.storage
        .from("content-media")
        .upload(filePath, file, { cacheControl: "3600", upsert: false });

    if (uploadError) throw uploadError;

    const { data } = supabaseClient.storage
        .from("content-media")
        .getPublicUrl(filePath);

    return data.publicUrl;
}

async function publishContent(event) {
    event.preventDefault();

    if (!currentUser) return;

    const contentType = createType.value;
    const body = createBody.value.trim();
    const file = createFile.files[0];

    if (!body && !file) {
        showStatus(createStatus, "Add some writing or choose a file.", true);
        return;
    }

    if (!["post", "video"].includes(contentType)) {
        showStatus(createStatus, "Choose a valid creation type.", true);
        return;
    }

    publishButton.disabled = true;
    showStatus(createStatus, "Publishing...");

    try {
        const mediaUrl = file ? await uploadContentFile(file, contentType) : null;

        const { error } = await publicTable("content")
            .insert({
                user_id: currentUser.id,
                content_type: contentType,
                body: body || null,
                media_url: mediaUrl,
                is_published: true
            });

        if (error) throw error;

        createForm.reset();
        updateFileOptions();
        showStatus(createStatus, "Your creation has been posted.");

        await loadFeed();
        await loadNotifications();

        setTimeout(() => {
            if (createModal) createModal.hidden = true;
            showStatus(createStatus, "");
        }, 900);
    } catch (error) {
        console.error("Publishing error:", error);
        showStatus(createStatus, error.message || "Couldn't publish your creation.", true);
    } finally {
        publishButton.disabled = false;
    }
}

function updateNotificationCount() {
    if (!notificationCount) return;

    const unreadCount = notificationItems.filter(item => !item.is_read).length;

    notificationCount.textContent = unreadCount > 99 ? "99+" : String(unreadCount);
    notificationCount.hidden = unreadCount === 0;
}

function updateMuteDisplay() {
    if (!muteNotificationsButton || !notificationMuteStatus) return;

    muteNotificationsButton.textContent = notificationsMuted
        ? "Unmute notifications"
        : "Mute notifications";

    notificationMuteStatus.textContent = notificationsMuted
        ? "New notifications are paused."
        : "You're receiving notifications.";
}

async function loadNotificationPreferences() {
    if (!currentUser) return;

    const { data, error } = await publicTable("notification_preferences")
        .select("is_muted")
        .eq("user_id", currentUser.id)
        .maybeSingle();

    if (error) {
        console.error("Notification preference loading error:", error);
        notificationsMuted = false;

        if (notificationMuteStatus) {
            notificationMuteStatus.textContent = "Notification settings are temporarily unavailable.";
        }

        updateMuteDisplay();
        return;
    }

    notificationsMuted = Boolean(data?.is_muted);
    updateMuteDisplay();
}

async function toggleNotificationMute() {
    if (!currentUser || !muteNotificationsButton) return;

    const nextMutedState = !notificationsMuted;
    muteNotificationsButton.disabled = true;

    const { error } = await publicTable("notification_preferences")
        .upsert({
            user_id: currentUser.id,
            is_muted: nextMutedState,
            updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });

    muteNotificationsButton.disabled = false;

    if (error) {
        console.error("Notification preference error:", error);

        if (notificationMuteStatus) {
            notificationMuteStatus.textContent = "Couldn't save this setting. The notification settings table is currently unavailable.";
        }

        return;
    }

    notificationsMuted = nextMutedState;
    updateMuteDisplay();
}

function notificationMessage(item) {
    const actor = item.actorName || "Someone";

    if (item.notification_type === "comment") {
        return `${actor} commented on your creation.`;
    }

    if (item.notification_type === "like") {
        return `${actor} liked your creation.`;
    }

    if (item.notification_type === "favorite_post") {
        return `${actor} posted something new.`;
    }

    return `${actor} interacted with your creations.`;
}

function notificationDate(value) {
    if (!value) return "";

    return new Date(value).toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
    });
}

async function loadNotifications() {
    if (!currentUser || !notificationList || loadingNotifications) return;

    loadingNotifications = true;

    const previouslyLoaded = notificationItems.length;

    if (!previouslyLoaded) {
        notificationList.innerHTML = "<p class='notification-empty'>Loading notifications...</p>";
    }

    try {
        const { data: notifications, error } = await publicTable("notifications")
            .select("id, user_id, notification_type, actor_id, content_id, is_read, created_at")
            .eq("user_id", currentUser.id)
            .order("created_at", { ascending: false })
            .limit(50);

        if (error) {
            console.error("Notifications loading error:", error);
            notificationList.innerHTML = `
                <p class="notification-empty">
                    Notifications couldn't load. Supabase is currently rejecting access to the notifications table.
                </p>
            `;
            updateNotificationCount();
            return;
        }

        const rows = notifications || [];
        const actorIds = [...new Set(rows.map(item => item.actor_id).filter(Boolean))];
        const contentIds = [...new Set(rows.map(item => item.content_id).filter(Boolean))];

        const profilesById = {};
        const contentById = {};

        const requests = [];

        if (actorIds.length) {
            requests.push(
                publicTable("profiles")
                    .select("id, username, display_name")
                    .in("id", actorIds)
                    .then(result => {
                        if (!result.error) {
                            (result.data || []).forEach(profile => {
                                profilesById[profile.id] = profile;
                            });
                        }
                    })
            );
        }

        if (contentIds.length) {
            requests.push(
                publicTable("content")
                    .select("id, body, content_type")
                    .in("id", contentIds)
                    .then(result => {
                        if (!result.error) {
                            (result.data || []).forEach(content => {
                                contentById[content.id] = content;
                            });
                        }
                    })
            );
        }

        await Promise.all(requests);

        notificationItems = rows.map(item => {
            const actorProfile = profilesById[item.actor_id];
            const content = contentById[item.content_id];

            return {
                ...item,
                actorName: getProfileName(actorProfile),
                contentSummary: content
                    ? content.body || `${content.content_type || "Creation"}`
                    : "",
                message: notificationMessage({
                    ...item,
                    actorName: getProfileName(actorProfile)
                })
            };
        });

        renderNotifications();
    } catch (error) {
        console.error("Unexpected notification error:", error);
        notificationList.innerHTML = "<p class='notification-empty'>Something went wrong while loading notifications.</p>";
    } finally {
        loadingNotifications = false;
    }
}

function renderNotifications() {
    if (!notificationList) return;

    notificationList.innerHTML = "";

    if (!notificationItems.length) {
        notificationList.innerHTML = "<p class='notification-empty'>You're all caught up.</p>";
        updateNotificationCount();
        return;
    }

    notificationItems.forEach(notification => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = `notification-item ${notification.is_read ? "read" : "unread"}`;

        const message = document.createElement("span");
        message.className = "notification-message";
        message.textContent = notification.message;

        item.appendChild(message);

        if (notification.contentSummary) {
            const summary = document.createElement("span");
            summary.className = "notification-detail";
            summary.textContent = notification.contentSummary;
            item.appendChild(summary);
        }

        const date = document.createElement("span");
        date.className = "notification-date";
        date.textContent = notificationDate(notification.created_at);
        item.appendChild(date);

        item.addEventListener("click", () => openNotification(notification));
        notificationList.appendChild(item);
    });

    updateNotificationCount();
}

async function markNotificationRead(notificationId) {
    const notification = notificationItems.find(item => item.id === notificationId);

    if (!notification || notification.is_read) return;

    const { error } = await publicTable("notifications")
        .update({ is_read: true })
        .eq("id", notificationId)
        .eq("user_id", currentUser.id);

    if (error) {
        console.error("Mark notification read error:", error);
        return;
    }

    notification.is_read = true;
    updateNotificationCount();
    renderNotifications();
}

async function openNotification(notification) {
    await markNotificationRead(notification.id);

    if (notificationsPanel) notificationsPanel.hidden = true;
    if (notificationsButton) notificationsButton.setAttribute("aria-expanded", "false");

    if (!notification.content_id || !feedContainer) return;

    let card = feedContainer.querySelector(`[data-content-id="${notification.content_id}"]`);

    if (!card) {
        currentFilter = "all";

        filterButtons.forEach(button => {
            button.classList.toggle("active", button.dataset.filter === "all");
        });

        await loadFeed();

        card = feedContainer.querySelector(`[data-content-id="${notification.content_id}"]`);
    }

    if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
    }
}

function toggleNotificationsPanel() {
    if (!notificationsPanel || !notificationsButton) return;

    const willOpen = notificationsPanel.hidden;

    notificationsPanel.hidden = !willOpen;
    notificationsButton.setAttribute("aria-expanded", String(willOpen));

    if (willOpen) {
        loadNotifications();
    }
}

async function loadHome() {
    if (!supabaseClient) {
        window.location.href = "../index.html";
        return;
    }

    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.href = "../index.html";
        return;
    }

    currentUser = sessionData.session.user;

    const { data: profile, error: profileError } = await publicTable("profiles")
        .select("username, display_name, ui_preferences")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (profileError) console.error("Profile loading error:", profileError);

    if (usernameDisplay) {
        usernameDisplay.textContent = profile?.display_name ||
            profile?.username ||
            currentUser.email ||
            "Creator";
    }

    if (welcomeMessage) {
        welcomeMessage.textContent = profile?.display_name
            ? `Good to have you here, ${profile.display_name}.`
            : "Good to have you here.";
    }

    applyUISettings(profile?.ui_preferences || {});

    await loadUserRelationships();
    await loadFeed();
    await loadNotificationPreferences();
    await loadNotifications();
}

filterButtons.forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter || "all";

        filterButtons.forEach(filterButton => {
            filterButton.classList.toggle("active", filterButton === button);
        });

        renderFeed();
    });
});

if (refreshButton) {
    refreshButton.addEventListener("click", async () => {
        refreshButton.disabled = true;
        await loadUserRelationships();
        await loadFeed();
        await loadNotifications();
        refreshButton.disabled = false;
    });
}

if (profileButton) {
    profileButton.addEventListener("click", () => {
        window.location.href = "../profile/profile.html";
    });
}

if (settingsButton) {
    settingsButton.addEventListener("click", () => {
        window.location.href = "../settings/settings.html";
    });
}

if (homeButton) {
    homeButton.addEventListener("click", () => {
        window.location.href = "home.html";
    });
}

if (favoritesButton) {
    favoritesButton.addEventListener("click", () => {
        if (!favoritesPanel) return;

        favoritesPanel.hidden = !favoritesPanel.hidden;

        if (!favoritesPanel.hidden) loadFavorites();
    });
}

if (closeFavoritesButton) {
    closeFavoritesButton.addEventListener("click", () => {
        if (favoritesPanel) favoritesPanel.hidden = true;
    });
}

if (createButton) {
    createButton.addEventListener("click", () => {
        if (!createModal) return;

        createModal.hidden = false;
        showStatus(createStatus, "");
    });
}

if (closeCreateButton) {
    closeCreateButton.addEventListener("click", () => {
        if (createModal) createModal.hidden = true;
    });
}

if (createType) createType.addEventListener("change", updateFileOptions);
if (createForm) createForm.addEventListener("submit", publishContent);

if (notificationsButton) {
    notificationsButton.addEventListener("click", toggleNotificationsPanel);
}

if (closeNotificationsButton) {
    closeNotificationsButton.addEventListener("click", () => {
        if (notificationsPanel) notificationsPanel.hidden = true;
        if (notificationsButton) notificationsButton.setAttribute("aria-expanded", "false");
    });
}

if (muteNotificationsButton) {
    muteNotificationsButton.addEventListener("click", toggleNotificationMute);
}

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;

    if (notificationsPanel && !notificationsPanel.hidden) {
        notificationsPanel.hidden = true;
        notificationsButton?.setAttribute("aria-expanded", "false");
    }

    if (createModal && !createModal.hidden) createModal.hidden = true;
    if (favoritesPanel && !favoritesPanel.hidden) favoritesPanel.hidden = true;
});

if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;
        await supabaseClient.auth.signOut();
        window.location.href = "../index.html";
    });
}

updateFileOptions();
loadHome();

window.setInterval(() => {
    if (currentUser) {
        loadNotifications();
    }
}, 45000);
