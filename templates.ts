// What a template is, the built-in ones, and the stylesheet variables one becomes. No browser here: tests read it too.

export const COLORS = ["base", "panel", "side", "ink", "muted", "accent", "second", "gold"] as const;
export type ColorName = (typeof COLORS)[number];
export const ARTS = ["wave", "storm", "lilies", "wheat", "nocturne", "sea", "none"] as const;
export type Art = (typeof ARTS)[number];
export const PLACES = ["full", "right", "center"] as const;
export type Place = (typeof PLACES)[number];

export type Template = {
	readonly id: string;
	readonly name: string;
	readonly scheme: "dark" | "light";
	readonly colors: Readonly<Record<ColorName, string>>;
	/** The picture behind it, unless the person chose one for every theme. */
	readonly art: Art;
};

const luminance = (hex: string) => {
	const [r = 0, g = 0, b = 0] = [1, 3, 5]
		.map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
		.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
	const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (high + 0.05) / (low + 0.05);
};

const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
export const blend = (over: string, under: string, share: number) => {
	const below = channels(under);
	return `#${channels(over)
		.map((c, at) =>
			Math.round(c * share + (below[at] ?? 0) * (1 - share))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
};
/** The template with its text colours moved toward black or white only as far as reading them (4.5:1) needs. */
export function legible(template: Template): Template {
	const { colors: c, scheme } = template;
	const colors = { ...c };
	for (const name of ["ink", "muted", "accent", "second", "gold"] as const)
		for (let share = 0; share <= 1; share += 0.02) {
			colors[name] = blend(scheme === "dark" ? "#ffffff" : "#000000", c[name], share);
			if (
				Math.min(contrast(colors[name], c.base), contrast(colors[name], c.panel), contrast(colors[name], c.side)) >= 4.5
			)
				break;
		}
	return { ...template, colors };
}

/** Colours in the order of `COLORS`, as their makers publish them; see README for whose they are. */
const theme = (id: string, name: string, scheme: Template["scheme"], colors: string, art: Art): Template => {
	const each = colors.split(" ").map((color) => `#${color}`);
	return legible({
		id,
		name,
		scheme,
		art,
		colors: Object.fromEntries(COLORS.map((key, at) => [key, each[at]])) as Template["colors"],
	});
};

/** The theme a new person starts with, and the one shown where another is gone. */
export const DEFAULT = "nord";
/** The plugin's own themes up to version 0.3; who had one on gets the default. */
export const GONE: readonly string[] = ["after-hours", "poolside", "last-train", "paper-lanterns"];

