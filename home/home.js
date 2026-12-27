const supabaseClient = window.supabaseClient;

const $ = id => document.getElementById(id);

const feedContainer = $("feedContainer");
const usernameDisplay = $("username");
const welcomeMessage = $("welcomeMessage");
const refreshButton = $("refreshButton");
const logoutButton = $("logoutButton");
const profileButton = $("profileButton");
const settingsButton = $("settingsButton");
const favoritesButton = $("favoritesButton");
const favoritesPanel = $("favoritesPanel");
const favoritesList = $("favoritesList");
const closeFavoritesButton = $("closeFavoritesButton");
const filterButtons = document.querySelectorAll(".feed-filter");

const createButton = $("createButton");
const createModal = $("createModal");
const closeCreateButton = $("closeCreateButton");
const cancelCreateButton = $("cancelCreateButton");
const createForm = $("createForm");
const createType = $("createType");
const createBody = $("createBody");
const createFile = $("createFile");
const publishButton = $("publishButton");
const createStatus = $("createStatus");
const uploadNote = $("uploadNote");

let currentUser = null;
let allContent = [];
let currentFilter = "all";
let likedContent = new Set();
let favoriteCreators = new Set();
let commentCounts = new Map();

const themeColors = {
    dark: {
        page: "#101010",
        panel: "#181818",
        panelAlt: "#202020",
        text: "#f1f1f1",
        muted: "#999999",
        border: "#303030",
        button: "#eeeeee",
        buttonText: "#111111"
    },
    light: {
        page: "#eeeeee",
        panel: "#ffffff",
        panelAlt: "#e5e5e5",
        text: "#111111",
        muted: "#666666",
        border: "#cccccc",
        button: "#111111",
        buttonText: "#ffffff"
    },
    gray: {
        page: "#202020",
        panel: "#292929",
        panelAlt: "#353535",
        text: "#eeeeee",
        muted: "#aaaaaa",
        border: "#484848",
        button: "#eeeeee",
        buttonText: "#202020"
    }
};

function installAppearanceStyles() {
    if ($("jeefAppearanceStyles")) return;

    const style = document.createElement("style");
    style.id = "jeefAppearanceStyles";

    style.textContent = `
        body {
            background-color: var(--ui-page, #101010);
            background-image: var(--ui-page-image, none);
            background-size: cover;
            background-position: center;
            background-attachment: fixed;
            color: var(--ui-text, #f1f1f1);
        }

        .topbar {
            background-color: var(--ui-page, #101010);
            border-color: var(--ui-border, #303030);
            color: var(--ui-text, #f1f1f1);
        }

        .side-panel,
        .welcome-area,
        .feed-card,
        .feed-message,
        .favorites-panel {
            background-color: var(--ui-panel, #181818);
            background-image: var(--ui-main-image, none);
            background-size: cover;
            background-position: center;
            color: var(--ui-text, #f1f1f1);
            border-color: var(--ui-border, #303030);
        }

        .comments-section,
        .comment {
            background-color: var(--ui-panel-alt, #202020);
            color: var(--ui-text, #f1f1f1);
            border-color: var(--ui-border, #303030);
        }

        .logo,
        .side-intro h2,
        .feed-heading h2,
        .welcome-area h1,
        .creator-link,
        .comment-author,
        .favorite-person,
        .account-section p {
            color: var(--ui-text, #f1f1f1);
        }

        .eyebrow,
        .side-intro p,
        .welcome-area p,
        .feed-date,
        .creator-username,
        .content-type,
        .small-message,
        .feed-message,
        .comment-date {
            color: var(--ui-muted, #999999);
        }

        .top-actions button,
        .side-link,
        .refresh-button,
        .feed-filter,
        .action-button,
        .icon-button {
            border-color: var(--ui-border, #303030);
        }

        .feed-filter.active,
        .side-link.active,
        .action-button.selected {
            background-color: var(--ui-button, #eeeeee);
            color: var(--ui-button-text, #111111);
            border-color: var(--ui-button, #eeeeee);
        }

        .side-divider {
            background-color: var(--ui-border, #303030);
        }
    `;

    document.head.appendChild(style);
}

