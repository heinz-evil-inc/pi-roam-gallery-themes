// Moves the queued themes whose day has come into the catalog. A queued theme is a theme file with `release`, the day it
// goes out; it goes out as added on the day it really does. `--today=2026-12-31` plays another day.

import { readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const folder = join(import.meta.dirname, "../catalog");
const today =
	process.argv.find((each) => each.startsWith("--today="))?.slice(8) ?? new Date().toISOString().slice(0, 10);
const out: string[] = [];
for (const file of readdirSync(join(folder, "queue"))
	.filter((each) => each.endsWith(".json"))
	.sort()) {
	const { release, ...theme } = JSON.parse(readFileSync(join(folder, "queue", file), "utf8")) as {
		release: string;
		name: string;
	};
	if (release > today) continue;
	writeFileSync(join(folder, "themes", file), `${JSON.stringify({ ...theme, added: today }, null, "\t")}\n`, {
		flag: "wx",
	});
	unlinkSync(join(folder, "queue", file));
	out.push(theme.name);
}
console.log(out.join(", "));
