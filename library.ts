// What this browser keeps: the person's templates, the theme that is on, one background for every theme, and how long
// each theme has been on. Plain values and steps between them; `store.ts` keeps them.

import {
	ARTS,
	type Art,
	BUILT_IN,
	DEFAULT,
	GONE,
	isOne,
	PLACES,
	type Place,
	parseTemplate,
	type Template,
} from "./templates.ts";

export const SOURCES = ["theme", ...ARTS, "image"] as const;
export type Source = (typeof SOURCES)[number];
/** Minutes between two pictures of a cycle. */
export const PACES = [5, 15, 60, 1440] as const;

/** How a picture shows. */
export type Look = { readonly place: Place; readonly chat: number; readonly home: number };

export type Background = {
	/** How single pictures show, by an image's key or a work's name; the others show as `place`, `chat` and `home`. */
	readonly looks: Readonly<Record<string, Look>>;
	/** The theme's own picture, one picture for every theme, the person's image, or none. */
	readonly source: Source;
	/** The key of the image chosen last; kept while another source shows, to come back to. */
	readonly image?: string;
	/** The keys of the person's images, the latest added first. */
	readonly images: readonly string[];
	/** Whether the works of art that come with the plugin are offered, cycled and part of the themes. */
	readonly stock: boolean;
	readonly cycling: boolean;
	readonly pace: number;
	/** When the picture last changed. */
	readonly turned: number;
	readonly place: Place;
	/** How strongly it shows, 0 to 100. */
	readonly chat: number;
	readonly home: number;
};
/** Where the theme button is in the title bar. */
export const SIDES = ["right", "left", "hidden"] as const;
export type Side = (typeof SIDES)[number];

const DAYS = 90;

export type Library = {
	readonly side: Side;
	readonly active: string | null;
	readonly mine: readonly Template[];
	/** Themes from the online list the person used: theirs to keep whatever becomes of the list. */
	readonly taken: readonly Template[];
	/** Whether to read the online list. */
	readonly online: boolean;
	readonly background: Background;
	/** Themes by last use, the latest first. */
	readonly recent: readonly string[];
	/** Milliseconds each theme was on, without the stretch since `since`. */
	readonly spent: Readonly<Record<string, number>>;
	/** The same by day (`2026-12-27`, the person's own), the last `DAYS` of them. */
	readonly days: Readonly<Record<string, Readonly<Record<string, number>>>>;
	/** When the theme that is on was turned on. */
	readonly since: number | null;
};

const BACKGROUND: Background = {
	looks: {},
	source: "theme",
	images: [],
	stock: true,
	cycling: false,
	pace: 60,
	turned: 0,
	place: "full",
	chat: 14,
	home: 28,
};
export const fresh = (now: number): Library => ({
	side: "right",
	active: DEFAULT,
	mine: [],
	taken: [],
	online: true,
	background: BACKGROUND,
	recent: [DEFAULT],
	spent: {},
	days: {},
	since: now,
});

const share = (value: unknown, or: number) =>
	typeof value === "number" && Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : or;
const record = (value: unknown): Record<string, unknown> =>
	typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

const times = (value: unknown, known: ReadonlySet<string>): Record<string, number> =>
	Object.fromEntries(
		Object.entries(record(value)).filter(
			(each): each is [string, number] =>
				known.has(each[0]) && typeof each[1] === "number" && Number.isFinite(each[1]) && each[1] >= 0,
		),
	);
const parseDays = (value: unknown, known: ReadonlySet<string>): Library["days"] =>
	Object.fromEntries(
		Object.entries(record(value))
			.filter(([day]) => /^\d{4}-\d{2}-\d{2}$/.test(day))
			.sort(([a], [b]) => (a < b ? -1 : 1))
			.slice(-DAYS)
			.map(([day, each]) => [day, times(each, known)]),
	);
