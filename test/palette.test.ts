import assert from "node:assert/strict";
import { test } from "node:test";
import { fromPixels } from "../palette.ts";
import { hardToRead, parseTemplate } from "../templates.ts";

const fill = (...colors: readonly (readonly [number, number, number])[]) =>
	colors.flatMap((each) => Array.from({ length: 50 }, () => [...each, 255]).flat());

test("a theme from a picture is readable, whatever the picture", () => {
	for (const [pixels, scheme] of [
		[fill([20, 30, 70], [230, 120, 40]), "dark"],
		[fill([250, 245, 235], [200, 60, 60]), "light"],
		[fill([128, 128, 128]), "dark"],
		[fill([255, 255, 255]), "light"],
		[fill([0, 0, 0]), "dark"],
		[[], "dark"],
	] as const) {
		const made = fromPixels(pixels, { id: "x", name: "X", art: "none" });
		assert.equal(made.scheme, scheme);
		assert.deepEqual(hardToRead(made), []);
		assert.deepEqual(parseTemplate(JSON.parse(JSON.stringify(made))), made);
	}
});
