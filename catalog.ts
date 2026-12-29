// The online themes: a list on the web that this plugin reads, so a new theme needs no new version of the plugin. It
// holds names and colours only; whatever else is in it is left out.

import { legible, parseTemplate, type Template } from "./templates.ts";

/** Where the list is. */
export const CATALOG_URL =
	"https://raw.githubusercontent.com/heinz-evil-inc/pi-roam-gallery-themes/main/catalog/catalog.json";
export const CATALOG_MAX = 1_000_000;
const THEMES_MAX = 500;
/** How long a theme counts as new. */
const NEW_FOR = 21 * 86_400_000;

export type Offer = Template & { readonly added: string };

/** The list's themes, the latest added first. A theme that isn't whole is left out, the others stay. */
export function parseCatalog(value: unknown): readonly Offer[] {
	if (typeof value !== "object" || value === null) return [];
	const { format, themes } = value as { format?: unknown; themes?: unknown };
	if (format !== 1 || !Array.isArray(themes)) return [];
	const found = new Map<string, Offer>();
	for (const each of themes.slice(0, THEMES_MAX)) {
		const { id, added } = (each ?? {}) as { id?: unknown; added?: unknown };
		const template = parseTemplate(each);
		if (template === undefined || typeof id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 60)
			continue;
		const day = typeof added === "string" && /^\d{4}-\d{2}-\d{2}$/.test(added) ? added : "2000-01-01";
		// Marked as the list's, so none passes for a built-in theme or one of the person's.
		if (!found.has(id)) found.set(id, { ...legible(template), id: `c/${id}`, added: day });
	}
	return [...found.values()].sort((a, b) =>
		a.added === b.added ? a.name.localeCompare(b.name) : a.added < b.added ? 1 : -1,
	);
}

export const isNew = ({ added }: Offer, now: number): boolean => {
	const age = now - Date.parse(added);
	return age > -86_400_000 && age < NEW_FOR;
};
