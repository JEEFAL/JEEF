
const supabaseClient = window.supabaseClient;

const $ = id => document.getElementById(id);

const pageMessage = $("pageMessage");
const profileContent = $("profileContent");
const profilePage = $("profilePage");
const profileBanner = $("profileBanner");
const profileAvatar = $("profileAvatar");
const avatarFallback = $("avatarFallback");
const displayName = $("displayName");
const profileUsername = $("profileUsername");
const profilePronouns = $("profilePronouns");
const profileDescription = $("profileDescription");

const ownerActions = $("ownerActions");
const visitorActions = $("visitorActions");
const favoriteButton = $("favoriteButton");
const editProfilePanel = $("editProfilePanel");
const manageContentPanel = $("manageContentPanel");

const editProfileForm = $("editProfileForm");
const contentForm = $("contentForm");

const profilePosts = $("profilePosts");
const manageContentList = $("manageContentList");
const editProfileStatus = $("editProfileStatus");
const contentStatus = $("contentStatus");

const avatarInput = $("avatarInput");
const bannerInput = $("bannerInput");
const backgroundInput = $("backgroundInput");
const buttonImageInput = $("buttonImageInput");
const contentFileInput = $("contentFileInput");

const profileFilters = document.querySelectorAll(".profile-filter");
const params = new URLSearchParams(window.location.search);
const requestedProfileId = params.get("user");

const themeElements = [
    "pageBackground",
    "mainDisplay",
    "topBar",
    "settingsButton",
    "profileButton",
    "videosButton",
    "postsButton",
    "imagesButton"
];

let currentUser = null;
let profileId = null;
let profileData = null;
let isOwner = false;
let contentItems = [];
let likedContent = new Set();
let favoriteCreators = new Set();
let currentFilter = "all";
let openCommentSections = new Set();

function showPageMessage(message) {
    pageMessage.hidden = false;
    pageMessage.textContent = message;
}

function showContentMessage(message) {
    profilePosts.replaceChildren();

    const element = document.createElement("p");
    element.className = "page-message";
    element.textContent = message;

    profilePosts.appendChild(element);
}

