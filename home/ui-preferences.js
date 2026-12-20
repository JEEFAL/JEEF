
const uiClient = window.supabaseClient;

async function loadJEEFPreferences() {
    if (!uiClient) return;

    const { data: sessionData, error: sessionError } =
        await uiClient.auth.getSession();

    if (sessionError || !sessionData.session) return;

    const userId = sessionData.session.user.id;

    const { data, error } = await uiClient
        .from("profiles")
        .select("ui_preferences")
        .eq("id", userId)
        .single();

    if (error) {
        console.error("Could not load JEEF appearance settings:", error);
        return;
    }

    const preferences = data.ui_preferences || {};

    const themes = {
        dark: {
            page: "#080808",
            panel: "#111111",
            text: "#f5f5f5",
            muted: "#999999",
            border: "#303030",
            button: "#eeeeee",
            buttonText: "#080808",
            hover: "#eeeeee",
            hoverText: "#080808"
        },
        light: {
            page: "#eeeeee",
            panel: "#ffffff",
            text: "#111111",
            muted: "#666666",
            border: "#c8c8c8",
            button: "#111111",
            buttonText: "#ffffff",
            hover: "#111111",
            hoverText: "#ffffff"
        },
        gray: {
            page: "#202020",
            panel: "#292929",
            text: "#eeeeee",
            muted: "#aaaaaa",
            border: "#484848",
            button: "#eeeeee",
            buttonText: "#202020",
            hover: "#eeeeee",
            hoverText: "#202020"
        }
    };

    const theme = themes[preferences.theme] || themes.dark;
    const root = document.documentElement;
    const body = document.body;

    root.style.colorScheme =
        preferences.theme === "light" ? "light" : "dark";

    root.style.setProperty("--jeef-page", theme.page);
    root.style.setProperty("--jeef-panel", theme.panel);
    root.style.setProperty("--jeef-text", theme.text);
    root.style.setProperty("--jeef-muted", theme.muted);
    root.style.setProperty("--jeef-border", theme.border);
    root.style.setProperty("--jeef-button", theme.button);
    root.style.setProperty("--jeef-button-text", theme.buttonText);
    root.style.setProperty("--jeef-hover", theme.hover);
    root.style.setProperty("--jeef-hover-text", theme.hoverText);

    body.style.backgroundColor = theme.page;
    body.style.color = theme.text;

    if (preferences.backgroundImage) {
        body.style.backgroundImage =
            `url("${preferences.backgroundImage}")`;
        body.style.backgroundSize = "cover";
        body.style.backgroundPosition = "center";
        body.style.backgroundAttachment = "fixed";
        body.style.backgroundRepeat = "no-repeat";
    } else {
        body.style.backgroundImage = "none";
    }

    const containers = [
        [".topbar", null],
        [".feed-display", preferences.mainImage],
        [".side-panel", preferences.sideImage],
        [".feed-card", null],
        [".favorites-panel", null]
    ];

    containers.forEach(([selector, image]) => {
        document.querySelectorAll(selector).forEach(element => {
            element.style.backgroundColor = theme.panel;
            element.style.color = theme.text;
            element.style.borderColor = theme.border;

            if (image) {
                element.style.backgroundImage = `url("${image}")`;
                element.style.backgroundSize = "cover";
                element.style.backgroundPosition = "center";
            } else {
                element.style.backgroundImage = "none";
            }
        });
    });

    document.querySelectorAll(
        ".feed-heading h1, .feed-heading p, .side-heading h2, .favorites-heading h3, .account-panel p:last-child, .creator-link, .comment-author, .feed-body, .comment-body"
    ).forEach(element => {
        element.style.color = theme.text;
    });

    document.querySelectorAll(
        ".eyebrow, .option-label, .creator-username, .feed-date, .small-message, .comment-date, .content-type, .comment-status"
    ).forEach(element => {
        element.style.color = theme.muted;
    });

    const styleId = "jeef-preferences-styles";
    let styleElement = document.getElementById(styleId);

    if (!styleElement) {
        styleElement = document.createElement("style");
        styleElement.id = styleId;
        document.head.appendChild(styleElement);
    }

    styleElement.textContent = `
        .topbar,
        .feed-display,
        .side-panel,
        .feed-card,
        .favorites-panel {
            border-color: ${theme.border};
        }

        .top-actions button,
        .side-panel button,
        .refresh-button,
        .action-button,
        .comment-submit,
        .delete-comment-button {
            color: ${theme.buttonText};
            border-color: ${theme.border};
        }

        .top-actions button:hover,
        .side-panel button:hover,
        .refresh-button:hover,
        .action-button:hover,
        .action-button.selected,
        .comment-submit:hover {
            background-color: ${theme.hover};
            background-image: none;
            color: ${theme.hoverText};
        }

        .feed-options button.active {
            background-color: ${theme.button};
            background-image: none;
            color: ${theme.buttonText};
        }

        .comment-input {
            background-color: ${theme.page};
            color: ${theme.text};
            border-color: ${theme.border};
        }
    `;

    if (preferences.buttonsImage) {
        document.querySelectorAll(
            ".top-actions button, .feed-options button, .side-links button, .action-button, .refresh-button, .close-button, .comment-submit, .delete-comment-button"
        ).forEach(button => {
            button.style.backgroundImage =
                `url("${preferences.buttonsImage}")`;
            button.style.backgroundSize = "cover";
            button.style.backgroundPosition = "center";
        });
    } else {
        document.querySelectorAll(
            ".top-actions button, .feed-options button, .side-links button, .action-button, .refresh-button, .close-button, .comment-submit, .delete-comment-button"
        ).forEach(button => {
            button.style.backgroundImage = "none";
        });
    }
}

loadJEEFPreferences();
