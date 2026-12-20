
const supabaseClient = window.supabaseClient;

const $ = id => document.getElementById(id);

const pageMessage = $("pageMessage");
const profileContent = $("profileContent");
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

let currentUser = null;
let profileId = null;
let profileData = null;
let isOwner = false;
let contentItems = [];
let likedContent = new Set();
let favoriteCreators = new Set();
let currentFilter = "all";
let openCommentSections = new Set();
let cosmeticItems = [];

const defaultTheme = {
    backgroundColor: "#080808",
    surfaceColor: "#101010",
    textColor: "#f5f5f5",
    mutedColor: "#999999",
    accentColor: "#ffffff"
};

const defaultButtons = {
    buttonColor: "#eeeeee",
    buttonTextColor: "#080808",
    buttonBorderColor: "#eeeeee",
    buttonImageUrl: ""
};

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

function setStatus(element, message) {
    element.textContent = message;
}

function validColor(value, fallback) {
    return typeof value === "string" &&
        /^#[0-9a-fA-F]{6}$/.test(value)
        ? value
        : fallback;
}

function getTheme() {
    return {
        ...defaultTheme,
        ...(profileData?.profile_theme || {})
    };
}

function getButtons() {
    return {
        ...defaultButtons,
        ...(profileData?.profile_buttons || {})
    };
}

function applyProfileAppearance() {
    const theme = getTheme();
    const buttons = getButtons();
    const root = document.documentElement;

    root.style.setProperty(
        "--profile-background",
        validColor(theme.backgroundColor, defaultTheme.backgroundColor)
    );
    root.style.setProperty(
        "--profile-surface",
        validColor(theme.surfaceColor, defaultTheme.surfaceColor)
    );
    root.style.setProperty(
        "--profile-text",
        validColor(theme.textColor, defaultTheme.textColor)
    );
    root.style.setProperty(
        "--profile-muted",
        validColor(theme.mutedColor, defaultTheme.mutedColor)
    );
    root.style.setProperty(
        "--profile-accent",
        validColor(theme.accentColor, defaultTheme.accentColor)
    );
    root.style.setProperty(
        "--profile-button",
        validColor(buttons.buttonColor, defaultButtons.buttonColor)
    );
    root.style.setProperty(
        "--profile-button-text",
        validColor(buttons.buttonTextColor, defaultButtons.buttonTextColor)
    );
    root.style.setProperty(
        "--profile-button-border",
        validColor(buttons.buttonBorderColor, defaultButtons.buttonBorderColor)
    );

    const image = buttons.buttonImageUrl;
    root.style.setProperty(
        "--profile-button-image",
        image ? `url("${image}")` : "none"
    );

    if (profileData.profile_background) {
        profileContent.style.backgroundImage =
            `linear-gradient(rgba(0,0,0,.30), rgba(0,0,0,.30)), url("${profileData.profile_background}")`;
        profileContent.style.backgroundSize = "cover";
        profileContent.style.backgroundPosition = "center";
        profileContent.style.backgroundAttachment = "fixed";
    } else {
        profileContent.style.backgroundImage = "none";
    }
}

function setAvatarShape(shape) {
    const validShapes = ["circle", "square", "star", "octagon"];
    const selected = validShapes.includes(shape) ? shape : "circle";

    profileAvatar.className = `avatar avatar-${selected}`;
    avatarFallback.className = `avatar-fallback avatar-${selected}`;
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

    if (error) console.error("Storage cleanup failed:", error);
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

        await Promise.allSettled([
            loadRelationships(),
            loadContent(),
            loadCosmetics()
        ]);

        updateFavoriteButton();
    } catch (error) {
        console.error("Profile loading error:", error);
        showPageMessage(
            "Something went wrong loading your profile. Please refresh and try again."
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
            `url("${profileData.banner_url}")`;
        profileBanner.querySelector(".banner-fallback").hidden = true;
    } else {
        profileBanner.style.backgroundImage = "none";
        profileBanner.querySelector(".banner-fallback").hidden = false;
    }

    applyProfileAppearance();

    ownerActions.hidden = !isOwner;
    visitorActions.hidden = isOwner;

    $("cosmeticsSection").hidden = false;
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
    if (isOwner) return;

    const selected = favoriteCreators.has(profileId);
    favoriteButton.textContent = selected ? "Favorited" : "Favorite";
    favoriteButton.classList.toggle("selected", selected);
}

