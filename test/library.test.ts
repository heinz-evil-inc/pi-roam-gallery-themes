import assert from "node:assert/strict";
import { test } from "node:test";
import {
	add,
	addDays,
	addImages,
	allOf,
	artOf,
	customize,
	cycle,
	due,
	duration,
	fresh,
	lookOf,
	mergeLibrary,
	next,
	parseLibrary,
	pick,
	poolOf,
	remove,
	removeImage,
	search,
	setLook,
	setStock,
	show,
	toggle,
	total,
	usage,
} from "../library.ts";
import { BUILT_IN, type Template } from "../templates.ts";

const MINUTE = 60_000;
const first = BUILT_IN[0] as Template;

test("time counts for the theme that is on, across switches and a reload", () => {
	let library = pick(fresh(0), "github-light", 10 * MINUTE);
	library = parseLibrary(JSON.parse(JSON.stringify(library)), 12 * MINUTE);
	library = pick(library, "nord", 15 * MINUTE);
	assert.equal(total(library, "github-light", 20 * MINUTE), 5 * MINUTE);
	assert.equal(total(library, "nord", 20 * MINUTE), 15 * MINUTE);
	assert.deepEqual(library.recent, ["nord", "github-light"]);
	const off = pick(library, null, 20 * MINUTE);
	assert.equal(total(off, "nord", 90 * MINUTE), 15 * MINUTE);
});

test("the background stays when the theme changes", () => {
	const library = addImages(fresh(0), ["k"], 0);
	assert.equal(pick(library, "dracula", 1).background, library.background);
});

test("an image of version 0.1 becomes the background", () => {
	const old = { active: "a", mine: [{ ...first, id: "a", image: "k", place: "right", chat: 22, home: 60 }] };
	assert.deepEqual(parseLibrary(old, 5).background, {
		looks: {},
		stock: true,
		cycling: false,
		pace: 60,
		turned: 5,
		source: "image",
		image: "k",
		images: ["k"],
		place: "right",
		chat: 22,
		home: 60,
	});
});

test("search, removal and durations", () => {
	assert.deepEqual(
		search(BUILT_IN, "light github").map((each) => each.id),
		["github-light"],
	);
	const library = remove(add(fresh(0), { ...first, id: "x" }, 1), "x", 2);
	assert.equal(library.active, "nord");
	assert.equal("x" in library.spent, false);
	assert.deepEqual(
		[0, 5, 65, 1500].map((each) => duration(each * MINUTE)),
		["<1 min", "5 min", "1 h 5 min", "1 day 1 h"],
	);
});

test("turning off and on brings the same theme back, without counting the time between", () => {
	const nord = pick(fresh(0), "nord", 0);
	const off = toggle(nord, 5 * MINUTE);
	assert.equal(off.active, null);
	const again = toggle(parseLibrary(JSON.parse(JSON.stringify(off)), 50 * MINUTE), 60 * MINUTE);
	assert.equal(again.active, "nord");
	assert.equal(total(again, "nord", 61 * MINUTE), 6 * MINUTE);
	assert.equal(toggle(remove(add(fresh(0), { ...first, id: "x" }, 1), "x", 2), 3).active, null);
});

test("new images and themes come first, and an image leaves without a trace", () => {
	let library = addImages(addImages(fresh(0), ["a"], 0), ["b", "c"], 0);
	assert.deepEqual(library.background.images, ["b", "c", "a"]);
	assert.equal(library.background.image, "b");
	library = removeImage(library, "a");
	assert.deepEqual([library.background.source, library.background.image], ["image", "b"]);
	library = removeImage(library, "b");
	assert.deepEqual([library.background.source, library.background.images], ["theme", ["c"]]);
	assert.equal("image" in removeImage(library, "c").background, false);
	assert.deepEqual(parseLibrary(JSON.parse(JSON.stringify(library)), 1).background, library.background);
	const two = add(add(fresh(0), { ...first, id: "x" }, 1), { ...first, id: "y" }, 2);
	assert.deepEqual(
		allOf(two)
			.slice(0, 2)
			.map((each) => each.id),
		["y", "x"],
	);
});

test("a cycle goes through the images, then the art, and ends on a picture outside it", () => {
	let library = cycle(addImages(fresh(0), ["a", "b"], 0), true, 0);
	assert.equal(due(library, 59 * MINUTE), false);
	assert.equal(due(library, 60 * MINUTE), true);
	assert.equal(due(pick(library, null, 1), 90 * MINUTE), false);
	const seen = [];
	for (let turn = 0; turn < 8; turn++) {
		library = next(library, turn);
		seen.push(library.background.source === "image" ? library.background.image : library.background.source);
	}
	assert.deepEqual(seen, ["b", "wave", "storm", "lilies", "wheat", "nocturne", "sea", "a"]);
	assert.equal(show(library, { source: "wave" }, 9).background.cycling, true);
	assert.equal(show(library, { source: "none" }, 9).background.cycling, false);
	assert.equal(cycle(fresh(0), true, 0).background.source, "wave");
});

test("without the stock art only the person's images are left", () => {
	const library = setStock(show(addImages(fresh(0), ["a"], 0), { source: "wave" }, 0), false);
	assert.deepEqual([library.background.source, library.background.image], ["image", "a"]);
	assert.equal(poolOf(library.background).length, 1);
	assert.equal(cycle(library, true, 0).background.cycling, false);
	assert.equal(artOf(first, setStock(fresh(0), false).background), "none");
	assert.equal(setStock(cycle(fresh(0), true, 0), false).background.cycling, false);
});