function setStatus(element, message) {
    element.textContent = message;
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

function setAvatarShape(shape) {
    const validShapes = ["circle", "square", "star", "octagon"];
    const selected = validShapes.includes(shape) ? shape : "circle";

    profileAvatar.className = `avatar avatar-${selected}`;
    avatarFallback.className = `avatar-fallback avatar-${selected}`;
}

function setProfileBackground(url) {
    if (!url) {
        profileContent.style.backgroundImage = "none";
        profileContent.style.backgroundSize = "";
        profileContent.style.backgroundPosition = "";
        profileContent.style.backgroundAttachment = "";
        return;
    }

    const safeUrl = JSON.stringify(url);

    profileContent.style.backgroundImage =
        `linear-gradient(rgba(8,8,8,.84), rgba(8,8,8,.94)), url(${safeUrl})`;

    profileContent.style.backgroundSize = "cover";
    profileContent.style.backgroundPosition = "center";
    profileContent.style.backgroundAttachment = "fixed";
}

function setProfileButtonImage(url) {
    if (!url) {
        profileContent.style.removeProperty("--profile-button-image");
        profileContent.classList.remove("has-button-image");
        return;
    }

    profileContent.style.setProperty(
        "--profile-button-image",
        `url(${JSON.stringify(url)})`
    );

    profileContent.classList.add("has-button-image");
}

function applyTheme(theme = {}) {
    const elements = theme.elements || {};

    const styleTargets = {
        pageBackground: profilePage,
        mainDisplay: profileContent.querySelector(".profile-header"),
        topBar: document.querySelector(".topbar"),
        settingsButton: $("settingsButton"),
        profileButton: $("profileButton"),
        videosButton: document.querySelector('[data-filter="video"]'),
        postsButton: document.querySelector('[data-filter="post"]'),
        imagesButton: null
    };

    themeElements.forEach(key => {
        const target = styleTargets[key];
        const settings = elements[key] || {};

        if (!target) return;

        const color = settings.color || "";
        const image = settings.image_url || "";

        target.style.backgroundColor = color || "";

        target.style.backgroundImage = image
            ? `url(${JSON.stringify(image)})`
            : "none";

        if (key === "pageBackground") {
            target.style.backgroundColor = color || "#080808";
            target.style.backgroundSize = "cover";
            target.style.backgroundPosition = "center";
        }

        if (key === "mainDisplay") {
            target.style.backgroundColor = color || "#101010";
            target.style.backgroundSize = "cover";
            target.style.backgroundPosition = "center";
        }

        if (key === "topBar") {
            target.style.backgroundColor = color || "#0d0d0d";
            target.style.backgroundSize = "cover";
            target.style.backgroundPosition = "center";
        }

        if (
            key === "settingsButton" ||
            key === "profileButton" ||
            key === "videosButton" ||
            key === "postsButton"
        ) {
            target.style.backgroundSize = "cover";
            target.style.backgroundPosition = "center";
        }
    });

    const profileTextColor = theme.avatarTextColor || "#eeeeee";

    profileContent.style.setProperty(
        "--theme-profile-text-color",
        profileTextColor
    );

    profileContent.style.setProperty(
        "--theme-avatar-text-color",
        profileTextColor
    );

    avatarFallback.style.color = profileTextColor;

    let textColorStyle = document.getElementById("profileTextColorStyle");

    if (!textColorStyle) {
        textColorStyle = document.createElement("style");
        textColorStyle.id = "profileTextColorStyle";
        document.head.appendChild(textColorStyle);
    }

    textColorStyle.textContent = `
        #profileContent,
        #profileContent * {
            color: var(--theme-profile-text-color, #eeeeee) !important;
        }
    `;
}

function fillThemeForm() {
    const theme = profileData.profile_theme || {};
    const elements = theme.elements || {};

    themeElements.forEach(key => {
        const settings = elements[key] || {};

        const colorInput = $(`themeColor-${key}`);
        const imageInput = $(`themeImage-${key}`);

        if (colorInput) {
            colorInput.value = settings.color || "#222222";
        }

        if (imageInput) {
            imageInput.value = "";
        }
    });

    const avatarTextColorInput = $("avatarTextColorInput");

    if (avatarTextColorInput) {
        avatarTextColorInput.value =
            theme.avatarTextColor || "#eeeeee";
    }
}

function makeProfileLink(userId, text, className) {
    const link = document.createElement("a");
    link.href = `profile.html?user=${encodeURIComponent(userId)}`;
    link.textContent = text;
    link.className = className;
    return link;
}

async function uploadFile(file, bucket, folder, maximumSize) {
    if (!file) return null;

    if (file.size > maximumSize) {
        throw new Error(
            `This file is too large. Maximum size: ${Math.round(maximumSize / 1024 / 1024)} MB.`
        );
    }

    const extension = file.name.includes(".")
        ? file.name.split(".").pop().toLowerCase()
        : "file";

    const path =
        `${currentUser.id}/${folder}/${crypto.randomUUID()}.${extension}`;

    const { error } = await supabaseClient.storage
        .from(bucket)
        .upload(path, file, {
            cacheControl: "3600",
            upsert: false
        });

    if (error) throw error;

    const { data } = supabaseClient.storage
        .from(bucket)
        .getPublicUrl(path);

    return data.publicUrl;
}

function getStoragePath(publicUrl, bucket) {
    if (!publicUrl) return null;

    try {
        const url = new URL(publicUrl);
        const marker = `/storage/v1/object/public/${bucket}/`;
        const index = url.pathname.indexOf(marker);

        if (index === -1) return null;

        return decodeURIComponent(
            url.pathname.slice(index + marker.length)
        );
    } catch {
        return null;
    }
}

async function removeStorageFile(publicUrl, bucket) {
    const path = getStoragePath(publicUrl, bucket);

    if (!path) return;

    const { error } = await supabaseClient.storage
        .from(bucket)
        .remove([path]);

    if (error) {
        console.error("Storage cleanup failed:", error);
    }
}

async function loadProfile() {
    if (!supabaseClient) {
        showPageMessage("JEEF couldn't connect to Supabase.");
        return;
    }

    try {
        const { data: sessionData, error: sessionError } =
            await supabaseClient.auth.getSession();

        if (sessionError) throw sessionError;

        if (!sessionData.session) {
            window.location.replace("../index.html");
            return;
        }

        currentUser = sessionData.session.user;
        profileId = requestedProfileId || currentUser.id;
        isOwner = profileId === currentUser.id;

        const { data: profile, error } = await supabaseClient
            .from("profiles")
            .select("*")
            .eq("id", profileId)
            .maybeSingle();

        if (error) throw error;

        if (!profile) {
            showPageMessage("We couldn't find this profile.");
            return;
        }

        profileData = profile;

        renderProfile();

        profileContent.hidden = false;
        pageMessage.hidden = true;

        await loadRelationships();

        if (!isOwner) {
            updateFavoriteButton();
        }

        await loadContent();

    } catch (error) {
        console.error("Profile loading error:", error);
        showPageMessage(
            `Profile error: ${error.message || JSON.stringify(error)}`
        );
    }
}

function renderProfile() {
    const username = profileData.username || "creator";
    const name = profileData.display_name || username;

    displayName.textContent = name;
    profileUsername.textContent = `@${username}`;

    profilePronouns.textContent = profileData.pronouns || "";
    profilePronouns.hidden = !profileData.pronouns;

    profileDescription.textContent = profileData.description || "";
    profileDescription.hidden = !profileData.description;

    if (profileData.avatar_url) {
        profileAvatar.src = profileData.avatar_url;
        profileAvatar.hidden = false;
        avatarFallback.hidden = true;

        profileAvatar.onerror = () => {
            profileAvatar.hidden = true;
            avatarFallback.hidden = false;
        };
    } else {
        profileAvatar.hidden = true;
        avatarFallback.hidden = false;
        avatarFallback.textContent = name.charAt(0).toUpperCase();
    }

    setAvatarShape(profileData.avatar_shape);

    if (profileData.banner_url) {
        profileBanner.style.backgroundImage =
            `url(${JSON.stringify(profileData.banner_url)})`;

        profileBanner.querySelector(".banner-fallback").hidden = true;
    } else {
        profileBanner.style.backgroundImage = "none";
        profileBanner.querySelector(".banner-fallback").hidden = false;
    }

    setProfileBackground(profileData.profile_background);
    setProfileButtonImage(profileData.profile_buttons?.image_url || "");
    applyTheme(profileData.profile_theme || {});

    ownerActions.hidden = !isOwner;
    visitorActions.hidden = isOwner;

    if (!isOwner) {
        updateFavoriteButton();
    }
}

async function loadRelationships() {
    const [likesResult, followsResult] = await Promise.all([
        supabaseClient
            .from("content_likes")
            .select("content_id")
            .eq("user_id", currentUser.id),

        supabaseClient
            .from("follows")
            .select("following_id")
            .eq("follower_id", currentUser.id)
    ]);

    if (likesResult.error) {
        console.error("Like loading error:", likesResult.error);
    } else {
        likedContent = new Set(
            (likesResult.data || []).map(item => item.content_id)
        );
    }

    if (followsResult.error) {
        console.error("Favorite loading error:", followsResult.error);
    } else {
        favoriteCreators = new Set(
            (followsResult.data || []).map(item => item.following_id)
        );
    }
}

function updateFavoriteButton() {
    const selected = favoriteCreators.has(profileId);

    favoriteButton.textContent = selected ? "Favorited" : "Favorite";
    favoriteButton.classList.toggle("selected", selected);
}

async function toggleFavorite() {
    if (isOwner) return;

    favoriteButton.disabled = true;

    try {
        if (favoriteCreators.has(profileId)) {
            const { error } = await supabaseClient
                .from("follows")
                .delete()
                .eq("follower_id", currentUser.id)
                .eq("following_id", profileId);

            if (error) throw error;

            favoriteCreators.delete(profileId);
        } else {
            const { error } = await supabaseClient
                .from("follows")
                .insert({
                    follower_id: currentUser.id,
                    following_id: profileId
                });

            if (error) throw error;

            favoriteCreators.add(profileId);
        }

        updateFavoriteButton();
    } catch (error) {
        console.error("Favorite update error:", error);
        window.alert("Couldn't update favorites. Please try again.");
    }

    favoriteButton.disabled = false;
}

async function loadContent() {
    profilePosts.replaceChildren();

    const { data, error } = await supabaseClient
        .from("content")
        .select("id, user_id, content_type, body, media_url, is_published, created_at")
        .eq("user_id", profileId)
        .eq("is_published", true)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Profile content error:", error);
        showContentMessage("Couldn't load this creator's content.");
        return;
    }

    const items = data || [];
    const contentIds = items.map(item => item.id);

    const { data: likes, error: likesError } = contentIds.length
        ? await supabaseClient
            .from("content_likes")
            .select("content_id, user_id")
            .in("content_id", contentIds)
        : { data: [], error: null };

    if (likesError) {
        console.error("Profile likes error:", likesError);
    }

    const { data: comments, error: commentsError } = contentIds.length
        ? await supabaseClient
            .from("content_comments")
            .select("content_id")
            .in("content_id", contentIds)
        : { data: [], error: null };

    if (commentsError) {
        console.error("Profile comment count error:", commentsError);
    }

    const likeCounts = new Map();
    const commentCounts = new Map();

    (likes || []).forEach(like => {
        likeCounts.set(
            like.content_id,
            (likeCounts.get(like.content_id) || 0) + 1
        );
    });

    (comments || []).forEach(comment => {
        commentCounts.set(
            comment.content_id,
            (commentCounts.get(comment.content_id) || 0) + 1
        );
    });

    contentItems = items.map(item => ({
        ...item,
        likeCount: likeCounts.get(item.id) || 0,
        commentCount: commentCounts.get(item.id) || 0
    }));

    renderContent();

    if (isOwner) {
        renderManageList();
    }
}