const dayOf = (at: Date) =>
	[at.getFullYear(), String(at.getMonth() + 1).padStart(2, "0"), String(at.getDate()).padStart(2, "0")].join("-");
/** With a stretch of a theme's time put into the days it lay in. */
export function addDays(days: Library["days"], id: string, from: number, to: number): Library["days"] {
	const next: Record<string, Readonly<Record<string, number>>> = { ...days };
	let at = Math.max(from, to - DAYS * 86_400_000);
	while (at < to) {
		const day = new Date(at);
		const end = Math.min(to, new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime());
		const key = dayOf(day);
		next[key] = { ...next[key], [id]: (next[key]?.[id] ?? 0) + end - at };
		at = end;
	}
	return Object.fromEntries(
		Object.entries(next)
			.sort(([a], [b]) => (a < b ? -1 : 1))
			.slice(-DAYS),
	);
}

const parseLooks = (value: unknown, known: ReadonlySet<string>): Background["looks"] =>
	Object.fromEntries(
		Object.entries(record(value))
			.filter(([key]) => known.has(key))
			.map(([key, each]) => {
				const { place, chat, home } = record(each);
				return [key, { place: isOne(PLACES, place) ? place : "full", chat: share(chat, 14), home: share(home, 28) }];
			}),
	);

/** The library from storage. Version 0.1 kept an image in a template: the one showing becomes the background. */
export function parseLibrary(value: unknown, now: number): Library {
	if (typeof value !== "object" || value === null) return fresh(now);
	const v = record(value);
	const raw = Array.isArray(v.mine) ? v.mine : [];
	const mine = raw.map(parseTemplate).filter((each) => each !== undefined);
	const taken = (Array.isArray(v.taken) ? v.taken : [])
		.map(parseTemplate)
		.filter((each) => each !== undefined)
		.filter((each) => each.id.startsWith("c/"));
	const known = new Set([...BUILT_IN, ...taken, ...mine].map((each) => each.id));
	const was = typeof v.active === "string" && GONE.includes(v.active) ? DEFAULT : v.active;
	const active = typeof was === "string" && known.has(was) ? was : null;
	const olds = raw.map(record).filter((each) => typeof each.image === "string");
	const old = olds.find((each) => each.id === active) ?? olds[0];
	const from =
		v.background === undefined && old !== undefined
			? { ...old, source: old.id === active ? "image" : "theme" }
			: record(v.background);
	const listed = (Array.isArray(from.images) ? from.images : []).filter(
		(each): each is string => typeof each === "string",
	);
	const chosen = typeof from.image === "string" ? from.image.slice(0, 80) : undefined;
	const images = [...new Set(chosen === undefined || listed.includes(chosen) ? listed : [chosen, ...listed])];
	const image = chosen ?? images[0];
	const source =
		isOne(SOURCES, from.source) && (from.source !== "image" || image !== undefined) ? from.source : "theme";
	const spent = times(v.spent, known);
	const recent = (Array.isArray(v.recent) ? v.recent : []).filter(
		(each): each is string => typeof each === "string" && known.has(each),
	);
	return {
		side: isOne(SIDES, v.side) ? v.side : "right",
		active,
		mine,
		taken,
		online: v.online !== false,
		background: {
			source,
			...(image === undefined ? {} : { image }),
			images,
			looks: parseLooks(from.looks, new Set([...images, ...ARTS])),
			stock: from.stock !== false,
			cycling: from.cycling === true,
			pace: PACES.find((each) => each === from.pace) ?? 60,
			turned: typeof from.turned === "number" && from.turned <= now ? from.turned : now,
			place: isOne(PLACES, from.place) ? from.place : "full",
			chat: share(from.chat, 14),
			home: share(from.home, 28),
		},
		recent: [...new Set(active === null ? recent : [active, ...recent])],
		spent,
		days: parseDays(v.days, known),
		since:
			active === null ? null : active === v.active && typeof v.since === "number" && v.since <= now ? v.since : now,
	};
}