export const BUILT_IN: readonly Template[] = [
	theme(
		"catppuccin-mocha",
		"Catppuccin Mocha",
		"dark",
		"1e1e2e 313244 181825 cdd6f4 a6adc8 cba6f7 89b4fa f9e2af",
		"nocturne",
	),
	theme(
		"catppuccin-latte",
		"Catppuccin Latte",
		"light",
		"eff1f5 ccd0da e6e9ef 4c4f69 6c6f85 8839ef 1e66f5 40a02b",
		"lilies",
	),
	theme("dracula", "Dracula", "dark", "282a36 343746 21222c f8f8f2 6272a4 bd93f9 8be9fd f1fa8c", "nocturne"),
	theme("everforest", "Everforest", "dark", "2d353b 343f44 2d353b d3c6aa 859289 a7c080 7fbbb3 dbbc7f", "lilies"),
	theme("github-dark", "GitHub Dark", "dark", "24292e 2f363d 1f2428 e1e4e8 959da5 b392f0 79b8ff 9ecbff", "sea"),
	theme("github-light", "GitHub Light", "light", "ffffff f6f8fa fafbfc 24292e 586069 005cc5 6f42c1 22863a", "wave"),
	theme("gruvbox-dark", "Gruvbox Dark", "dark", "282828 3c3836 1d2021 ebdbb2 a89984 fe8019 83a598 b8bb26", "storm"),
	theme("gruvbox-light", "Gruvbox Light", "light", "fbf1c7 ebdbb2 f2e5bc 3c3836 7c6f64 af3a03 076678 79740e", "wheat"),
	theme("nord", "Nord", "dark", "2e3440 3b4252 2e3440 d8dee9 616e88 88c0d0 81a1c1 a3be8c", "wave"),
	theme("one-dark-pro", "One Dark Pro", "dark", "282c34 2c313c 21252b abb2bf 7f848e 61afef 56b6c2 98c379", "sea"),
	theme("rose-pine", "Rosé Pine", "dark", "191724 26233a 1f1d2e e0def4 908caa ebbcba 9ccfd8 f6c177", "wheat"),
	theme(
		"rose-pine-dawn",
		"Rosé Pine Dawn",
		"light",
		"faf4ed f2e9e1 fffaf3 575279 797593 b4637a 286983 ea9d34",
		"wheat",
	),
	theme("solarized-dark", "Solarized Dark", "dark", "002b36 073642 00212b 839496 586e75 268bd2 2aa198 b58900", "wave"),
	theme(
		"solarized-light",
		"Solarized Light",
		"light",
		"fdf6e3 eee8d5 eee8d5 657b83 93a1a1 268bd2 2aa198 859900",
		"storm",
	),
	theme("tokyo-night", "Tokyo Night", "dark", "1a1b26 292e42 16161e c0caf5 787c99 7aa2f7 7dcfff 9ece6a", "storm"),
];

const HEX = /^#[0-9a-f]{6}$/i;
export const isOne = <T extends string>(all: readonly T[], value: unknown): value is T =>
	all.some((each) => each === value);

/** The drawn scenes of version 0.2, as the pictures that took their place. */
const OLD: Readonly<Record<string, Art>> = { pool: "wheat", train: "sea", lanterns: "storm" };

/** A template from anything (a file somebody sent, an older page's storage); undefined for what is none. */
export function parseTemplate(value: unknown): Template | undefined {
	if (typeof value !== "object" || value === null) return undefined;
	const v = value as Record<string, unknown>;
	const colors = v.colors as Record<string, unknown> | undefined;
	if (typeof v.name !== "string" || v.name.trim() === "" || typeof colors !== "object" || colors === null)
		return undefined;
	if (!COLORS.every((name) => typeof colors[name] === "string" && HEX.test(colors[name]))) return undefined;
	return {
		id: typeof v.id === "string" && v.id !== "" ? v.id.slice(0, 80) : "imported",
		name: v.name.trim().slice(0, 40),
		scheme: v.scheme === "light" ? "light" : "dark",
		colors: Object.fromEntries(COLORS.map((name) => [name, colors[name]])) as Record<ColorName, string>,
		art: isOne(ARTS, v.art) ? v.art : (OLD[String(v.motif)] ?? "none"),
	};
}

/** The text pairs a template makes hard to read (under 4.5:1). */
export const hardToRead = ({ colors: c }: Template): readonly ColorName[] =>
	(["ink", "muted", "accent", "second", "gold"] as const).filter(
		(name) => Math.min(contrast(c[name], c.base), contrast(c[name], c.panel), contrast(c[name], c.side)) < 4.5,
	);

