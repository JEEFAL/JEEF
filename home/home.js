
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
            secondary: "#181818",
            text: "#f4f4f4",
            muted: "#999999",
            border: "#303030",
            button: "#f4f4f4",
            buttonText: "#080808"
        },
        light: {
            page: "#eeeeee",
            panel: "#ffffff",
            secondary: "#e2e2e2",
            text: "#111111",
            muted: "#666666",
            border: "#c8c8c8",
            button: "#111111",
            buttonText: "#ffffff"
        },
        gray: {
            page: "#202020",
            panel: "#292929",
            secondary: "#353535",
            text: "#eeeeee",
            muted: "#aaaaaa",
            border: "#484848",
            button: "#eeeeee",
            buttonText: "#202020"
        }
    };

    const theme = themes[preferences.theme] || themes.dark;
    const root = document.documentElement;
    const body = document.body;

    root.style.setProperty("color-scheme", preferences.theme === "light" ? "light" : "dark");

    body.style.setProperty("background-color", theme.page, "important");
    body.style.setProperty("color", theme.text, "important");

    if (preferences.backgroundImage) {
        body.style.setProperty(
            "background-image",
            `url("${preferences.backgroundImage}")`,
            "important"
        );
        body.style.setProperty("background-size", "cover", "important");
        body.style.setProperty("background-position", "center", "important");
        body.style.setProperty("background-attachment", "fixed", "important");
    } else {
        body.style.removeProperty("background-image");
    }

    const elements = [
        [".topbar", theme.page, null],
        [".feed-display", theme.panel, preferences.mainImage],
        [".side-panel", theme.panel, preferences.sideImage],
        [".feed-card", theme.panel, null],
        [".favorites-panel", theme.panel, null]
    ];

    elements.forEach(([selector, background, image]) => {
        document.querySelectorAll(selector).forEach(element => {
            element.style.setProperty("background-color", background, "important");
            element.style.setProperty("color", theme.text, "important");
            element.style.setProperty("border-color", theme.border, "important");

            if (image) {
                element.style.setProperty(
                    "background-image",
                    `url("${image}")`,
                    "important"
                );
                element.style.setProperty("background-size", "cover", "important");
                element.style.setProperty("background-position", "center", "important");
            } else if (selector !== ".topbar") {
                element.style.removeProperty("background-image");
            }
        });
    });

    document.querySelectorAll(
        ".top-actions button, .feed-options button, .side-links button, .action-button, .refresh-button, .close-button, .comment-submit, .delete-comment-button"
    ).forEach(button => {
        button.style.setProperty("color", theme.buttonText, "important");
        button.style.setProperty("border-color", theme.border, "important");

        if (preferences.buttonsImage) {
            button.style.setProperty(
                "background-image",
                `url("${preferences.buttonsImage}")`,
                "important"
            );
            button.style.setProperty("background-size", "cover", "important");
            button.style.setProperty("background-position", "center", "important");
        } else {
            button.style.setProperty("background-color", theme.button, "important");
            button.style.removeProperty("background-image");
        }
    });

    document.querySelectorAll(
        ".feed-card, .side-panel, .topbar, .favorites-panel"
    ).forEach(element => {
        element.querySelectorAll("h1, h2, h3, p, span, a").forEach(text => {
            text.style.setProperty("color", theme.text, "important");
        });
    });

    document.querySelectorAll(".feed-date, .creator-username, .small-message").forEach(element => {
        element.style.setProperty("color", theme.muted, "important");
    });

    document.querySelectorAll(".feed-options button.active").forEach(button => {
        button.style.setProperty("background-color", theme.button, "important");
        button.style.setProperty("color", theme.buttonText, "important");
    });
}

loadJEEFPreferences();