/** The person's library with another browser's in it: its themes, images and times; the choices stay. */
export function mergeLibrary(library: Library, other: Library): Library {
	const ids = new Set(library.mine.map((each) => each.id));
	const sum = (a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>) => {
		const all: Record<string, number> = { ...a };
		for (const [id, time] of Object.entries(b)) all[id] = (all[id] ?? 0) + time;
		return all;
	};
	const days: Record<string, Readonly<Record<string, number>>> = { ...library.days };
	for (const [day, each] of Object.entries(other.days)) days[day] = sum(days[day] ?? {}, each);
	const { background } = library;
	const images = [...new Set([...background.images, ...other.background.images])];
	const image = background.image ?? images[0];
	return {
		...library,
		mine: [...library.mine, ...other.mine.filter((each) => !ids.has(each.id))],
		taken: [...library.taken, ...other.taken.filter((each) => !library.taken.some(({ id }) => id === each.id))],
		recent: [...new Set([...library.recent, ...other.recent])],
		spent: sum(library.spent, other.spent),
		days: Object.fromEntries(
			Object.entries(days)
				.sort(([a], [b]) => (a < b ? -1 : 1))
				.slice(-DAYS),
		),
		background: {
			...background,
			images,
			looks: { ...other.background.looks, ...background.looks },
			...(image === undefined ? {} : { image }),
		},
	};
}

export const allOf = (library: Library): readonly Template[] => [
	...library.mine.toReversed(),
	...library.taken,
	...BUILT_IN,
];
/** Every theme there is to choose: the person's, the online list's, and the built-in ones. */
export const offered = (library: Library, online: readonly Template[]): readonly Template[] => [
	...library.mine.toReversed(),
	...online,
	...library.taken.filter((each) => !online.some(({ id }) => id === each.id)),
	...BUILT_IN,
];
const plain = ({ id, name, scheme, colors, art }: Template): Template => ({ id, name, scheme, colors, art });
/** With a theme of the online list kept, for it to be used; any other is there already. */
export const take = (library: Library, template: Template): Library =>
	allOf(library).some((each) => each.id === template.id)
		? library
		: { ...library, taken: [...library.taken, plain(template)] };
/** With the kept themes as the list has them now; the same library where nothing changed. */
export function renew(library: Library, online: readonly Template[]): Library {
	const taken = library.taken.map((each) => {
		const now = online.find(({ id }) => id === each.id);
		return now === undefined || JSON.stringify(plain(now)) === JSON.stringify(plain(each)) ? each : plain(now);
	});
	return taken.every((each, at) => each === library.taken[at]) ? library : { ...library, taken };
}
export const activeOf = (library: Library) => allOf(library).find((each) => each.id === library.active);

/** How long the theme has been on this time. */
export const stretch = (library: Library, now: number) =>
	library.since === null ? 0 : Math.max(0, now - library.since);
/** How long a theme has been on in all. */
export const total = (library: Library, id: string, now: number) =>
	(library.spent[id] ?? 0) + (library.active === id ? stretch(library, now) : 0);

/** With a theme on, or none. */
export function pick(library: Library, id: string | null, now: number): Library {
	if (library.active === id) return library;
	const was = library.active;
	return {
		...library,
		active: id,
		recent: id === null ? library.recent : [id, ...library.recent.filter((each) => each !== id)],
		spent: was === null ? library.spent : { ...library.spent, [was]: total(library, was, now) },
		days: was === null || library.since === null ? library.days : addDays(library.days, was, library.since, now),
		since: id === null ? null : now,
	};
}
/** The theme used last: the one that is on, or the one turning on brings back. */
export const lastOf = (library: Library): Template =>
	allOf(library).find((each) => each.id === (library.active ?? library.recent[0])) ?? (BUILT_IN[0] as Template);
