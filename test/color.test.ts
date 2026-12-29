import assert from "node:assert/strict";
import { test } from "node:test";
import { parseHex, toHex, toHsv } from "../color.ts";
import { BUILT_IN } from "../templates.ts";

test("every theme colour survives the picker's own numbers", () => {
	for (const { colors } of BUILT_IN) for (const each of Object.values(colors)) assert.equal(toHex(toHsv(each)), each);
	for (const each of ["#000000", "#ffffff", "#ff0000", "#00ff00", "#0000ff", "#808080"])
		assert.equal(toHex(toHsv(each)), each);
});

test("typed colours", () => {
	assert.deepEqual(["88C0D0", "#abc", " #123456 ", "#12", "red"].map(parseHex), [
		"#88c0d0",
		"#aabbcc",
		"#123456",
		undefined,
		undefined,
	]);
});
