// The pictures: public-domain works from the Art Institute of Chicago (CC0), each as a background and a thumbnail.

import lilies from "./art/lilies.webp?url";
import liliesSmall from "./art/lilies-small.webp?url";
import nocturne from "./art/nocturne.webp?url";
import nocturneSmall from "./art/nocturne-small.webp?url";
import sea from "./art/sea.webp?url";
import seaSmall from "./art/sea-small.webp?url";
import storm from "./art/storm.webp?url";
import stormSmall from "./art/storm-small.webp?url";
import wave from "./art/wave.webp?url";
import waveSmall from "./art/wave-small.webp?url";
import wheat from "./art/wheat.webp?url";
import wheatSmall from "./art/wheat-small.webp?url";
import type { Art } from "./templates.ts";

const FILES = {
	wave: [wave, waveSmall],
	storm: [storm, stormSmall],
	lilies: [lilies, liliesSmall],
	wheat: [wheat, wheatSmall],
	nocturne: [nocturne, nocturneSmall],
	sea: [sea, seaSmall],
} as const;
export const artUrl = (art: Art | undefined, size: "full" | "small"): string | undefined =>
	art === undefined || art === "none" ? undefined : `url("${FILES[art][size === "full" ? 0 : 1]}")`;

export const ART_NAMES: Readonly<Record<Art, readonly [string, string]>> = {
	wave: ["The Great Wave", "Katsushika Hokusai, 1830/33"],
	storm: ["Summit Shower", "Katsushika Hokusai, c. 1830/33"],
	lilies: ["Water Lily Pond", "Claude Monet, 1917–19"],
	wheat: ["Stacks of Wheat", "Claude Monet, 1890–91"],
	nocturne: ["Nocturne", "James McNeill Whistler, 1872"],
	sea: ["Wave at Sète", "Gustave Le Gray, 1857"],
	none: ["Plain", ""],
};
