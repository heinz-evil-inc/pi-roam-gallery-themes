import { plugin } from "@earendil-works/pi-roam/v1/web";

export const gallery = plugin("gallery.themes");
export const messages = gallery.messages({
	en: {
		themes: "Themes",
		tools: "Theme tools",
		toolsNote: "Agents can add themes you ask for. They can't change or remove yours.",
		toolsHidden: "Disabled here: agents here and below get no theme tools.",
		toolThemes: "List your themes",
		toolAdd: "Add a theme",
		open: "Theme gallery…",
		aliases: "Background Wallpaper Appearance Colors Gallery",
	},
});
/** The section's piece of the address of the person's settings. */
export const SECTION = "themes";
