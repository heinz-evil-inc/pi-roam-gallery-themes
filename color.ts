// Colours as a picker moves through them: hue (0 to 360), saturation and value (0 to 1), and the hex a template keeps.

export type Hsv = { readonly h: number; readonly s: number; readonly v: number };

export function toHsv(hex: string): Hsv {
	const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255);
	const v = Math.max(r, g, b);
	const span = v - Math.min(r, g, b);
	const turn = span === 0 ? 0 : v === r ? ((g - b) / span + 6) % 6 : v === g ? (b - r) / span + 2 : (r - g) / span + 4;
	return { h: turn * 60, s: v === 0 ? 0 : span / v, v };
}

export function toHex({ h, s, v }: Hsv): string {
	const part = (n: number) => {
		const k = (n + h / 60) % 6;
		return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))))
			.toString(16)
			.padStart(2, "0");
	};
	return `#${part(5)}${part(3)}${part(1)}`;
}

/** What a person typed as a colour: three or six digits, with or without the #. */
export function parseHex(text: string): string | undefined {
	const digits = text.trim().replace(/^#/, "").toLowerCase();
	if (/^[0-9a-f]{6}$/.test(digits)) return `#${digits}`;
	return /^[0-9a-f]{3}$/.test(digits) ? `#${[...digits].map((c) => c + c).join("")}` : undefined;
}
