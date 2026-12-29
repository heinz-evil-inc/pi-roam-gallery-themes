// A VS Code colour theme's file as a template: its editor, side bar and token colours in the places Pi has.

import { blend, legible, type Template } from "./templates.ts";

type Rule = { readonly scope?: unknown; readonly settings?: { readonly foreground?: unknown } };

/** JSON as VS Code writes it: comments and commas before a closing bracket allowed. */
export function parseJsonc(text: string): unknown {
	const plain = text.replace(
		/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g,
		(_all, quoted: string | undefined) => quoted ?? "",
	);
	return JSON.parse(
		plain.replace(/("(?:\\.|[^"\\])*")|,(\s*[}\]])/g, (_all, quoted: string | undefined, end: string) => quoted ?? end),
	);
}

export function fromVsCode(value: unknown, fallback = "Imported theme"): Template | undefined {
	if (typeof value !== "object" || value === null) return undefined;
	const file = value as { name?: unknown; type?: unknown; colors?: Record<string, unknown>; tokenColors?: unknown };
	const colors = file.colors;
	if (typeof colors !== "object" || colors === null || typeof colors["editor.background"] !== "string")
		return undefined;
	const solid = (raw: unknown, under: string): string | undefined => {
		if (typeof raw !== "string" || !/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw)) return undefined;
		const long = raw.length < 6 ? `#${[...raw.slice(1)].map((c) => c + c).join("")}` : raw;
		const share = long.length === 9 ? Number.parseInt(long.slice(7), 16) / 255 : 1;
		return share < 0.15 ? undefined : blend(long.slice(0, 7), under, share);
	};
	const base = solid(colors["editor.background"], "#000000");
	if (base === undefined) return undefined;
	const first = (...keys: string[]) => keys.map((key) => solid(colors[key], base)).find((each) => each !== undefined);
	const rules = (Array.isArray(file.tokenColors) ? file.tokenColors : []) as readonly Rule[];
	const token = (...scopes: string[]) => {
		for (const scope of scopes)
			for (const rule of rules) {
				const listed = Array.isArray(rule.scope)
					? rule.scope
					: typeof rule.scope === "string"
						? rule.scope.split(",")
						: [];
				if (listed.some((each) => typeof each === "string" && each.trim() === scope)) {
					const color = solid(rule.settings?.foreground, base);
					if (color !== undefined) return color;
				}
			}
		return undefined;
	};
	const light = [1, 3, 5].reduce((sum, at) => sum + Number.parseInt(base.slice(at, at + 2), 16), 0) > 382;
	const scheme = file.type === "light" || file.type === "dark" ? file.type : light ? "light" : "dark";
	const ink = first("editor.foreground", "foreground") ?? (scheme === "dark" ? "#e6e6e6" : "#1f1f1f");
	const second = first("textLink.foreground") ?? token("entity.name.function", "support.function") ?? ink;
	return legible({
		id: "imported",
		name: (typeof file.name === "string" && file.name.trim() !== "" ? file.name.trim() : fallback).slice(0, 40),
		scheme,
		art: "none",
		colors: {
			base,
			panel: first("editorWidget.background", "input.background", "dropdown.background") ?? blend(ink, base, 0.08),
			side: first("sideBar.background", "activityBar.background") ?? base,
			ink,
			muted: first("descriptionForeground", "sideBar.foreground") ?? token("comment") ?? blend(ink, base, 0.65),
			accent:
				token("keyword", "keyword.control", "storage.type", "storage") ??
				first("button.background", "focusBorder") ??
				second,
			second,
			gold: token("string", "string.quoted") ?? second,
		},
	});
}