function applyUISettings(preferences = {}) {
    installAppearanceStyles();

    const theme = themeColors[preferences.theme] || themeColors.dark;
    const root = document.documentElement;

    root.style.colorScheme =
        preferences.theme === "light" ? "light" : "dark";

    const imageValue = url => {
        if (!url) return "none";
        return `url(${JSON.stringify(url)})`;
    };

    const variables = {
        "--ui-page": theme.page,
        "--ui-panel": theme.panel,
        "--ui-panel-alt": theme.panelAlt,
        "--ui-text": theme.text,
        "--ui-muted": theme.muted,
        "--ui-border": theme.border,
        "--ui-button": theme.button,
        "--ui-button-text": theme.buttonText,
        "--ui-page-image": imageValue(preferences.backgroundImage),
        "--ui-main-image": imageValue(preferences.mainImage),
        "--ui-side-image": imageValue(preferences.sideImage),
        "--ui-buttons-image": imageValue(preferences.buttonsImage)
    };

    Object.entries(variables).forEach(([key, value]) => {
        root.style.setProperty(key, value);
    });
}

function showMessage(container, message, className = "feed-message") {
    container.replaceChildren();

    const element = document.createElement("div");
    element.className = className;
    element.textContent = message;

    container.appendChild(element);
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

function makeProfileLink(userId, text, className) {
    const link = document.createElement("a");
    link.href = `../profile/profile.html?user=${encodeURIComponent(userId)}`;
    link.textContent = text;
    link.className = className;

    return link;
}

function shuffleItems(items) {
    const shuffled = [...items];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
}

async function loadUserRelationships() {
    const { data: likes, error: likesError } = await supabaseClient
        .from("content_likes")
        .select("content_id")
        .eq("user_id", currentUser.id);

    if (likesError) {
        console.error("Could not load your likes:", likesError);
    } else {
        likedContent = new Set((likes || []).map(item => item.content_id));
    }

    const { data: follows, error: followsError } = await supabaseClient
        .from("follows")
        .select("following_id")
        .eq("follower_id", currentUser.id);

    if (followsError) {
        console.error("Could not load your favorites:", followsError);
    } else {
        favoriteCreators = new Set(
            (follows || []).map(item => item.following_id)
        );
    }
}

async function loadFeed() {
    showMessage(feedContainer, "Finding some creations...");

    const { data, error } = await supabaseClient
        .from("content")
        .select("id, user_id, content_type, body, media_url, is_published, created_at")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        console.error("Feed loading error:", error);
        showMessage(feedContainer, "Couldn't load the feed. Please try again.");
        return;
    }

    const content = data || [];
    const userIds = [...new Set(content.map(item => item.user_id).filter(Boolean))];
    const contentIds = content.map(item => item.id);

    let profilesById = {};

    if (userIds.length > 0) {
        const { data: profiles, error: profileError } = await supabaseClient
            .from("profiles")
            .select("id, username, display_name")
            .in("id", userIds);

        if (!profileError && profiles) {
            profiles.forEach(profile => {
                profilesById[profile.id] = profile;
            });
        } else if (profileError) {
            console.error("Could not load creator profiles:", profileError);
        }
    }

    const { data: likes, error: likesError } = contentIds.length
        ? await supabaseClient
            .from("content_likes")
            .select("content_id, user_id")
            .in("content_id", contentIds)
        : { data: [], error: null };

    if (likesError) {
        console.error("Could not load like counts:", likesError);
    }

    const { data: comments, error: commentsError } = contentIds.length
        ? await supabaseClient
            .from("content_comments")
            .select("content_id")
            .in("content_id", contentIds)
        : { data: [], error: null };

    if (commentsError) {
        console.error("Could not load comment counts:", commentsError);
    }

    const likeCounts = new Map();

    (likes || []).forEach(like => {
        likeCounts.set(
            like.content_id,
            (likeCounts.get(like.content_id) || 0) + 1
        );
    });

    commentCounts = new Map();

    (comments || []).forEach(comment => {
        commentCounts.set(
            comment.content_id,
            (commentCounts.get(comment.content_id) || 0) + 1
        );
    });

    allContent = shuffleItems(
        content.map(item => ({
            ...item,
            creator: profilesById[item.user_id] || null,
            likeCount: likeCounts.get(item.id) || 0
        }))
    );

    renderFeed();
}