async function toggleFavorite() {
    if (isOwner || favoriteButton.disabled) return;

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
        window.alert("Couldn't update your favorites. Please try again.");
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

    const [likesResult, commentsResult] = contentIds.length
        ? await Promise.all([
            supabaseClient
                .from("content_likes")
                .select("content_id, user_id")
                .in("content_id", contentIds),

            supabaseClient
                .from("content_comments")
                .select("content_id")
                .in("content_id", contentIds)
        ])
        : [{ data: [], error: null }, { data: [], error: null }];

    if (likesResult.error) {
        console.error("Profile likes error:", likesResult.error);
    }

    if (commentsResult.error) {
        console.error("Profile comment count error:", commentsResult.error);
    }

    const likeCounts = new Map();
    const commentCounts = new Map();

    (likesResult.data || []).forEach(like => {
        likeCounts.set(
            like.content_id,
            (likeCounts.get(like.content_id) || 0) + 1
        );
    });

    (commentsResult.data || []).forEach(comment => {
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

    if (isOwner) renderManageList();
}

function renderContent() {
    profilePosts.replaceChildren();

    const filtered = currentFilter === "all"
        ? contentItems
        : contentItems.filter(
            item => item.content_type === currentFilter
        );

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
    if (button.disabled) return;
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
        window.alert("Couldn't update your like. Please try again.");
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

    let profilesById = {};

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

    if (!contentItems.length) {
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
        deleteButton.addEventListener("click", () => deleteContent(item));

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

function fillProfileForm() {
    $("displayNameInput").value = profileData.display_name || "";
    $("pronounsInput").value = profileData.pronouns || "";
    $("descriptionInput").value = profileData.description || "";
    $("avatarShapeInput").value = profileData.avatar_shape || "circle";

    const theme = getTheme();
    const buttons = getButtons();

    $("backgroundColorInput").value =
        validColor(theme.backgroundColor, defaultTheme.backgroundColor);
    $("surfaceColorInput").value =
        validColor(theme.surfaceColor, defaultTheme.surfaceColor);
    $("textColorInput").value =
        validColor(theme.textColor, defaultTheme.textColor);
    $("mutedColorInput").value =
        validColor(theme.mutedColor, defaultTheme.mutedColor);
    $("accentColorInput").value =
        validColor(theme.accentColor, defaultTheme.accentColor);

    $("buttonColorInput").value =
        validColor(buttons.buttonColor, defaultButtons.buttonColor);
    $("buttonTextColorInput").value =
        validColor(buttons.buttonTextColor, defaultButtons.buttonTextColor);
    $("buttonBorderColorInput").value =
        validColor(buttons.buttonBorderColor, defaultButtons.buttonBorderColor);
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
    let buttonImageUrl = getButtons().buttonImageUrl || "";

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

        const theme = {
            backgroundColor: $("backgroundColorInput").value,
            surfaceColor: $("surfaceColorInput").value,
            textColor: $("textColorInput").value,
            mutedColor: $("mutedColorInput").value,
            accentColor: $("accentColorInput").value
        };

        const buttons = {
            buttonColor: $("buttonColorInput").value,
            buttonTextColor: $("buttonTextColorInput").value,
            buttonBorderColor: $("buttonBorderColorInput").value,
            buttonImageUrl
        };

        const updates = {
            display_name: $("displayNameInput").value.trim(),
            pronouns: $("pronounsInput").value.trim(),
            description: $("descriptionInput").value.trim(),
            avatar_url: avatarUrl,
            banner_url: bannerUrl,
            profile_background: backgroundUrl,
            avatar_shape: $("avatarShapeInput").value,
            profile_theme: theme,
            profile_buttons: buttons,
            updated_at: new Date().toISOString()
        };

        const { data, error } = await supabaseClient
            .from("profiles")
            .update(updates)
            .eq("id", currentUser.id)
            .select()
            .single();

        if (error) throw error;

        const oldData = profileData;
        profileData = data;

        const oldButtons = oldData.profile_buttons || {};

        const replacements = [
            [oldData.avatar_url, avatarUrl],
            [oldData.banner_url, bannerUrl],
            [oldData.profile_background, backgroundUrl],
            [oldButtons.buttonImageUrl, buttonImageUrl]
        ];

        replacements.forEach(([oldUrl, newUrl], index) => {
            if (oldUrl && oldUrl !== newUrl) {
                removeStorageFile(
                    oldUrl,
                    "profile-assets"
                );
            }
        });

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

async function loadCosmetics() {
    const equippedContainer = $("equippedCosmetics");
    const unequippedContainer = $("unequippedCosmetics");
    const message = $("cosmeticsMessage");

    equippedContainer.replaceChildren();
    unequippedContainer.replaceChildren();

    const { data: owned, error } = await supabaseClient
        .from("user_cosmetics")
        .select("id, user_id, cosmetic_id, slot, is_equipped, obtained_at")
        .eq("user_id", profileId);

    if (error) {
        console.error("Cosmetics loading error:", error);
        message.textContent = "Couldn't load cosmetics.";
        return;
    }

    const ownedItems = owned || [];
    const cosmeticIds = [...new Set(
        ownedItems.map(item => item.cosmetic_id).filter(Boolean)
    )];

    let cosmeticMap = {};

    if (cosmeticIds.length) {
        const { data: cosmetics, error: cosmeticError } =
            await supabaseClient
                .from("cosmetics")
                .select("id, name, description, image_url, slot, is_active")
                .in("id", cosmeticIds);

        if (cosmeticError) {
            console.error("Cosmetic details error:", cosmeticError);
            message.textContent = "Couldn't load cosmetic details.";
            return;
        }

        (cosmetics || []).forEach(cosmetic => {
            cosmeticMap[cosmetic.id] = cosmetic;
        });
    }

    cosmeticItems = ownedItems
        .map(item => ({
            ...item,
            cosmetic: cosmeticMap[item.cosmetic_id]
        }))
        .filter(item => item.cosmetic);

    $("cosmeticsCount").textContent =
        `${cosmeticItems.length} owned`;

    message.textContent = cosmeticItems.length
        ? "Your cosmetic collection."
        : "No cosmetics have been collected yet.";

    const equipped = cosmeticItems.filter(item => item.is_equipped);
    const unequipped = cosmeticItems.filter(item => !item.is_equipped);

    if (!equipped.length) {
        addCosmeticEmpty(equippedContainer, "Nothing equipped yet.");
    }

    if (!unequipped.length) {
        addCosmeticEmpty(unequippedContainer, "Everything is equipped.");
    }

    equipped.forEach(item => {
        equippedContainer.appendChild(createCosmeticCard(item));
    });

    unequipped.forEach(item => {
        unequippedContainer.appendChild(createCosmeticCard(item));
    });
}

function addCosmeticEmpty(container, message) {
    const element = document.createElement("p");
    element.className = "cosmetics-message";
    element.textContent = message;
    container.appendChild(element);
}

function createCosmeticCard(item) {
    const cosmetic = item.cosmetic;
    const card = document.createElement("article");
    card.className = "cosmetic-card";

    if (cosmetic.image_url) {
        const image = document.createElement("img");
        image.src = cosmetic.image_url;
        image.alt = cosmetic.name || "Cosmetic";
        image.loading = "lazy";
        card.appendChild(image);
    } else {
        const placeholder = document.createElement("div");
        placeholder.className = "cosmetic-placeholder";
        placeholder.textContent = "✦";
        card.appendChild(placeholder);
    }

    const name = document.createElement("h4");
    name.textContent = cosmetic.name || "Cosmetic";

    const description = document.createElement("p");
    description.textContent = cosmetic.description || cosmetic.slot || "JEEF cosmetic";

    card.append(name, description);

    if (isOwner) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = item.is_equipped ? "Unequip" : "Equip";
        button.addEventListener("click", () => toggleCosmetic(item, button));
        card.appendChild(button);
    } else if (item.is_equipped) {
        const status = document.createElement("p");
        status.textContent = "Equipped";
        card.appendChild(status);
    }

    return card;
}

async function toggleCosmetic(item, button) {
    if (!isOwner || button.disabled) return;

    button.disabled = true;

    const nextEquipped = !item.is_equipped;

    const { error } = await supabaseClient
        .from("user_cosmetics")
        .update({ is_equipped: nextEquipped })
        .eq("id", item.id)
        .eq("user_id", currentUser.id);

    if (error) {
        console.error("Cosmetic update error:", error);
        window.alert("Couldn't update this cosmetic.");
        button.disabled = false;
        return;
    }

    item.is_equipped = nextEquipped;
    await loadCosmetics();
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
    window.location.href = "../shop/shop.html";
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
        const panel = $(button.dataset.close);
        if (panel) panel.hidden = true;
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
