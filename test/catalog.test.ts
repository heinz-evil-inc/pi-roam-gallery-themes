import assert from "node:assert/strict";
import { test } from "node:test";
import { isNew, type Offer, parseCatalog } from "../catalog.ts";
import { fresh, offered, parseLibrary, pick, renew, take } from "../library.ts";
import { BUILT_IN } from "../templates.ts";

const { colors } = BUILT_IN[0] as (typeof BUILT_IN)[number];
const entry = (id: string, more: object = {}) => ({
	id,
	name: id,
	scheme: "dark",
	colors,
	added: "2026-12-01",
	...more,
});

test("the list gives whole themes only, newest first, and never one that passes for another", () => {
	const list = parseCatalog({
		format: 1,
		themes: [
			entry("old"),
			entry("new", { added: "2026-12-20", script: "alert(1)" }),
			entry("nord"),
			entry("Bad Id"),
			entry("cut", { colors: {} }),
			entry("css", { colors: { ...colors, base: "red;}" } }),
			null,
			7,
			entry("old", { name: "twice" }),
		],
	});
	assert.deepEqual(
		list.map(({ id }) => id),
		["c/new", "c/nord", "c/old"],
	);
	assert.equal("script" in (list[0] as Offer), false);
	assert.deepEqual(
		[parseCatalog({ format: 2, themes: [entry("a")] }), parseCatalog("x"), parseCatalog(null)],
		[[], [], []],
	);
	const now = Date.parse("2026-12-28");
	assert.deepEqual(
		list.map((each) => isNew(each, now)),
		[true, false, false],
	);
});

test("a theme from the list stays when the list drops it, and takes the list's fixes", () => {
	const [theme] = parseCatalog({ format: 1, themes: [entry("harbor")] }) as [Offer];
	const library = pick(take(fresh(0), theme), theme.id, 1);
	const kept = parseLibrary(JSON.parse(JSON.stringify(library)), 2);
	assert.equal(kept.active, "c/harbor");
	assert.equal(offered(kept, []).filter(({ id }) => id === "c/harbor").length, 1);
	assert.equal(offered(kept, [theme]).filter(({ id }) => id === "c/harbor").length, 1);
	assert.equal(renew(kept, [theme]), kept);
	assert.equal(renew(kept, []), kept);
	assert.equal(renew(kept, [{ ...theme, name: "Harbour" }]).taken[0]?.name, "Harbour");
	assert.equal(take(kept, theme), kept);
});