function renderContent() {
    profilePosts.replaceChildren();

    const filtered = currentFilter === "all"
        ? contentItems
        : contentItems.filter(item => item.content_type === currentFilter);

    if (filtered.length === 0) {
        showContentMessage("Nothing has been posted here yet.");
        return;
    }

    filtered.forEach(item => {
        profilePosts.appendChild(createPostCard(item));
    });
}

function createPostCard(item) {
    const card = document.createElement("article");
    card.className = "profile-post";

    if (item.body) {
        const body = document.createElement("div");
        body.className = "post-body";
        body.textContent = item.body;
        card.appendChild(body);
    }

    if (item.media_url) {
        if (item.content_type === "video") {
            const video = document.createElement("video");
            video.className = "post-media";
            video.src = item.media_url;
            video.controls = true;
            video.playsInline = true;
            video.preload = "metadata";
            card.appendChild(video);
        } else {
            const image = document.createElement("img");
            image.className = "post-media";
            image.src = item.media_url;
            image.alt = "Post image";
            image.loading = "lazy";
            card.appendChild(image);
        }
    }

    const meta = document.createElement("div");
    meta.className = "post-meta";

    const type = document.createElement("span");
    type.textContent = item.content_type === "video" ? "Video" : "Post";

    const date = document.createElement("span");
    date.textContent = formatDate(item.created_at);

    meta.append(type, date);
    card.appendChild(meta);

    const actions = document.createElement("div");
    actions.className = "post-actions";

    const likeButton = document.createElement("button");
    likeButton.className = "post-action-button";
    likeButton.classList.toggle("selected", likedContent.has(item.id));
    likeButton.textContent =
        `${likedContent.has(item.id) ? "Liked" : "Like"} · ${item.likeCount}`;

    likeButton.addEventListener("click", () => {
        toggleLike(item, likeButton);
    });

    const commentButton = document.createElement("button");
    commentButton.className = "post-action-button";
    commentButton.textContent = `Comments · ${item.commentCount}`;

    const commentsSection = document.createElement("section");
    commentsSection.className = "post-comments";
    commentsSection.hidden = !openCommentSections.has(item.id);

    commentButton.addEventListener("click", async () => {
        const opening = commentsSection.hidden;
        commentsSection.hidden = !opening;

        if (opening) {
            openCommentSections.add(item.id);
            await loadComments(item, commentsSection, commentButton);
        } else {
            openCommentSections.delete(item.id);
        }
    });

    actions.append(likeButton, commentButton);
    card.append(actions, commentsSection);

    return card;
}