function createFeedCard(item) {
    const card = document.createElement("article");
    card.className = "feed-card";

    const header = document.createElement("div");
    header.className = "feed-card-header";

    const creatorInfo = document.createElement("div");
    creatorInfo.className = "creator-info";

    const creatorName =
        item.creator?.display_name ||
        item.creator?.username ||
        "JEEF Creator";

    if (item.user_id) {
        creatorInfo.appendChild(
            makeProfileLink(item.user_id, creatorName, "creator-link")
        );

        if (item.creator?.username && item.creator.display_name) {
            const username = document.createElement("span");
            username.className = "creator-username";
            username.textContent = `@${item.creator.username}`;
            creatorInfo.appendChild(username);
        }
    } else {
        const name = document.createElement("span");
        name.className = "creator-link";
        name.textContent = creatorName;
        creatorInfo.appendChild(name);
    }

    const date = document.createElement("span");
    date.className = "feed-date";
    date.textContent = formatDate(item.created_at);

    header.append(creatorInfo, date);
    card.appendChild(header);

    if (item.body) {
        const body = document.createElement("div");
        body.className = "feed-body";
        body.textContent = item.body;
        card.appendChild(body);
    }

    if (item.media_url) {
        if (item.content_type === "video") {
            const video = document.createElement("video");
            video.className = "feed-media";
            video.src = item.media_url;
            video.controls = true;
            video.playsInline = true;
            video.preload = "metadata";
            card.appendChild(video);
        } else {
            const image = document.createElement("img");
            image.className = "feed-media";
            image.src = item.media_url;
            image.alt = "Artwork shared on JEEF";
            image.loading = "lazy";
            card.appendChild(image);
        }
    }

    const footer = document.createElement("div");
    footer.className = "feed-card-footer";

    const type = document.createElement("span");
    type.className = "content-type";
    type.textContent = item.content_type === "video" ? "Video" : "Post";

    const likeButton = document.createElement("button");
    likeButton.className = "action-button";
    likeButton.classList.toggle("selected", likedContent.has(item.id));
    likeButton.textContent =
        `${likedContent.has(item.id) ? "Liked" : "Like"} · ${item.likeCount}`;

    likeButton.addEventListener("click", () => toggleLike(item, likeButton));

    const commentButton = document.createElement("button");
    commentButton.className = "action-button";
    commentButton.textContent =
        `Comments · ${commentCounts.get(item.id) || 0}`;

    const commentsSection = document.createElement("section");
    commentsSection.className = "comments-section";
    commentsSection.hidden = true;

    let commentsLoaded = false;

    commentButton.addEventListener("click", async () => {
        commentsSection.hidden = !commentsSection.hidden;

        if (!commentsSection.hidden && !commentsLoaded) {
            commentsLoaded = true;
            await loadComments(item, commentsSection, commentButton);
        }
    });

    footer.append(type, likeButton, commentButton);

    if (item.user_id && item.user_id !== currentUser.id) {
        const favoriteButton = document.createElement("button");
        favoriteButton.className = "action-button favorite-button";
        favoriteButton.classList.toggle(
            "selected",
            favoriteCreators.has(item.user_id)
        );

        favoriteButton.textContent = favoriteCreators.has(item.user_id)
            ? "Favorited"
            : "Favorite";

        favoriteButton.addEventListener("click", () =>
            toggleFavorite(item.user_id, favoriteButton)
        );

        footer.appendChild(favoriteButton);
    }

    card.append(footer, commentsSection);

    return card;
}

function renderFeed() {
    feedContainer.replaceChildren();

    let filtered = allContent;

    if (currentFilter !== "all") {
        filtered = allContent.filter(
            item => item.content_type === currentFilter
        );
    }

    if (filtered.length === 0) {
        showMessage(
            feedContainer,
            currentFilter === "all"
                ? "Nothing has been shared yet. You could be the first to post something."
                : "Nothing in this section yet. Check back later."
        );
        return;
    }

    filtered.forEach(item => {
        feedContainer.appendChild(createFeedCard(item));
    });
}

