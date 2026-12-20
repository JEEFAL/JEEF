
const supabaseClient = window.supabaseClient;

const feedContainer = document.getElementById("feedContainer");
const usernameDisplay = document.getElementById("username");
const welcomeMessage = document.getElementById("welcomeMessage");
const refreshButton = document.getElementById("refreshButton");
const logoutButton = document.getElementById("logoutButton");

const profileButton = document.getElementById("profileButton");
const settingsButton = document.getElementById("settingsButton");
const shopButton = document.getElementById("shopButton");
const favoritesButton = document.getElementById("favoritesButton");
const favoritesPanel = document.getElementById("favoritesPanel");
const favoritesList = document.getElementById("favoritesList");
const closeFavoritesButton = document.getElementById("closeFavoritesButton");

const filterButtons = document.querySelectorAll(".feed-filter");

let currentUser = null;
let allContent = [];
let currentFilter = "all";
let likedContent = new Set();
let favoriteCreators = new Set();
let commentCounts = new Map();

const themeColors = {
    dark: {
        page: "#080808",
        panel: "#111111",
        panelAlt: "#181818",
        text: "#f4f4f4",
        muted: "#999999",
        border: "#303030",
        button: "#f4f4f4",
        buttonText: "#080808"
    },
    light: {
        page: "#eeeeee",
        panel: "#ffffff",
        panelAlt: "#e2e2e2",
        text: "#111111",
        muted: "#666666",
        border: "#c8c8c8",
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

function applyUISettings(preferences = {}) {
    const theme = themeColors[preferences.theme] || themeColors.dark;
    const root = document.documentElement;

    root.style.colorScheme = preferences.theme === "light" ? "light" : "dark";

    Object.entries(theme).forEach(([key, value]) => {
        root.style.setProperty(`--ui-${key}`, value);
    });

    const body = document.body;
    const topbar = document.querySelector(".topbar");
    const feedDisplay = document.querySelector(".feed-display");
    const sidePanel = document.querySelector(".side-panel");

    body.style.setProperty("background-color", theme.page, "important");
    body.style.setProperty("color", theme.text, "important");

    if (preferences.backgroundImage) {
        body.style.setProperty(
            "background-image",
            `linear-gradient(rgba(0,0,0,0.35), rgba(0,0,0,0.35)), url("${preferences.backgroundImage}")`,
            "important"
        );
        body.style.setProperty("background-size", "cover", "important");
        body.style.setProperty("background-position", "center", "important");
        body.style.setProperty("background-attachment", "fixed", "important");
    } else {
        body.style.removeProperty("background-image");
        body.style.removeProperty("background-size");
        body.style.removeProperty("background-position");
        body.style.removeProperty("background-attachment");
    }

    [topbar, feedDisplay, sidePanel].forEach(element => {
        if (!element) return;
        element.style.setProperty("color", theme.text, "important");
        element.style.setProperty("border-color", theme.border, "important");
    });

    if (topbar) {
        topbar.style.setProperty("background-color", theme.page, "important");
    }

    if (feedDisplay) {
        feedDisplay.style.setProperty("background-color", theme.panel, "important");

        if (preferences.mainImage) {
            feedDisplay.style.setProperty(
                "background-image",
                `linear-gradient(rgba(0,0,0,0.2), rgba(0,0,0,0.2)), url("${preferences.mainImage}")`,
                "important"
            );
            feedDisplay.style.setProperty("background-size", "cover", "important");
            feedDisplay.style.setProperty("background-position", "center", "important");
        } else {
            feedDisplay.style.removeProperty("background-image");
        }
    }

    if (sidePanel) {
        sidePanel.style.setProperty("background-color", theme.panel, "important");

        if (preferences.sideImage) {
            sidePanel.style.setProperty(
                "background-image",
                `linear-gradient(rgba(0,0,0,0.3), rgba(0,0,0,0.3)), url("${preferences.sideImage}")`,
                "important"
            );
            sidePanel.style.setProperty("background-size", "cover", "important");
            sidePanel.style.setProperty("background-position", "center", "important");
        } else {
            sidePanel.style.removeProperty("background-image");
        }
    }

    document.querySelectorAll(".feed-card, .favorites-panel").forEach(element => {
        element.style.setProperty("background-color", theme.panel, "important");
        element.style.setProperty("color", theme.text, "important");
        element.style.setProperty("border-color", theme.border, "important");
    });

    document.querySelectorAll(
        ".top-actions button, .feed-options button, .side-links button, .action-button, .refresh-button, .close-button"
    ).forEach(button => {
        button.style.setProperty("color", theme.text, "important");
        button.style.setProperty("border-color", theme.border, "important");

        if (preferences.buttonsImage) {
            button.style.setProperty(
                "background-image",
                `linear-gradient(rgba(0,0,0,0.25), rgba(0,0,0,0.25)), url("${preferences.buttonsImage}")`,
                "important"
            );
            button.style.setProperty("background-size", "cover", "important");
            button.style.setProperty("background-position", "center", "important");
        } else {
            button.style.removeProperty("background-image");
            button.style.setProperty("background-color", theme.panelAlt, "important");
        }
    });

    document.querySelectorAll("a, h1, h2, h3, p, span").forEach(element => {
        if (element.closest(".feed-card, .favorites-panel, .side-panel, .topbar")) {
            element.style.setProperty("color", "inherit", "important");
        }
    });

    filterButtons.forEach(button => {
        if (button.classList.contains("active")) {
            button.style.setProperty("background-color", theme.button, "important");
            button.style.setProperty("color", theme.buttonText, "important");
        }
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
    showMessage(feedContainer, "Loading the feed...");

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
    likeButton.textContent = `${likedContent.has(item.id) ? "Liked" : "Like"} · ${item.likeCount}`;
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
        showMessage(feedContainer, "Nothing here yet. Check back later!");
        return;
    }

    filtered.forEach(item => {
        feedContainer.appendChild(createFeedCard(item));
    });

    const preferences = window.jeefUIPreferences || {};
    applyUISettings(preferences);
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
        const name = profile.display_name || profile.username || "JEEF Creator";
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
        applyUISettings(window.jeefUIPreferences || {});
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

shopButton.addEventListener("click", () => {
    window.alert("The Cosmetics Shop is still being built!");
});

favoritesButton.addEventListener("click", async () => {
    favoritesPanel.hidden = !favoritesPanel.hidden;

    if (!favoritesPanel.hidden) {
        await loadFavorites();
        applyUISettings(window.jeefUIPreferences || {});
    }
});

closeFavoritesButton.addEventListener("click", () => {
    favoritesPanel.hidden = true;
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

loadHome();