/** Pi's design tokens in a template's colours. */
export function variables(template: Template): Readonly<Record<string, string>> {
	const { colors: c, scheme } = template;
	const red = scheme === "dark" ? "#ff8f8f" : "#a3222f";
	const green = scheme === "dark" ? "#7fdca4" : "#1c6b43";
	const on = contrast(c.base, c.accent) > contrast("#ffffff", c.accent) ? c.base : "#ffffff";
	const mix = (a: string, share: number, b: string) => `color-mix(in oklab, ${a} ${share}%, ${b})`;
	const out: Record<string, string> = {};
	const set = (value: string, ...names: string[]) => {
		for (const name of names) out[`--semantic-color-${name}`] = value;
	};
	set(c.base, "background-canvas", "text-on-inverse-fill", "icon-on-inverse-fill");
	set(c.panel, "background-surface", "background-fill-secondary");
	set(mix(c.ink, 9, c.panel), "background-fill-secondary-hover", "background-skeleton");
	set(mix(c.ink, 16, c.panel), "background-fill-secondary-active");
	set(mix(c.accent, 14, c.base), "background-activity");
	set(mix(c.accent, 14, "transparent"), "background-fill-ghost-hover");
	set(mix(c.accent, 22, "transparent"), "background-fill-ghost-active");
	set(mix(c.ink, 9, "transparent"), "background-fill-ghost-neutral-hover");
	set(mix(c.ink, 15, "transparent"), "background-fill-ghost-neutral-active");
	set(
		c.ink,
		"background-fill-inverse",
		"text-primary",
		"icon-primary",
		"text-on-secondary-fill",
		"icon-on-secondary-fill",
		"text-code",
		"text-code-variable",
		"background-fill-primary-neutral-hover",
	);
	set(
		c.muted,
		"text-secondary",
		"icon-secondary",
		"background-fill-primary-neutral",
		"background-fill-inverse-hover",
		"background-switch",
		"text-code-comment",
		"text-code-punctuation",
	);
	set(
		c.accent,
		"background-fill-primary",
		"background-fill-selected",
		"background-fill-inverse-active",
		"background-switch-selected",
		"background-checkbox-selected",
		"background-radio-selected",
		"background-slider-progress",
		"focus-ring",
		"text-code-keyword",
		"logo-symbol-1",
	);
	set(
		mix(c.accent, 86, c.ink),
		"background-fill-primary-hover",
		"background-fill-selected-hover",
		"background-radio-selected-hover",
		"background-slider-progress-hover",
	);
	set(
		mix(c.accent, 74, c.ink),
		"background-fill-primary-active",
		"background-fill-selected-active",
		"background-fill-primary-neutral-active",
		"background-radio-selected-active",
		"background-slider-progress-active",
	);
	set(
		on,
		"text-on-primary-fill",
		"icon-on-primary-fill",
		"icon-on-selected-fill",
		"background-switch-knob",
		"icon-checkbox-indicator",
		"icon-radio-indicator",
	);
	set(mix(c.accent, 50, "transparent"), "focus-halo");
	set(mix(c.ink, 45, c.base), "border-primary");
	set(mix(c.ink, 16, c.base), "border-secondary", "border-edge", "background-slider-track");
	set(c.second, "text-link", "icon-link", "text-code-function", "text-code-type");
	set(c.gold, "text-code-string", "text-code-number");
	for (const [kind, color] of [
		["information", c.second],
		["negative", red],
		["positive", green],
		["warning", c.gold],
	] as const) {
		set(color, `text-${kind}`, `icon-${kind}`, `border-${kind}`, `background-fill-primary-${kind}`);
		set(mix(color, 86, c.ink), `background-fill-primary-${kind}-hover`);
		set(mix(color, 74, c.ink), `background-fill-primary-${kind}-active`);
		set(mix(color, 14, c.base), `background-fill-secondary-${kind}`);
		set(mix(color, 20, c.base), `background-fill-secondary-${kind}-hover`);
		set(mix(color, 26, c.base), `background-fill-secondary-${kind}-active`);
		set(mix(color, 12, "transparent"), `background-fill-ghost-${kind}-hover`);
		set(mix(color, 20, "transparent"), `background-fill-ghost-${kind}-active`);
		set(c.ink, `text-on-secondary-fill-${kind}`, `icon-on-secondary-fill-${kind}`);
	}
	return {
		...out,
		"--gallery-side": c.side,
		"--gallery-base": c.base,
		"--gallery-panel": c.panel,
		"color-scheme": scheme,
	};
}