async function toggleLike(item, button) {
    button.disabled = true;

    if (likedContent.has(item.id)) {
        const { error } = await supabaseClient
            .from("content_likes")
            .delete()
            .eq("content_id", item.id)
            .eq("user_id", currentUser.id);

        if (error) {
            console.error("Unlike failed:", error);
            window.alert("Couldn't remove your like. Please try again.");
            button.disabled = false;
            return;
        }

        likedContent.delete(item.id);
        item.likeCount = Math.max(0, item.likeCount - 1);
    } else {
        const { error } = await supabaseClient
            .from("content_likes")
            .insert({
                content_id: item.id,
                user_id: currentUser.id
            });

        if (error) {
            console.error("Like failed:", error);
            window.alert("Couldn't add your like. Please try again.");
            button.disabled = false;
            return;
        }

        likedContent.add(item.id);
        item.likeCount += 1;
    }

    button.classList.toggle("selected", likedContent.has(item.id));
    button.textContent =
        `${likedContent.has(item.id) ? "Liked" : "Like"} · ${item.likeCount}`;

    button.disabled = false;
}

async function toggleFavorite(creatorId, button) {
    if (creatorId === currentUser.id) return;

    button.disabled = true;

    if (favoriteCreators.has(creatorId)) {
        const { error } = await supabaseClient
            .from("follows")
            .delete()
            .eq("follower_id", currentUser.id)
            .eq("following_id", creatorId);

        if (error) {
            console.error("Unfavorite failed:", error);
            window.alert("Couldn't remove this creator from your favorites.");
            button.disabled = false;
            return;
        }

        favoriteCreators.delete(creatorId);
    } else {
        const { error } = await supabaseClient
            .from("follows")
            .insert({
                follower_id: currentUser.id,
                following_id: creatorId
            });

        if (error) {
            console.error("Favorite failed:", error);
            window.alert("Couldn't favorite this creator. Please try again.");
            button.disabled = false;
            return;
        }

        favoriteCreators.add(creatorId);
    }

    button.classList.toggle("selected", favoriteCreators.has(creatorId));
    button.textContent = favoriteCreators.has(creatorId)
        ? "Favorited"
        : "Favorite";

    button.disabled = false;

    if (!favoritesPanel.hidden) {
        await loadFavorites();
    }
}

async function loadComments(item, section, commentButton) {
    showMessage(section, "Loading comments...", "small-message");

    const { data: comments, error } = await supabaseClient
        .from("content_comments")
        .select("id, content_id, user_id, body, created_at")
        .eq("content_id", item.id)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Comments loading error:", error);
        showMessage(section, "Couldn't load comments.", "small-message");
        return;
    }

    const userIds = [...new Set(
        (comments || []).map(comment => comment.user_id).filter(Boolean)
    )];

    let profilesById = {};

    if (userIds.length > 0) {
        const { data: profiles, error: profileError } = await supabaseClient
            .from("profiles")
            .select("id, username, display_name")
            .in("id", userIds);

        if (!profileError && profiles) {
            profiles.forEach(profile => {
                profilesById[profile.id] = profile;
            });
        }
    }

    section.replaceChildren();

    const heading = document.createElement("h3");
    heading.textContent = "Comments";

    const list = document.createElement("div");
    list.className = "comment-list";

    if (!comments || comments.length === 0) {
        const empty = document.createElement("p");
        empty.className = "small-message";
        empty.textContent = "No comments yet. Start the conversation!";
        list.appendChild(empty);
    } else {
        comments.forEach(comment => {
            const commentElement = document.createElement("div");
            commentElement.className = "comment";

            const top = document.createElement("div");
            top.className = "comment-top";

            const author = profilesById[comment.user_id];
            const authorName =
                author?.display_name ||
                author?.username ||
                "JEEF Creator";

            if (comment.user_id) {
                top.appendChild(
                    makeProfileLink(
                        comment.user_id,
                        authorName,
                        "comment-author"
                    )
                );
            }

            const date = document.createElement("span");
            date.className = "comment-date";
            date.textContent = formatDate(comment.created_at);
            top.appendChild(date);

            const body = document.createElement("div");
            body.className = "comment-body";
            body.textContent = comment.body;

            commentElement.append(top, body);

            if (comment.user_id === currentUser.id) {
                const deleteButton = document.createElement("button");
                deleteButton.className = "delete-comment-button";
                deleteButton.textContent = "Delete";

                deleteButton.addEventListener("click", async () => {
                    await deleteComment(
                        comment,
                        item,
                        section,
                        commentButton
                    );
                });

                commentElement.appendChild(deleteButton);
            }

            list.appendChild(commentElement);
        });
    }

    const form = document.createElement("form");
    form.className = "comment-form";

    const input = document.createElement("textarea");
    input.className = "comment-input";
    input.placeholder = "Write a comment...";
    input.maxLength = 2000;
    input.rows = 2;
    input.required = true;

    const submit = document.createElement("button");
    submit.className = "comment-submit";
    submit.type = "submit";
    submit.textContent = "Comment";

    const status = document.createElement("div");
    status.className = "comment-status";

    form.append(input, submit);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const body = input.value.trim();

        if (!body) return;

        submit.disabled = true;
        status.textContent = "Posting...";

        const { error: insertError } = await supabaseClient
            .from("content_comments")
            .insert({
                content_id: item.id,
                user_id: currentUser.id,
                body
            });

        if (insertError) {
            console.error("Comment insert error:", insertError);
            status.textContent = "Couldn't post your comment.";
            submit.disabled = false;
            return;
        }

        const updatedCount = (commentCounts.get(item.id) || 0) + 1;
        commentCounts.set(item.id, updatedCount);
        commentButton.textContent = `Comments · ${updatedCount}`;

        await loadComments(item, section, commentButton);
    });

    section.append(heading, list, form, status);
}

