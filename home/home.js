const supabaseClient = window.supabaseClient;

const feedContainer = document.getElementById("feedContainer");
const usernameDisplay = document.getElementById("username");
const welcomeMessage = document.getElementById("welcomeMessage");
const refreshButton = document.getElementById("refreshButton");
const logoutButton = document.getElementById("logoutButton");
const profileButton = document.getElementById("profileButton");
const settingsButton = document.getElementById("settingsButton");
const homeButton = document.getElementById("homeButton");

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

const filterButtons = document.querySelectorAll(".feed-filter");

let currentUser = null;
let allContent = [];
let currentFilter = "all";
let likedContent = new Set();
let favoriteCreators = new Set();
let commentCounts = new Map();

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
        panelAlt: "#f5f5f5",
        text: "#171717",
        muted: "#707070",
        border: "#d5d5d5",
        button: "#171717",
        buttonText: "#ffffff"
    },
    gray: {
        page: "#252525",
        panel: "#303030",
        panelAlt: "#393939",
        text: "#eeeeee",
        muted: "#b0b0b0",
        border: "#505050",
        button: "#eeeeee",
        buttonText: "#202020"
    }
};

function installAppearanceStyles() {
    if (document.getElementById("jeefAppearanceStyles")) return;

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
            border-color: var(--ui-border, #353535);
            color: var(--ui-text, #f1f1f1);
        }

        .feed-display {
            background-color: var(--ui-panel, #191919);
            background-image: var(--ui-main-image, none);
            background-size: cover;
            background-position: center;
            color: var(--ui-text, #f1f1f1);
            border-color: var(--ui-border, #353535);
        }

        .side-panel {
            background-color: var(--ui-panel, #191919);
            background-image: var(--ui-side-image, none);
            background-size: cover;
            background-position: center;
            color: var(--ui-text, #f1f1f1);
            border-color: var(--ui-border, #353535);
        }

        .feed-card,
        .favorites-panel {
            background-color: var(--ui-panel, #191919);
            color: var(--ui-text, #f1f1f1);
            border-color: var(--ui-border, #353535);
        }

        .comments-section,
        .comment {
            background-color: var(--ui-panel-alt, #222222);
            color: var(--ui-text, #f1f1f1);
            border-color: var(--ui-border, #353535);
        }

        .top-actions button,
        .feed-options button,
        .side-links button,
        .action-button,
        .refresh-button,
        .close-button,
        .comment-submit,
        .delete-comment-button {
            background-image: var(--ui-buttons-image, none);
            background-size: cover;
            background-position: center;
            border-color: var(--ui-border, #353535);
        }

        .feed-options button.active,
        .action-button.selected,
        .top-actions button:hover,
        .feed-options button:hover,
        .side-links button:hover,
        .action-button:hover,
        .refresh-button:hover,
        .comment-submit:hover {
            background-color: var(--ui-button, #eeeeee);
            background-image: none;
            color: var(--ui-button-text, #111111);
        }

        .logo,
        .feed-heading h1,
        .side-heading h2,
        .favorites-heading h3,
        .creator-link,
        .comment-author,
        .favorite-person,
        .comment-body,
        #username {
            color: var(--ui-text, #f1f1f1);
        }

        .eyebrow,
        .option-label,
        .feed-date,
        .creator-username,
        .small-message,
        .feed-message,
        .content-type,
        .comment-date,
        .comment-status {
            color: var(--ui-muted, #a0a0a0);
        }

        .side-divider {
            background-color: var(--ui-border, #353535);
        }

        * {
            border-radius: 0 !important;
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

function shuffleItems(items) {
    const shuffled = [...items];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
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

function showMessage(container, message, className = "feed-message") {
    container.replaceChildren();

    const element = document.createElement("div");
    element.className = className;
    element.textContent = message;

    container.appendChild(element);
}

function makeProfileLink(userId, text, className) {
    const link = document.createElement("a");
    link.href = `../profile/profile.html?user=${encodeURIComponent(userId)}`;
    link.textContent = text;
    link.className = className;

    return link;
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
    showMessage(feedContainer, "Finding recent posts...");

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

    const userIds = [...new Set(
        content.map(item => item.user_id).filter(Boolean)
    )];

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
            image.alt = "Post image";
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

    likeButton.addEventListener("click", () => {
        toggleLike(item, likeButton);
    });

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

        favoriteButton.addEventListener("click", () => {
            toggleFavorite(item.user_id, favoriteButton);
        });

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
            "Nothing here yet. Why not share something?"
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
        empty.textContent = "No comments yet. Be the first to say something.";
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

            commentElement.appendChild(top);

            const body = document.createElement("div");
            body.className = "comment-body";
            body.textContent = comment.body;
            commentElement.appendChild(body);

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
        status.textContent = "Posting your comment...";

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
    showMessage(favoritesList, "Loading your favorites...", "small-message");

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

function updateFileOptions() {
    if (createType.value === "video") {
        createFile.accept = "video/*";
        createFileNote.textContent = "Videos can be up to 50 MB.";
        publishButton.textContent = "Publish video";
    } else {
        createFile.accept = "image/*";
        createFileNote.textContent = "Images can be up to 10 MB.";
        publishButton.textContent = "Publish post";
    }

    createFile.value = "";
}

async function uploadContentFile(file, type) {
    const maxSize = type === "video"
        ? 50 * 1024 * 1024
        : 10 * 1024 * 1024;

    if (file.size > maxSize) {
        throw new Error(
            type === "video"
                ? "Videos must be 50 MB or smaller."
                : "Images must be 10 MB or smaller."
        );
    }

    const validType = type === "video"
        ? file.type.startsWith("video/")
        : file.type.startsWith("image/");

    if (!validType) {
        throw new Error(
            type === "video"
                ? "Please choose a video file."
                : "Please choose an image file."
        );
    }

    const extension = file.name.includes(".")
        ? file.name.split(".").pop().toLowerCase()
        : "file";

    const folder = type === "video" ? "videos" : "images";
    const fileName = `${currentUser.id}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
    const filePath = `${folder}/${fileName}`;

    const { error: uploadError } = await supabaseClient
        .storage
        .from("content-media")
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false,
            contentType: file.type
        });

    if (uploadError) {
        throw uploadError;
    }

    const { data } = supabaseClient
        .storage
        .from("content-media")
        .getPublicUrl(filePath);

    return data.publicUrl;
}

async function publishContent(event) {
    event.preventDefault();

    const type = createType.value;
    const body = createBody.value.trim();
    const file = createFile.files[0];

    if (!body && !file) {
        createStatus.textContent = "Write a caption or choose a file first.";
        return;
    }

    if (file) {
        const validType = type === "video"
            ? file.type.startsWith("video/")
            : file.type.startsWith("image/");

        if (!validType) {
            createStatus.textContent = type === "video"
                ? "Please choose a video file."
                : "Please choose an image file.";
            return;
        }
    }

    publishButton.disabled = true;
    createStatus.textContent = "Getting your post ready...";

    try {
        let mediaUrl = null;

        if (file) {
            mediaUrl = await uploadContentFile(file, type);
        }

        const { error } = await supabaseClient
            .from("content")
            .insert({
                user_id: currentUser.id,
                content_type: type,
                body,
                media_url: mediaUrl,
                is_published: true
            });

        if (error) throw error;

        createForm.reset();
        updateFileOptions();
        createStatus.textContent = "Your post is live.";

        await loadFeed();

        setTimeout(() => {
            closeCreateModal();
            createStatus.textContent = "";
        }, 900);
    } catch (error) {
        console.error("Publishing error:", error);
        createStatus.textContent =
            error.message || "Couldn't publish your post. Please try again.";
    }

    publishButton.disabled = false;
}

async function loadHome() {
    if (!supabaseClient) {
        showMessage(feedContainer, "JEEF couldn't connect. Please try again.");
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
    welcomeMessage.textContent = `Good to see you, ${username}.`;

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

profileButton.addEventListener("click", () => {
    window.location.href = "../profile/profile.html";
});

settingsButton.addEventListener("click", () => {
    window.location.href = "../settings/settings.html";
});

homeButton.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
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
createType.addEventListener("change", updateFileOptions);
createForm.addEventListener("submit", publishContent);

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

updateFileOptions();
loadHome();
