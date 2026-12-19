const supabaseClient = window.supabaseClient;

const usernameDisplay = document.getElementById("username");
const logoutButton = document.getElementById("logoutButton");
const refreshButton = document.getElementById("refreshButton");
const shopButton = document.getElementById("shopButton");
const feed = document.getElementById("feed");
const feedStatus = document.getElementById("feedStatus");
const navigationButtons = document.querySelectorAll(".nav-button");

let currentUser = null;
let currentUsername = "User";
let currentFilter = "all";
let feedItems = [];

function shuffleItems(items) {
    const shuffled = [...items];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
}

function isVideo(item) {
    const type = String(item.content_type || "").toLowerCase();
    const url = String(item.media_url || "").toLowerCase().split("?")[0];

    return type === "video" || /\.(mp4|webm|mov|m4v|ogg)$/i.test(url);
}

function formatDate(dateValue) {
    if (!dateValue) return "";

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

async function loadHome() {
    if (!supabaseClient) {
        feedStatus.textContent = "The website could not connect to Supabase.";
        return;
    }

    const { data: sessionData, error: sessionError } =
        await supabaseClient.auth.getSession();

    if (sessionError || !sessionData.session) {
        window.location.replace("../index.html");
        return;
    }

    currentUser = sessionData.session.user;

    const { data: profile } = await supabaseClient
        .from("profiles")
        .select("username")
        .eq("id", currentUser.id)
        .maybeSingle();

    currentUsername =
        profile?.username ||
        currentUser.user_metadata?.username ||
        "User";

    usernameDisplay.textContent = currentUsername;

    await loadFeed();
}

async function loadFeed() {
    refreshButton.disabled = true;
    feedStatus.textContent = "Finding something interesting...";
    feed.innerHTML = "";

    const { data: contentItems, error } = await supabaseClient
        .from("content")
        .select("id, user_id, content_type, body, media_url, is_published, created_at")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(300);

    if (error) {
        feedStatus.textContent = "Couldn't load the feed: " + error.message;
        refreshButton.disabled = false;
        return;
    }

    if (!contentItems || contentItems.length === 0) {
        feedItems = [];
        showEmptyFeed();
        refreshButton.disabled = false;
        return;
    }

    const userIds = [...new Set(contentItems.map(item => item.user_id))];
    const contentIds = contentItems.map(item => item.id);

    const [profilesResult, likesResult, commentsResult] = await Promise.all([
        supabaseClient
            .from("profiles")
            .select("id, username")
            .in("id", userIds),

        supabaseClient
            .from("content_likes")
            .select("content_id, user_id")
            .in("content_id", contentIds),

        supabaseClient
            .from("content_comments")
            .select("content_id")
            .in("content_id", contentIds)
    ]);

    if (profilesResult.error || likesResult.error || commentsResult.error) {
        feedStatus.textContent =
            "Content loaded, but some creator or interaction information couldn't be loaded.";
    }

    const profiles = profilesResult.data || [];
    const likes = likesResult.data || [];
    const comments = commentsResult.data || [];

    const profileMap = new Map(
        profiles.map(profile => [profile.id, profile.username])
    );

    const likeCounts = {};
    const likedByUser = new Set();
    const commentCounts = {};

    likes.forEach(like => {
        likeCounts[like.content_id] =
            (likeCounts[like.content_id] || 0) + 1;

        if (like.user_id === currentUser.id) {
            likedByUser.add(like.content_id);
        }
    });

    comments.forEach(comment => {
        commentCounts[comment.content_id] =
            (commentCounts[comment.content_id] || 0) + 1;
    });

    feedItems = shuffleItems(contentItems).map(item => ({
        ...item,
        creator: profileMap.get(item.user_id) || "Unknown user",
        likeCount: likeCounts[item.id] || 0,
        commentCount: commentCounts[item.id] || 0,
        liked: likedByUser.has(item.id)
    }));

    renderFeed();
    refreshButton.disabled = false;
}

function showEmptyFeed() {
    feed.innerHTML = "";

    feedStatus.textContent = "";

    const empty = createElement("div", "empty-feed");
    const heading = createElement("h2", "", "It's quiet in here.");
    const message = createElement(
        "p",
        "",
        "There aren't any published posts yet. When people start sharing, they'll appear here."
    );

    empty.append(heading, message);
    feed.appendChild(empty);
}

function renderFeed() {
    feed.innerHTML = "";

    const filteredItems = feedItems.filter(item => {
        if (currentFilter === "all") return true;
        if (currentFilter === "video") return isVideo(item);
        if (currentFilter === "post") return !isVideo(item);
        return true;
    });

    if (filteredItems.length === 0) {
        feedStatus.textContent = "";

        const empty = createElement("div", "empty-feed");
        const heading = createElement("h2", "", "Nothing here yet.");
        const message = createElement(
            "p",
            "",
            "There isn't any content in this section right now."
        );

        empty.append(heading, message);
        feed.appendChild(empty);
        return;
    }

    feedStatus.textContent = "";

    filteredItems.forEach(item => {
        feed.appendChild(createContentCard(item));
    });
}

function createContentCard(item) {
    const card = createElement("article", "content-card");

    const header = createElement("div", "content-header");
    const avatar = createElement(
        "div",
        "creator-avatar",
        item.creator.charAt(0).toUpperCase()
    );

    const creatorInfo = createElement("div", "creator-info");
    const creatorLink = createElement(
        "a",
        "creator-name",
        item.creator
    );

    creatorLink.href =
        "../profile/profile.html?user=" +
        encodeURIComponent(item.user_id);

    const date = createElement(
        "span",
        "content-date",
        formatDate(item.created_at)
    );

    creatorInfo.append(creatorLink, date);

    const type = createElement(
        "span",
        "content-type",
        isVideo(item) ? "Video" : "Post"
    );

    header.append(avatar, creatorInfo, type);

    const body = createElement("div", "content-body");

    if (item.body) {
        body.appendChild(
            createElement("p", "content-text", item.body)
        );
    }

    if (item.media_url) {
        if (isVideo(item)) {
            const video = document.createElement("video");
            video.className = "content-media";
            video.src = item.media_url;
            video.controls = true;
            video.playsInline = true;
            video.preload = "metadata";
            body.appendChild(video);
        } else {
            const image = document.createElement("img");
            image.className = "content-media";
            image.src = item.media_url;
            image.alt = "Post image";
            image.loading = "lazy";
            body.appendChild(image);
        }
    }

    const actions = createElement("div", "content-actions");

    const likeButton = createElement(
        "button",
        item.liked ? "action-button liked" : "action-button",
        `♥ ${item.likeCount} Like${item.likeCount === 1 ? "" : "s"}`
    );

    likeButton.type = "button";

    likeButton.addEventListener("click", async () => {
        await toggleLike(item, likeButton);
    });

    const commentButton = createElement(
        "button",
        "action-button",
        `Comments (${item.commentCount})`
    );

    commentButton.type = "button";

    actions.append(likeButton, commentButton);
    card.append(header, body, actions);

    commentButton.addEventListener("click", () => {
        const existingSection = card.querySelector(".comment-section");

        if (existingSection) {
            existingSection.remove();
            return;
        }

        const section = createCommentSection(item);
        card.appendChild(section);
        loadComments(item, section);
    });

    return card;
}

async function toggleLike(item, button) {
    button.disabled = true;

    if (item.liked) {
        const { error } = await supabaseClient
            .from("content_likes")
            .delete()
            .eq("content_id", item.id)
            .eq("user_id", currentUser.id);

        if (error) {
            alert("Couldn't remove your like: " + error.message);
            button.disabled = false;
            return;
        }

        item.liked = false;
        item.likeCount = Math.max(0, item.likeCount - 1);
    } else {
        const { error } = await supabaseClient
            .from("content_likes")
            .insert({
                content_id: item.id,
                user_id: currentUser.id
            });

        if (error) {
            alert("Couldn't like this post: " + error.message);
            button.disabled = false;
            return;
        }

        item.liked = true;
        item.likeCount += 1;
    }

    button.textContent =
        `♥ ${item.likeCount} Like${item.likeCount === 1 ? "" : "s"}`;

    button.classList.toggle("liked", item.liked);
    button.disabled = false;
}

function createCommentSection(item) {
    const section = createElement("div", "comment-section");

    const commentsList = createElement("div", "comments-list");
    commentsList.id = `comments-${item.id}`;

    const form = createElement("form", "comment-form");

    const input = document.createElement("input");
    input.className = "comment-input";
    input.type = "text";
    input.placeholder = "Write a comment...";
    input.maxLength = 1000;
    input.required = true;

    const submit = createElement("button", "comment-submit", "Send");
    submit.type = "submit";

    const message = createElement("p", "comment-message");
    message.id = `comment-message-${item.id}`;

    form.append(input, submit);
    section.append(commentsList, form, message);

    form.addEventListener("submit", async event => {
        event.preventDefault();

        const body = input.value.trim();

        if (!body) return;

        submit.disabled = true;
        message.textContent = "Sending...";

        const { error } = await supabaseClient
            .from("content_comments")
            .insert({
                content_id: item.id,
                user_id: currentUser.id,
                body
            });

        if (error) {
            message.textContent = "Couldn't send comment: " + error.message;
            submit.disabled = false;
            return;
        }

        input.value = "";
        message.textContent = "";
        item.commentCount += 1;

        const commentButton = section
            .closest(".content-card")
            .querySelector(".content-actions button:nth-child(2)");

        commentButton.textContent = `Comments (${item.commentCount})`;

        await loadComments(item, section);

        submit.disabled = false;
    });

    return section;
}

async function loadComments(item, section) {
    const list = section.querySelector(".comments-list");

    list.innerHTML = "";
    list.appendChild(
        createElement("div", "comment-message", "Loading comments...")
    );

    const { data: comments, error } = await supabaseClient
        .from("content_comments")
        .select("id, user_id, body, created_at")
        .eq("content_id", item.id)
        .order("created_at", { ascending: true });

    list.innerHTML = "";

    if (error) {
        list.textContent = "Couldn't load comments.";
        return;
    }

    if (!comments || comments.length === 0) {
        list.appendChild(
            createElement("div", "comment-message", "No comments yet.")
        );
        return;
    }

    const userIds = [...new Set(comments.map(comment => comment.user_id))];

    const { data: profiles } = await supabaseClient
        .from("profiles")
        .select("id, username")
        .in("id", userIds);

    const profileMap = new Map(
        (profiles || []).map(profile => [profile.id, profile.username])
    );

    comments.forEach(comment => {
        const commentElement = createElement("div", "comment-item");

        const author = createElement(
            "span",
            "comment-author",
            profileMap.get(comment.user_id) || "Unknown user"
        );

        const body = createElement("span", "", comment.body);

        commentElement.append(author, body);
        list.appendChild(commentElement);
    });
}

navigationButtons.forEach(button => {
    button.addEventListener("click", () => {
        navigationButtons.forEach(navButton => {
            navButton.classList.remove("active");
        });

        button.classList.add("active");
        currentFilter = button.dataset.filter;
        renderFeed();
    });
});

refreshButton.addEventListener("click", async () => {
    await loadFeed();
});

shopButton.addEventListener("click", () => {
    alert("The JEEF cosmetics shop is coming soon!");
});

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        logoutButton.disabled = false;
        logoutButton.textContent = "Log out";
        alert(error.message);
        return;
    }

    window.location.replace("../index.html");
});

loadHome();
