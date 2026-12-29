// Reads the online themes for every page of this Pi: at most once a day, or when somebody asks, and keeps the last list.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { CATALOG_MAX, CATALOG_URL } from "./catalog.ts";

export type Read = {
	readonly value: unknown;
	readonly checked: number;
	readonly failed: boolean;
	readonly there: boolean;
};
const DAY = 86_400_000;
/** Between two asks: a button pressed again and again reads the list once. */
const PAUSE = 30_000;

export function catalogReader(file: () => string) {
	const url = process.env.PI_ROAM_THEME_CATALOG ?? CATALOG_URL;
	let kept: { readonly value: unknown; readonly checked: number } | undefined;
	let failed = false;
	let tried = 0;
	let reading: Promise<void> | undefined;

	const load = async () => {
		if (kept !== undefined) return;
		try {
			const { value, checked } = JSON.parse(await readFile(file(), "utf8")) as { value?: unknown; checked?: unknown };
			kept = { value: value ?? null, checked: typeof checked === "number" ? checked : 0 };
		} catch {
			kept = { value: null, checked: 0 };
		}
	};
	const fetchList = async () => {
		tried = Date.now();
		try {
			const value = await download(url);
			kept = { value, checked: Date.now() };
			failed = false;
			await mkdir(dirname(file()), { recursive: true, mode: 0o700 });
			await writeFile(file(), JSON.stringify(kept), { mode: 0o600 });
		} catch {
			// Away or broken: the list as it was goes on.
			failed = true;
		}
	};
	return async (ask: boolean): Promise<Read> => {
		if (url === "") return { value: null, checked: 0, failed: false, there: false };
		await load();
		const now = Date.now();
		const due = now - (kept?.checked ?? 0) > DAY && now - tried > DAY / 24;
		if (due || (ask && now - tried > PAUSE))
			reading ??= fetchList().finally(() => {
				reading = undefined;
			});
		await reading;
		return { value: kept?.value ?? null, checked: kept?.checked ?? 0, failed, there: true };
	};
}

async function download(url: string): Promise<unknown> {
	const { protocol, hostname } = new URL(url);
	if (protocol !== "https:" && hostname !== "127.0.0.1") throw new Error("the list must be read over https");
	const response = await fetch(url, {
		signal: AbortSignal.timeout(10_000),
		headers: { accept: "application/json" },
		cache: "no-store",
	});
	if (!response.ok || response.body === null) throw new Error(`the list answered ${response.status}`);
	const chunks: Uint8Array[] = [];
	let size = 0;
	for await (const chunk of response.body) {
		size += chunk.length;
		if (size > CATALOG_MAX) throw new Error("the list is too large");
		chunks.push(chunk);
	}
	const value = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { format?: unknown };
	if (value?.format !== 1) throw new Error("the list has another format");
	return value;
}