/** Off, or on again with the theme used last. */
export const toggle = (library: Library, now: number): Library =>
	pick(library, library.active === null ? lastOf(library).id : null, now);

export const add = (library: Library, template: Template, now: number) =>
	pick({ ...library, mine: [...library.mine, template] }, template.id, now);

export const copyOf = (template: Template, id: string): Template => ({
	...template,
	id,
	name: `${template.name.slice(0, 35)} copy`,
});
/** What a person chose to change: a theme, and the id its copy gets should it be a built-in one. */
export type Chosen = { readonly id: string; readonly copy: string };
/** The theme changes go to: the copy once there is one. */
export const chosenOf = (library: Library, { id, copy }: Chosen): Template | undefined =>
	library.mine.find((each) => each.id === copy) ?? allOf(library).find((each) => each.id === id);
/** With a change to the chosen theme, which turns on to show it: a built-in one stays as it is, its copy changes. */
export function customize(
	library: Library,
	chosen: Chosen,
	edit: (template: Template) => Partial<Template>,
	now: number,
): Library {
	const from = chosenOf(library, chosen);
	if (from === undefined) return library;
	if (!library.mine.includes(from)) return add(library, { ...copyOf(from, chosen.copy), ...edit(from) }, now);
	const mine = library.mine.map((each) => (each === from ? { ...each, ...edit(each) } : each));
	return pick({ ...library, mine }, from.id, now);
}

export function remove(library: Library, id: string, now: number): Library {
	const next = library.active === id ? pick(library, DEFAULT, now) : library;
	const { [id]: _gone, ...spent } = next.spent;
	return {
		...next,
		spent,
		mine: next.mine.filter((each) => each.id !== id),
		recent: next.recent.filter((each) => each !== id),
		days: Object.fromEntries(Object.entries(next.days).map(([day, { [id]: _time, ...rest }]) => [day, rest])),
	};
}

/** With new images in front, the first of them showing. */
export const addImages = (library: Library, keys: readonly string[], now: number): Library =>
	keys[0] === undefined
		? library
		: {
				...library,
				background: {
					...library.background,
					source: "image",
					image: keys[0],
					images: [...keys, ...library.background.images],
					turned: now,
				},
			};
/** Without an image; where it was showing, each theme's own picture shows. */
export function removeImage(library: Library, key: string): Library {
	const { image, looks, ...others } = library.background;
	const { [key]: _look, ...left } = looks;
	const rest = { ...others, looks: left };
	const images = rest.images.filter((each) => each !== key);
	const following = image === key ? images[0] : image;
	const source =
		rest.source === "image" && image === key
			? rest.cycling && following !== undefined
				? "image"
				: "theme"
			: rest.source;
	const background = { ...rest, source, images, ...(following === undefined ? {} : { image: following }) };
	return {
		...library,
		background: { ...background, cycling: background.cycling && at(background) >= 0 && poolOf(background).length > 1 },
	};
}

/** The picture a theme shows with this background; undefined where the image or nothing shows. */
export const artOf = (template: Template, { source, stock }: Background): Art | undefined =>
	source === "image" ? undefined : !stock ? "none" : source === "theme" ? template.art : source;

/** What the shown picture's look is kept under. */
const lookKey = (template: Template, background: Background) =>
	(background.source === "image" ? background.image : artOf(template, background)) ?? "none";
export const lookOf = (template: Template, background: Background): Look =>
	background.looks[lookKey(template, background)] ?? background;
/** With the picture `template` shows shown another way, and only that one. */
export function setLook(library: Library, template: Template, patch: Partial<Look>): Library {
	const { background } = library;
	const { place, chat, home } = lookOf(template, background);
	return {
		...library,
		background: {
			...background,
			looks: { ...background.looks, [lookKey(template, background)]: { place, chat, home, ...patch } },
		},
	};
}

/** The pictures offered beside the person's own. */
export const sourcesOf = ({ stock }: Background): readonly Exclude<Source, "image">[] =>
	stock ? ["theme", ...ARTS] : ["theme", "none"];