async function toggleLike(item, button) {
    button.disabled = true;

    try {
        if (likedContent.has(item.id)) {
            const { error } = await supabaseClient
                .from("content_likes")
                .delete()
                .eq("content_id", item.id)
                .eq("user_id", currentUser.id);

            if (error) throw error;

            likedContent.delete(item.id);
            item.likeCount = Math.max(0, item.likeCount - 1);
        } else {
            const { error } = await supabaseClient
                .from("content_likes")
                .insert({
                    content_id: item.id,
                    user_id: currentUser.id
                });

            if (error) throw error;

            likedContent.add(item.id);
            item.likeCount += 1;
        }

        button.classList.toggle("selected", likedContent.has(item.id));
        button.textContent =
            `${likedContent.has(item.id) ? "Liked" : "Like"} · ${item.likeCount}`;
    } catch (error) {
        console.error("Like update error:", error);
        window.alert("Couldn't update your like.");
    }

    button.disabled = false;
}

async function loadComments(item, section, commentButton) {
    section.replaceChildren();

    const { data: comments, error } = await supabaseClient
        .from("content_comments")
        .select("id, content_id, user_id, body, created_at")
        .eq("content_id", item.id)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Comment loading error:", error);
        section.textContent = "Couldn't load comments.";
        return;
    }

    const userIds = [...new Set(
        (comments || []).map(comment => comment.user_id).filter(Boolean)
    )];

    const profilesById = {};

    if (userIds.length) {
        const { data: profiles } = await supabaseClient
            .from("profiles")
            .select("id, username, display_name")
            .in("id", userIds);

        (profiles || []).forEach(profile => {
            profilesById[profile.id] = profile;
        });
    }

    const heading = document.createElement("h3");
    heading.textContent = "Comments";

    const list = document.createElement("div");
    list.className = "comment-list";

    if (!comments || comments.length === 0) {
        const empty = document.createElement("p");
        empty.className = "page-message";
        empty.textContent = "No comments yet. Start the conversation!";
        list.appendChild(empty);
    }

    (comments || []).forEach(comment => {
        const element = document.createElement("div");
        element.className = "comment-item";

        const top = document.createElement("div");
        top.className = "comment-top";

        const author = profilesById[comment.user_id];
        const authorName =
            author?.display_name || author?.username || "JEEF Creator";

        if (comment.user_id) {
            top.appendChild(
                makeProfileLink(comment.user_id, authorName, "comment-author")
            );
        }

        const date = document.createElement("span");
        date.className = "comment-date";
        date.textContent = formatDate(comment.created_at);
        top.appendChild(date);

        const body = document.createElement("div");
        body.className = "comment-text";
        body.textContent = comment.body;

        element.append(top, body);

        if (comment.user_id === currentUser.id) {
            const deleteButton = document.createElement("button");
            deleteButton.className = "comment-delete";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", async () => {
                await deleteComment(comment, item, section, commentButton);
            });

            element.appendChild(deleteButton);
        }

        list.appendChild(element);
    });

    const form = document.createElement("form");
    form.className = "comment-form";

    const input = document.createElement("textarea");
    input.className = "comment-input";
    input.placeholder = "Write a comment...";
    input.rows = 2;
    input.maxLength = 2000;
    input.required = true;

    const submit = document.createElement("button");
    submit.className = "comment-submit";
    submit.type = "submit";
    submit.textContent = "Comment";

    const status = document.createElement("p");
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

        item.commentCount += 1;
        commentButton.textContent = `Comments · ${item.commentCount}`;

        await loadComments(item, section, commentButton);
    });

    section.append(heading, list, form, status);
}