test("who had one of the themes that left gets the default, with the background kept", () => {
	const old = {
		...addImages(fresh(0), ["a"], 0),
		active: "poolside",
		recent: ["poolside", "dracula"],
		spent: { poolside: 9 },
	};
	const library = parseLibrary(JSON.parse(JSON.stringify(old)), 5);
	assert.deepEqual([library.active, library.since, library.background.image], ["nord", 5, "a"]);
	assert.deepEqual([library.recent, library.spent], [["nord", "dracula"], {}]);
});

test("a deleted theme leaves the recent ones, whether it was on, off or used before", () => {
	const mine = { ...first, id: "x" };
	const on = add(pick(fresh(0), "dracula", 1), mine, 2);
	assert.deepEqual(remove(on, "x", 3).recent, ["nord", "dracula"]);
	assert.deepEqual(remove(pick(on, "dracula", 3), "x", 4).recent, ["dracula", "nord"]);
	const off = remove(toggle(on, 3), "x", 4);
	assert.deepEqual([off.recent, toggle(off, 5).active], [["dracula", "nord"], "dracula"]);
	const stored = { ...fresh(0), recent: ["nord", "poolside", "x", "last-train", "dracula"] };
	assert.deepEqual(parseLibrary(stored, 1).recent, ["nord", "dracula"]);
});

test("changing a built-in theme makes one copy of it, and later changes go to that copy", () => {
	const chosen = { id: "dracula", copy: "x" };
	let library = customize(fresh(0), chosen, () => ({ scheme: "light" }), 1);
	library = customize(library, chosen, ({ colors }) => ({ colors: { ...colors, accent: "#123456" } }), 2);
	assert.deepEqual(
		library.mine.map((each) => [each.id, each.name, each.scheme, each.colors.accent]),
		[["x", "Dracula copy", "light", "#123456"]],
	);
	assert.equal(library.active, "x");
	assert.equal(BUILT_IN.find((each) => each.id === "dracula")?.scheme, "dark");
	assert.equal(parseLibrary({ ...library, side: "left" }, 3).side, "left");
	assert.equal(parseLibrary({ ...library, side: "up" }, 3).side, "right");
});

test("changing a theme of one's own that is off turns it on, and nothing else changes", () => {
	const library = pick(add(add(fresh(0), { ...first, id: "x" }, 1), { ...first, id: "y" }, 2), "nord", 3);
	const next = customize(library, { id: "x", copy: "z" }, () => ({ name: "New" }), 4);
	assert.deepEqual(
		next.mine.map((each) => [each.id, each.name]),
		[
			["x", "New"],
			["y", first.name],
		],
	);
	assert.equal(next.active, "x");
	assert.equal(
		customize(library, { id: "gone", copy: "z" }, () => ({ name: "New" }), 4),
		library,
	);
});

test("usage puts the longest first and the brief ones apart", () => {
	const library = {
		...fresh(0),
		active: null,
		since: null,
		spent: { nord: 6 * MINUTE, dracula: 3 * MINUTE, everforest: MINUTE - 1, "tokyo-night": 1 },
	};
	const { rows, brief } = usage(library, 0);
	assert.deepEqual(
		[rows, brief].map((list) => list.map(({ template }) => template.id)),
		[
			["nord", "dracula"],
			["everforest", "tokyo-night"],
		],
	);
	assert.ok(Math.abs([...rows, ...brief].reduce((sum, { share }) => sum + share, 0) - 1) < 1e-9);
	assert.equal(usage({ ...library, spent: { nord: 5 } }, 0).rows.length, 1);
	assert.deepEqual(usage({ ...library, spent: {} }, 0), { rows: [], brief: [] });
});

test("time is kept by the person's own day, and leaves with its theme", () => {
	const late = new Date(2026, 11, 27, 23, 50).getTime();
	const early = new Date(2026, 11, 28, 0, 20).getTime();
	const library = pick({ ...fresh(late), since: late }, "dracula", early);
	assert.deepEqual(library.days, { "2026-12-27": { nord: 10 * MINUTE }, "2026-12-28": { nord: 20 * MINUTE } });
	assert.deepEqual(parseLibrary(JSON.parse(JSON.stringify(library)), early).days, library.days);
	assert.equal(Object.keys(addDays({}, "nord", 0, early)).length <= 91, true);
	const own = remove(
		pick(add({ ...fresh(late), since: late }, { ...first, id: "x" }, late), "nord", early),
		"x",
		early,
	);
	assert.equal(JSON.stringify(own.days).includes('"x"'), false);
});

test("a library that followed the device keeps the theme it had on", () => {
	const old = { ...pick(fresh(0), "dracula", 1), pair: { light: "github-light", dark: "dracula" } };
	const library = parseLibrary(JSON.parse(JSON.stringify(old)), 2);
	assert.equal(library.active, "dracula");
	assert.equal("pair" in library, false);
});

test("a picture's look is its own, and leaves with it", () => {
	const nord = BUILT_IN.find((each) => each.id === "nord") as Template;
	let library = setLook(addImages(fresh(0), ["a", "b"], 0), nord, { chat: 5, place: "right" });
	assert.deepEqual(lookOf(nord, library.background), { place: "right", chat: 5, home: 28 });
	assert.equal(lookOf(nord, show(library, { source: "image", image: "b" }, 1).background).chat, 14);
	library = removeImage(library, "a");
	assert.deepEqual(library.background.looks, {});
});

test("joining another browser's library adds to this one and changes no choice", () => {
	const here = pick({ ...fresh(0), spent: { nord: 5 } }, "dracula", 0);
	const there = add(addImages({ ...fresh(0), spent: { nord: 7 } }, ["a"], 0), { ...first, id: "x" }, 0);
	const both = mergeLibrary(here, there);
	assert.deepEqual(
		[both.active, both.mine.length, both.background.images, both.background.source, both.spent.nord],
		["dracula", 1, ["a"], "theme", 12],
	);
});