async function deleteComment(comment, item, section, commentButton) {
    const confirmed = window.confirm("Delete this comment?");

    if (!confirmed) return;

    const { error } = await supabaseClient
        .from("content_comments")
        .delete()
        .eq("id", comment.id)
        .eq("user_id", currentUser.id);

    if (error) {
        console.error("Comment deletion error:", error);
        window.alert("Couldn't delete this comment.");
        return;
    }

    const updatedCount = Math.max(
        0,
        (commentCounts.get(item.id) || 0) - 1
    );

    commentCounts.set(item.id, updatedCount);
    commentButton.textContent = `Comments · ${updatedCount}`;

    await loadComments(item, section, commentButton);
}

async function loadFavorites() {
    showMessage(favoritesList, "Loading favorites...", "small-message");

    const { data: follows, error } = await supabaseClient
        .from("follows")
        .select("following_id")
        .eq("follower_id", currentUser.id);

    if (error) {
        console.error("Favorites loading error:", error);
        showMessage(favoritesList, "Couldn't load your favorites.", "small-message");
        return;
    }

    const creatorIds = [...new Set(
        (follows || []).map(item => item.following_id)
    )];

    if (creatorIds.length === 0) {
        showMessage(
            favoritesList,
            "You haven't favorited anyone yet.",
            "small-message"
        );
        return;
    }

    const { data: profiles, error: profileError } = await supabaseClient
        .from("profiles")
        .select("id, username, display_name")
        .in("id", creatorIds);

    if (profileError) {
        console.error("Favorite profiles error:", profileError);
        showMessage(favoritesList, "Couldn't load creator profiles.", "small-message");
        return;
    }

    favoritesList.replaceChildren();

    (profiles || []).forEach(profile => {
        const name =
            profile.display_name ||
            profile.username ||
            "JEEF Creator";

        const link = makeProfileLink(
            profile.id,
            name,
            "favorite-person"
        );

        if (profile.username && profile.display_name) {
            link.textContent = `${name} · @${profile.username}`;
        }

        favoritesList.appendChild(link);
    });
}

function openCreateModal() {
    createModal.hidden = false;
    createStatus.textContent = "";
    createBody.focus();
}

function closeCreateModal() {
    createModal.hidden = true;
}

function updateUploadOptions() {
    if (createType.value === "video") {
        createFile.accept = "video/*";
        uploadNote.textContent = "Videos: 50 MB maximum. You can also share a text-only post.";
    } else {
        createFile.accept = "image/*";
        uploadNote.textContent = "Images: 10 MB maximum. You can also share a text-only post.";
    }

    createFile.value = "";
}