async function deleteComment(comment, item, section, commentButton) {
    if (!window.confirm("Delete this comment?")) return;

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

    item.commentCount = Math.max(0, item.commentCount - 1);
    commentButton.textContent = `Comments · ${item.commentCount}`;

    await loadComments(item, section, commentButton);
}

function renderManageList() {
    manageContentList.replaceChildren();

    if (contentItems.length === 0) {
        const message = document.createElement("p");
        message.className = "page-message";
        message.textContent = "You haven't published anything yet.";
        manageContentList.appendChild(message);
        return;
    }

    contentItems.forEach(item => {
        const row = document.createElement("div");
        row.className = "manage-item";

        const label = document.createElement("span");
        label.textContent =
            `${item.content_type === "video" ? "Video" : "Post"} · ${formatDate(item.created_at)}`;

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-content-button";
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", () => {
            deleteContent(item);
        });

        row.append(label, deleteButton);
        manageContentList.appendChild(row);
    });
}

async function deleteContent(item) {
    if (!window.confirm("Delete this content permanently?")) return;

    const { error } = await supabaseClient
        .from("content")
        .delete()
        .eq("id", item.id)
        .eq("user_id", currentUser.id);

    if (error) {
        console.error("Content deletion error:", error);
        window.alert("Couldn't delete this content.");
        return;
    }

    if (item.media_url) {
        await removeStorageFile(item.media_url, "content-media");
    }

    await loadContent();
}