type Shown = { readonly source: Source; readonly image?: string };
/** What a cycle goes through: the person's images, the latest first, then the works of art. */
export const poolOf = ({ images, stock }: Background): readonly Shown[] => [
	...images.map((image) => ({ source: "image" as const, image })),
	...(stock ? ARTS.filter((art) => art !== "none").map((source) => ({ source })) : []),
];
const at = (background: Background): number =>
	poolOf(background).findIndex(
		(each) => each.source === background.source && (each.source !== "image" || each.image === background.image),
	);

/** With a picture chosen by hand: a cycle goes on from it, or ends where it is none of the cycle's. */
export function show(library: Library, shown: Shown, now: number): Library {
	const background = { ...library.background, ...shown, turned: now };
	return { ...library, background: { ...background, cycling: background.cycling && at(background) >= 0 } };
}
/** With the cycle's next picture. */
export function next(library: Library, now: number): Library {
	const { background } = library;
	const pool = poolOf(background);
	const shown = pool[(at(background) + 1) % pool.length];
	return shown === undefined ? library : { ...library, background: { ...background, ...shown, turned: now } };
}
/** Whether the cycle's next picture is due. */
export const due = ({ active, background }: Library, now: number): boolean =>
	active !== null &&
	background.cycling &&
	poolOf(background).length > 1 &&
	now - background.turned >= background.pace * 60_000;

/** The cycle on or off; turned on over what it doesn't go through, it starts with its first picture. */
export function cycle(library: Library, cycling: boolean, now: number): Library {
	const { background } = library;
	const on = {
		...library,
		background: { ...background, cycling: cycling && poolOf(background).length > 1, turned: now },
	};
	return on.background.cycling && at(background) < 0 ? next(on, now) : on;
}
/** The works of art in or out; what they leave behind is the person's image chosen last, or no picture. */
export function setStock(library: Library, stock: boolean): Library {
	const { background } = library;
	const kept = { ...background, stock };
	const lost = !stock && background.source !== "image" && background.source !== "theme" && background.source !== "none";
	const source = lost ? (background.image === undefined ? "theme" : "image") : background.source;
	return { ...library, background: { ...kept, source, cycling: background.cycling && poolOf(kept).length > 1 } };
}

/** Templates whose name, style or scene has every word of `query`. */
export function search(templates: readonly Template[], query: string): readonly Template[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	return templates.filter((each) => {
		const text =
			`${each.name} ${each.scheme} ${each.art} ${BUILT_IN.includes(each) ? "built-in" : "mine"}`.toLowerCase();
		return words.every((word) => text.includes(word));
	});
}

export type Used = { readonly template: Template; readonly time: number; readonly share: number };
/** The themes by how long they were on, the longest first; those under a minute apart, where others were on longer. */
export function usage(
	library: Library,
	now: number,
): { readonly rows: readonly Used[]; readonly brief: readonly Used[] } {
	const timed = allOf(library)
		.map((template) => ({ template, time: total(library, template.id, now) }))
		.filter(({ time }) => time > 0)
		.sort((a, b) => b.time - a.time);
	const sum = timed.reduce((all, { time }) => all + time, 0);
	const used = timed.map((each) => ({ ...each, share: each.time / sum }));
	const rows = used.filter(({ time }) => time >= 60_000);
	return rows.length === 0 ? { rows: used, brief: [] } : { rows, brief: used.filter(({ time }) => time < 60_000) };
}

export function duration(ms: number): string {
	const minutes = Math.floor(ms / 60_000);
	if (minutes < 1) return "<1 min";
	if (minutes < 60) return `${minutes} min`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
	const days = Math.floor(hours / 24);
	return `${days} ${days === 1 ? "day" : "days"}${hours % 24 === 0 ? "" : ` ${hours % 24} h`}`;
}
