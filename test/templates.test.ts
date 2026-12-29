import assert from "node:assert/strict";
import { test } from "node:test";
import { BUILT_IN, hardToRead, parseTemplate, variables } from "../templates.ts";
import { fromVsCode, parseJsonc } from "../vscode.ts";

test("every built-in template is readable and survives a file", () => {
	for (const each of BUILT_IN) {
		assert.deepEqual(hardToRead(each), [], each.name);
		assert.deepEqual(parseTemplate(JSON.parse(JSON.stringify(each))), each);
		assert.equal(variables(each)["--semantic-color-background-canvas"], each.colors.base);
	}
});

test("what is no template, or carries more than colours, is refused", () => {
	assert.equal(parseTemplate(null), undefined);
	assert.equal(parseTemplate({ name: "x", colors: {} }), undefined);
	const [first] = BUILT_IN;
	assert.equal(
		parseTemplate({
			...first,
			colors: { ...first?.colors, base: "red; } body { display: none" },
		}),
		undefined,
	);
});

test("a VS Code theme becomes a readable template", () => {
	const made = fromVsCode(
		parseJsonc(`{
			// a comment, and "quotes" // in it
			"name": "Test // Theme", "type": "dark",
			"colors": { "editor.background": "#101820", "editor.foreground": "#fff", "sideBar.background": "#0c1218", "textLink.foreground": "#66ccff80", },
			"tokenColors": [{ "scope": "comment, punctuation", "settings": { "foreground": "#334455" } }, { "scope": ["keyword"], "settings": { "foreground": "#ff8800" } },],
		}`),
	);
	assert.ok(made);
	assert.equal(made.name, "Test // Theme");
	assert.equal(made.colors.base, "#101820");
	assert.equal(made.colors.ink, "#ffffff");
	assert.equal(made.colors.accent, "#ff8800");
	assert.deepEqual(hardToRead(made), []);
	assert.equal(fromVsCode({ colors: {} }), undefined);
});

test("a template of version 0.2 keeps a picture in its scene's place", () => {
	const { art: _art, ...old } = BUILT_IN[0] as (typeof BUILT_IN)[number];
	assert.equal(parseTemplate({ ...old, motif: "train" })?.art, "sea");
});