async function saveProfile(event) {
    event.preventDefault();

    const submitButton =
        editProfileForm.querySelector('button[type="submit"]');

    submitButton.disabled = true;
    setStatus(editProfileStatus, "Saving profile...");

    let avatarUrl = profileData.avatar_url;
    let bannerUrl = profileData.banner_url;
    let backgroundUrl = profileData.profile_background;
    let buttonImageUrl = profileData.profile_buttons?.image_url || "";

    const oldTheme = profileData.profile_theme || {};
    const oldElements = oldTheme.elements || {};
    const newElements = {};

    try {
        if (avatarInput.files[0]) {
            avatarUrl = await uploadFile(
                avatarInput.files[0],
                "profile-assets",
                "avatars",
                10 * 1024 * 1024
            );
        }

        if (bannerInput.files[0]) {
            bannerUrl = await uploadFile(
                bannerInput.files[0],
                "profile-assets",
                "banners",
                10 * 1024 * 1024
            );
        }

        if (backgroundInput.files[0]) {
            backgroundUrl = await uploadFile(
                backgroundInput.files[0],
                "profile-assets",
                "backgrounds",
                10 * 1024 * 1024
            );
        }

        if (buttonImageInput.files[0]) {
            buttonImageUrl = await uploadFile(
                buttonImageInput.files[0],
                "profile-assets",
                "button-images",
                10 * 1024 * 1024
            );
        }

        for (const key of themeElements) {
            const colorInput = $(`themeColor-${key}`);
            const imageInput = $(`themeImage-${key}`);

            let imageUrl = oldElements[key]?.image_url || "";

            if (imageInput?.files[0]) {
                imageUrl = await uploadFile(
                    imageInput.files[0],
                    "profile-assets",
                    "profile-theme",
                    10 * 1024 * 1024
                );
            }

            newElements[key] = {
                color: colorInput?.value || "#222222",
                image_url: imageUrl
            };
        }

        const avatarTextColorInput = $("avatarTextColorInput");

        const newTheme = {
            elements: newElements,
            avatarTextColor: avatarTextColorInput?.value || "#eeeeee"
        };

        const updates = {
            display_name: $("displayNameInput").value.trim(),
            pronouns: $("pronounsInput").value.trim(),
            description: $("descriptionInput").value.trim(),
            avatar_url: avatarUrl,
            banner_url: bannerUrl,
            profile_background: backgroundUrl,
            avatar_shape: $("avatarShapeInput").value,
            profile_buttons: {
                ...(profileData.profile_buttons || {}),
                image_url: buttonImageUrl
            },
            profile_theme: newTheme,
            updated_at: new Date().toISOString()
        };

        const { data, error } = await supabaseClient
            .from("profiles")
            .update(updates)
            .eq("id", currentUser.id)
            .select()
            .single();

        if (error) throw error;

        const oldAvatar = profileData.avatar_url;
        const oldBanner = profileData.banner_url;
        const oldBackground = profileData.profile_background;
        const oldButtonImage = profileData.profile_buttons?.image_url || "";

        profileData = data;

        if (oldAvatar && oldAvatar !== avatarUrl) {
            await removeStorageFile(oldAvatar, "profile-assets");
        }

        if (oldBanner && oldBanner !== bannerUrl) {
            await removeStorageFile(oldBanner, "profile-assets");
        }

        if (oldBackground && oldBackground !== backgroundUrl) {
            await removeStorageFile(oldBackground, "profile-assets");
        }

        if (oldButtonImage && oldButtonImage !== buttonImageUrl) {
            await removeStorageFile(oldButtonImage, "profile-assets");
        }

        for (const key of themeElements) {
            const oldImage = oldElements[key]?.image_url || "";
            const newImage = newElements[key]?.image_url || "";

            if (oldImage && oldImage !== newImage) {
                await removeStorageFile(oldImage, "profile-assets");
            }
        }

        renderProfile();
        setStatus(editProfileStatus, "Your profile has been saved.");

        editProfileForm.reset();
        fillProfileForm();

    } catch (error) {
        console.error("Profile save error:", error);
        setStatus(
            editProfileStatus,
            error.message || "Couldn't save your profile."
        );
    }

    submitButton.disabled = false;
}

