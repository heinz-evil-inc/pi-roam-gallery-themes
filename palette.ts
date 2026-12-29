// A theme from a picture: its main hue for the page, its most vivid ones for what stands out.

import { toHex } from "./color.ts";
import { type Art, legible, type Template } from "./templates.ts";

const BINS = 24;
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** `data` as a canvas gives it: red, green, blue and opacity, 0 to 255 each. */
export function fromPixels(
	data: ArrayLike<number>,
	{ id, name, art }: { readonly id: string; readonly name: string; readonly art: Art },
): Template {
	const much = new Array<number>(BINS).fill(0);
	const vivid = new Array<number>(BINS).fill(0);
	let light = 0;
	let seen = 0;
	for (let at = 0; at + 3 < data.length; at += 4) {
		if ((data[at + 3] ?? 0) < 128) continue;
		const [r = 0, g = 0, b = 0] = [data[at], data[at + 1], data[at + 2]].map((each) => (each ?? 0) / 255);
		const v = Math.max(r, g, b);
		const span = v - Math.min(r, g, b);
		seen++;
		light += 0.2126 * r + 0.7152 * g + 0.0722 * b;
		if (span < 0.04) continue;
		const turn = v === r ? ((g - b) / span + 6) % 6 : v === g ? (b - r) / span + 2 : (r - g) / span + 4;
		const bin = Math.floor((turn / 6) * BINS) % BINS;
		much[bin] = (much[bin] ?? 0) + span;
		vivid[bin] = (vivid[bin] ?? 0) + span * span * v;
	}
	const hueOf = (bin: number) => ((bin + 0.5) / BINS) * 360;
	/** The bin with the most of `by`, far enough from the hues taken; undefined where the picture has none. */
	const best = (by: readonly number[], taken: readonly number[], far: number): number | undefined => {
		let found: number | undefined;
		let most = 0;
		by.forEach((weight, bin) => {
			if (weight > most && taken.every((hue) => apart(hue, hueOf(bin)) >= far)) {
				most = weight;
				found = hueOf(bin);
			}
		});
		return found;
	};
	const page = best(much, [], 0);
	const base = page ?? 220;
	const accent = best(vivid, [], 0) ?? 210;
	const second = best(vivid, [accent], 60) ?? (accent + 150) % 360;
	const gold = best(vivid, [accent, second], 40) ?? (accent + 75) % 360;
	const tint = page === undefined ? 0 : 1;
	const at = (h: number, s: number, v: number) => toHex({ h, s, v });
	const bright = seen > 0 && light / seen > 0.58;
	return legible({
		id,
		name: name.slice(0, 40),
		scheme: bright ? "light" : "dark",
		art,
		colors: bright
			? {
					base: at(base, 0.04 * tint, 0.985),
					panel: at(base, 0.09 * tint, 0.945),
					side: at(base, 0.07 * tint, 0.965),
					ink: at(base, 0.45 * tint, 0.2),
					muted: at(base, 0.28 * tint, 0.42),
					accent: at(accent, 0.78, 0.6),
					second: at(second, 0.75, 0.5),
					gold: at(gold, 0.8, 0.5),
				}
			: {
					base: at(base, 0.34 * tint, 0.15),
					panel: at(base, 0.32 * tint, 0.23),
					side: at(base, 0.36 * tint, 0.115),
					ink: at(base, 0.05 * tint, 0.95),
					muted: at(base, 0.14 * tint, 0.72),
					accent: at(accent, 0.55, 0.96),
					second: at(second, 0.46, 0.92),
					gold: at(gold, 0.46, 0.93),
				},
	});
}
