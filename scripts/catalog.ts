// Checks every theme in catalog/themes and writes the list people's Pis read. `npm run catalog` writes it, with `--check`
// it only says whether the list is up to date.

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseCatalog } from "../catalog.ts";
import { BUILT_IN, hardToRead, parseTemplate } from "../templates.ts";

const folder = join(import.meta.dirname, "../catalog");
const problems: string[] = [];
const names = new Set(BUILT_IN.map((each) => each.name.toLowerCase()));
type Entry = { readonly id?: string; readonly name?: string; readonly added?: string; readonly release?: string };
/** The themes of a folder, each checked; `day` is the field with its date. */
const read = (from: string, day: "added" | "release"): readonly Entry[] =>
	readdirSync(join(folder, from))
		.filter((file) => file.endsWith(".json"))
		.sort()
		.map((file) => {
			const value = JSON.parse(readFileSync(join(folder, from, file), "utf8")) as Entry;
			const template = parseTemplate(value);
			const say = (problem: string) => problems.push(`${from}/${file}: ${problem}`);
			if (value.id !== basename(file, ".json")) say("its id must be the file's name");
			if (!/^\d{4}-\d{2}-\d{2}$/.test(value[day] ?? "")) say(`needs "${day}", as 2026-12-28`);
			if (template === undefined) say("needs a name and eight colors as #rrggbb");
			else {
				const hard = hardToRead(template);
				if (hard.length > 0) say(`hard to read (under 4.5:1): ${hard.join(", ")}`);
				if (names.has(template.name.toLowerCase())) say("its name is taken");
				names.add(template.name.toLowerCase());
			}
			return value;
		});
const themes = read("themes", "added");
const queued = existsSync(join(folder, "queue")) ? read("queue", "release") : [];
const list = {
	format: 1,
	themes: [...themes].sort((a, b) =>
		(a.added ?? "") === (b.added ?? "") ? 0 : (a.added ?? "") < (b.added ?? "") ? 1 : -1,
	),
};
if (problems.length === 0 && parseCatalog(list).length !== themes.length)
	problems.push("the list doesn't read back whole");
const file = join(folder, "catalog.json");
const text = `${JSON.stringify(list, null, "\t")}\n`;
if (process.argv.includes("--check")) {
	let now = "";
	try {
		now = readFileSync(file, "utf8");
	} catch {}
	if (now !== text) problems.push("catalog.json is out of date: run npm run catalog");
} else if (problems.length === 0) writeFileSync(file, text);
for (const each of problems) console.error(each);
if (problems.length > 0) process.exit(1);
console.log(`${themes.length} themes, ${queued.length} queued`);