function fillProfileForm() {
    $("displayNameInput").value = profileData.display_name || "";
    $("pronounsInput").value = profileData.pronouns || "";
    $("descriptionInput").value = profileData.description || "";
    $("avatarShapeInput").value = profileData.avatar_shape || "circle";

    avatarInput.value = "";
    bannerInput.value = "";
    backgroundInput.value = "";
    buttonImageInput.value = "";

    fillThemeForm();
}

async function publishContent(event) {
    event.preventDefault();

    const submitButton =
        contentForm.querySelector('button[type="submit"]');

    const type = $("contentTypeInput").value;
    const body = $("contentBodyInput").value.trim();
    const file = contentFileInput.files[0];

    if (!body && !file) {
        setStatus(contentStatus, "Write something or choose a file first.");
        return;
    }

    if (type === "video" && file && !file.type.startsWith("video/")) {
        setStatus(contentStatus, "Please choose a video file.");
        return;
    }

    if (type === "post" && file && !file.type.startsWith("image/")) {
        setStatus(contentStatus, "Posts can only contain images.");
        return;
    }

    submitButton.disabled = true;
    setStatus(contentStatus, "Publishing...");

    try {
        let mediaUrl = null;

        if (file) {
            mediaUrl = await uploadFile(
                file,
                "content-media",
                type === "video" ? "videos" : "images",
                type === "video"
                    ? 50 * 1024 * 1024
                    : 10 * 1024 * 1024
            );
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

        contentForm.reset();
        setStatus(contentStatus, "Your content has been published!");

        await loadContent();

    } catch (error) {
        console.error("Content publishing error:", error);
        setStatus(
            contentStatus,
            error.message || "Couldn't publish your content."
        );
    }

    submitButton.disabled = false;
}

function togglePanel(panel) {
    const willOpen = panel.hidden;

    editProfilePanel.hidden = true;
    manageContentPanel.hidden = true;

    panel.hidden = !willOpen;
}

$("homeButton").addEventListener("click", () => {
    window.location.href = "../home/home.html";
});

$("profileButton").addEventListener("click", () => {
    window.location.href = "profile.html";
});

$("settingsButton").addEventListener("click", () => {
    window.location.href = "../settings/settings.html";
});

$("shopButton").addEventListener("click", () => {
    window.alert("The Cosmetics Shop is still being built!");
});

$("logoutButton").addEventListener("click", async () => {
    const button = $("logoutButton");

    button.disabled = true;
    button.textContent = "Logging out...";

    const { error } = await supabaseClient.auth.signOut();

    if (error) {
        button.disabled = false;
        button.textContent = "Log out";
        window.alert(error.message);
        return;
    }

    window.location.replace("../index.html");
});

$("editProfileButton").addEventListener("click", () => {
    fillProfileForm();
    togglePanel(editProfilePanel);
});

$("manageContentButton").addEventListener("click", () => {
    togglePanel(manageContentPanel);
});

favoriteButton.addEventListener("click", toggleFavorite);

document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => {
        $(button.dataset.close).hidden = true;
    });
});

editProfileForm.addEventListener("submit", saveProfile);
contentForm.addEventListener("submit", publishContent);

profileFilters.forEach(button => {
    button.addEventListener("click", () => {
        currentFilter = button.dataset.filter;

        profileFilters.forEach(filter => {
            filter.classList.toggle("active", filter === button);
        });

        renderContent();
    });
});

loadProfile();
