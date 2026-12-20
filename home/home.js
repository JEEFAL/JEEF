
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

const filterButtons = document.querySelectorAll(".feed-filter");

let currentUser = null;
let allContent = [];
let currentFilter = "all";

function shuffleItems(items) {
    const shuffled = [...items];

    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled;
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

function createFeedCard(item) {
    const card = document.createElement("article");
    card.className = "feed-card";

    const header = document.createElement("div");
    header.className = "feed-card-header";

    const creator = document.createElement("a");
    creator.className = "creator-link";
    creator.textContent =
        item.creator?.display_name ||
        item.creator?.username ||
        "JEEF Creator";

    if (item.user_id) {
        creator.href = `../profile/profile.html?user=${encodeURIComponent(item.user_id)}`;
    }

    const date = document.createElement("span");
    date.className = "feed-date";
    date.textContent = formatDate(item.created_at);

    header.append(creator, date);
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

    footer.appendChild(type);
    card.appendChild(footer);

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
        const message = document.createElement("div");
        message.className = "feed-message";
        message.textContent = "Nothing here yet. Check back later!";
        feedContainer.appendChild(message);
        return;
    }

    filtered.forEach(item => {
        feedContainer.appendChild(createFeedCard(item));
    });
}

async function loadFeed() {
    feedContainer.innerHTML =
        '<div class="feed-message">Loading the feed...</div>';

    const { data, error } = await supabaseClient
        .from("content")
        .select("id, user_id, content_type, body, media_url, is_published, created_at")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        console.error("Feed loading error:", error);
        feedContainer.replaceChildren();

        const message = document.createElement("div");
        message.className = "feed-message";
        message.textContent = "Couldn't load the feed. Please try again.";
        feedContainer.appendChild(message);
        return;
    }

    const content = data || [];
    const userIds = [...new Set(content.map(item => item.user_id).filter(Boolean))];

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

    allContent = shuffleItems(
        content.map(item => ({
            ...item,
            creator: profilesById[item.user_id] || null
        }))
    );

    renderFeed();
}

async function loadHome() {
    if (!supabaseClient) {
        feedContainer.textContent = "JEEF couldn't connect to Supabase.";
        return;
    }

    const { data, error } = await supabaseClient.auth.getSession();

    if (error || !data.session) {
        window.location.replace("../index.html");
        return;
    }

    currentUser = data.session.user;

    const { data: profile } = await supabaseClient
        .from("profiles")
        .select("username")
        .eq("id", currentUser.id)
        .maybeSingle();

    const username =
        profile?.username ||
        currentUser.user_metadata?.username ||
        "there";

    usernameDisplay.textContent = username;
    welcomeMessage.textContent = `Welcome back, ${username}.`;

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

favoritesButton.addEventListener("click", () => {
    window.alert("Favorite Creators is still being built!");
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