async function publishCreation(event) {
    event.preventDefault();

    const type = createType.value;
    const body = createBody.value.trim();
    const file = createFile.files[0];

    if (!body && !file) {
        createStatus.textContent = "Write something or add a file before sharing.";
        return;
    }

    if (type === "video" && file && !file.type.startsWith("video/")) {
        createStatus.textContent = "Please choose a video file.";
        return;
    }

    if (type === "post" && file && !file.type.startsWith("image/")) {
        createStatus.textContent = "Please choose an image file.";
        return;
    }

    if (type === "video" && file && file.size > 50 * 1024 * 1024) {
        createStatus.textContent = "Videos must be 50 MB or smaller.";
        return;
    }

    if (type === "post" && file && file.size > 10 * 1024 * 1024) {
        createStatus.textContent = "Images must be 10 MB or smaller.";
        return;
    }

    publishButton.disabled = true;
    publishButton.textContent = "Sharing...";
    createStatus.textContent = "Getting your creation ready...";

    let mediaUrl = null;

    if (file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const folder = type === "video" ? "videos" : "images";
        const filePath = `${folder}/${currentUser.id}/${Date.now()}_${safeName}`;

        const { error: uploadError } = await supabaseClient.storage
            .from("content-media")
            .upload(filePath, file, {
                cacheControl: "3600",
                upsert: false
            });

        if (uploadError) {
            console.error("Media upload error:", uploadError);
            createStatus.textContent = "Couldn't upload that file. Please try again.";
            publishButton.disabled = false;
            publishButton.textContent = "Share creation";
            return;
        }

        const { data: publicData } = supabaseClient.storage
            .from("content-media")
            .getPublicUrl(filePath);

        mediaUrl = publicData?.publicUrl || null;

        if (!mediaUrl) {
            createStatus.textContent = "The file uploaded, but its public link couldn't be created.";
            publishButton.disabled = false;
            publishButton.textContent = "Share creation";
            return;
        }
    }

    const { error: insertError } = await supabaseClient
        .from("content")
        .insert({
            user_id: currentUser.id,
            content_type: type,
            body: body || null,
            media_url: mediaUrl,
            is_published: true
        });

    if (insertError) {
        console.error("Content publishing error:", insertError);
        createStatus.textContent = "Couldn't publish your creation. Please try again.";
        publishButton.disabled = false;
        publishButton.textContent = "Share creation";
        return;
    }

    createForm.reset();
    updateUploadOptions();
    closeCreateModal();

    publishButton.disabled = false;
    publishButton.textContent = "Share creation";

    await loadFeed();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

async function loadHome() {
    if (!supabaseClient) {
        showMessage(feedContainer, "JEEF couldn't connect to Supabase.");
        return;
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (error || !data.session) {
        window.location.replace("../index.html");
        return;
    }

    currentUser = data.session.user;

    const { data: profile, error: profileError } = await supabaseClient
        .from("profiles")
        .select("username, ui_preferences")
        .eq("id", currentUser.id)
        .maybeSingle();

    if (profileError) {
        console.error("Could not load your profile settings:", profileError);
    }

    const username =
        profile?.username ||
        currentUser.user_metadata?.username ||
        "there";

    usernameDisplay.textContent = username;
    welcomeMessage.textContent = `Welcome back, ${username}.`;

    const preferences = profile?.ui_preferences || {};

    window.jeefUIPreferences = preferences;
    applyUISettings(preferences);

    await loadUserRelationships();
    await loadFeed();
}

filterButtons.forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        filterButtons.forEach(item => {
            item.classList.toggle("active", item === button);
        });

        renderFeed();
    });
});

refreshButton.addEventListener("click", async () => {
    refreshButton.disabled = true;
    refreshButton.textContent = "Refreshing...";

    await loadUserRelationships();
    await loadFeed();

    refreshButton.disabled = false;
    refreshButton.textContent = "Refresh";
});

$("homeFeedButton").addEventListener("click", () => {
    favoritesPanel.hidden = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
});

profileButton.addEventListener("click", () => {
    window.location.href = "../profile/profile.html";
});

settingsButton.addEventListener("click", () => {
    window.location.href = "../settings/settings.html";
});

favoritesButton.addEventListener("click", async () => {
    favoritesPanel.hidden = !favoritesPanel.hidden;

    if (!favoritesPanel.hidden) {
        await loadFavorites();
    }
});

closeFavoritesButton.addEventListener("click", () => {
    favoritesPanel.hidden = true;
});

createButton.addEventListener("click", openCreateModal);
closeCreateButton.addEventListener("click", closeCreateModal);
cancelCreateButton.addEventListener("click", closeCreateModal);
createType.addEventListener("change", updateUploadOptions);
createForm.addEventListener("submit", publishCreation);

createModal.addEventListener("click", event => {
    if (event.target === createModal) {
        closeCreateModal();
    }
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !createModal.hidden) {
        closeCreateModal();
    }
});

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        logoutButton.disabled = false;
        logoutButton.textContent = "Log out";
        window.alert(error.message);
        return;
    }

    window.location.replace("../index.html");
});

updateUploadOptions();
loadHome();
