// The person's library on this page: what their Pi keeps, with this page's changes on top until the Pi has them. A copy
// stays in the browser, for the first paint and for while the Pi is away; images are kept beside it once seen.

import { useSyncExternalStore } from "react";
import { type Offer, parseCatalog } from "./catalog.ts";
import { type Library, mergeLibrary, parseLibrary, renew } from "./library.ts";

const KEY = "gallery.themes.v1";
/** The Pi's revision this browser's copy is of, and whether it holds changes the Pi lacks; none: never joined. */
const JOINED = "gallery.themes.joined";
type Change = (now: Library) => Library;
export type Remote = {
	readonly set: (base: number, value: Library) => Promise<number | null>;
	readonly images: () => Promise<readonly string[]>;
	readonly put: (image: string, blob: Blob) => Promise<void>;
	readonly get: (image: string) => Promise<Blob | undefined>;
	readonly drop: (image: string) => Promise<void>;
	readonly catalog: (
		ask: boolean,
	) => Promise<{ readonly value: unknown; readonly failed: boolean; readonly there: boolean }>;
};

function read(): Library {
	try {
		return parseLibrary(JSON.parse(localStorage.getItem(KEY) ?? "null"), Date.now());
	} catch {
		return parseLibrary(null, Date.now());
	}
}
function joined(): { readonly revision: number; readonly dirty: boolean } | undefined {
	try {
		const value = JSON.parse(localStorage.getItem(JOINED) ?? "null") as { revision?: unknown; dirty?: unknown } | null;
		return typeof value?.revision === "number" ? { revision: value.revision, dirty: value.dirty === true } : undefined;
	} catch {
		return undefined;
	}
}

let library = read();
/** What the Pi keeps, once it said; and the changes it lacks, the first `sent` of them on their way. */
let kept: { readonly revision: number; readonly library: Library } | undefined;
let waiting: readonly Change[] = [];
let sent = 0;
let remote: Remote | undefined;

function write(): boolean {
	try {
		localStorage.setItem(KEY, JSON.stringify(library));
		if (kept !== undefined)
			localStorage.setItem(JOINED, JSON.stringify({ revision: kept.revision, dirty: waiting.length > 0 }));
		return true;
	} catch {
		return false;
	}
}
write();

/** A theme on trial: shown here and now, and kept nowhere. */
let trying: string | undefined;
const listeners = new Set<() => void>();
const tell = () => {
	for (const each of listeners) each();
};
function subscribe(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}
/** The library as it is now. */
export const current = (): Library => library;
export const useLibrary = () => useSyncExternalStore(subscribe, () => library);
export const useTrying = () => useSyncExternalStore(subscribe, () => trying);
export function tryTheme(id: string | undefined): void {
	trying = id;
	tell();
}
/** The online themes as this page has them. */
export type Online = {
	readonly there: boolean;
	readonly failed: boolean;
	readonly reading: boolean;
	readonly themes: readonly Offer[];
};
let online: Online = { there: false, failed: false, reading: false, themes: [] };
const NONE: readonly Offer[] = [];
export const useOnline = () => useSyncExternalStore(subscribe, () => online);
/** The online themes to offer: none where the person wants none. */
export function useOffers(): readonly Offer[] {
	const { themes } = useOnline();
	return useLibrary().online ? themes : NONE;
}
export async function readOnline(ask: boolean): Promise<void> {
	if (remote === undefined || online.reading || !library.online) return;
	online = { ...online, reading: true };
	tell();
	try {
		const { value, failed, there } = await remote.catalog(ask);
		online = { there, failed, reading: false, themes: parseCatalog(value) };
	} catch {
		online = { ...online, failed: true, reading: false };
	}
	const { themes } = online;
	if (renew(library, themes) !== library) change((now) => renew(now, themes));
	else tell();
}

/** Makes a change here at once and in the Pi after; false where neither this browser nor the Pi can keep it. */
export function change(next: Change): boolean {
	library = next(library);
	waiting = [...waiting, next];
	const written = write();
	tell();
	void send();
	return written || remote !== undefined;
}

async function send(): Promise<void> {
	if (sent > 0 || waiting.length === 0 || kept === undefined || remote === undefined) return;
	const from = kept;
	sent = waiting.length;
	const value = waiting.reduce((now, each) => each(now), from.library);
	try {
		const revision = await remote.set(from.revision, value);
		// Refused, another page wrote first: what it wrote comes on its own, and these changes go on top of it.
		if (revision !== null) {
			waiting = waiting.slice(sent);
			if (kept.revision < revision) kept = { revision, library: value };
		}
	} catch {
		// The Pi is away or refused: tried again when it next says something, or at the next change.
		sent = 0;
		return;
	}
	sent = 0;
	settle();
	if (waiting.length > 0 && kept.revision !== from.revision) void send();
}

function settle(): void {
	if (kept === undefined) return;
	library = waiting.reduce((now, each) => each(now), kept.library);
	write();
	tell();
}

/** What the Pi says it keeps: revision 0 is nothing yet. */
export function receive(revision: number, value: unknown): void {
	if (kept !== undefined && revision <= kept.revision) {
		void send();
		return;
	}
	if (kept === undefined) {
		const before = joined();
		const mine = library;
		// This browser's copy goes whole where nobody wrote since; one that never joined, or fell behind, is added.
		if (revision === 0 || (before?.dirty === true && before.revision === revision)) waiting = [() => mine];
		else if (before === undefined || before.dirty) waiting = [(now) => mergeLibrary(now, mine)];
	}
	const first = kept === undefined;
	kept = { revision, library: parseLibrary(value, Date.now()) };
	settle();
	if (first && remote !== undefined) void share(remote);
	void send();
}

/** The way to the Pi, for as long as the page has one. */
export function connect(next: Remote | undefined): void {
	remote = next;
	if (next === undefined) return;
	void send();
	void share(next);
}

let sharing: Promise<void> | undefined;
/** Gives the Pi the images only this browser has; asked again meanwhile, it goes on with the one under way. */
function share(to: Remote): Promise<void> {
	sharing ??= give(to).finally(() => {
		sharing = undefined;
	});
	return sharing;
}
async function give(to: Remote): Promise<void> {
	let there: ReadonlySet<string>;
	try {
		there = new Set(await to.images());
	} catch {
		// Tried again at the next connection.
		return;
	}
	for (const image of library.background.images) {
		if (there.has(image)) continue;
		// One that can't be read or sent leaves the others their turn.
		try {
			const blob = await local("readonly", (store) => store.get(image) as IDBRequest<Blob | undefined>);
			if (blob !== undefined) await to.put(image, blob);
		} catch (error) {
			console.warn("gallery-themes: an image was not given to the Pi", image, error);
		}
	}
}

function local<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	return new Promise((done, failed) => {
		const opening = indexedDB.open("gallery.themes", 1);
		opening.onupgradeneeded = () => opening.result.createObjectStore("images");
		opening.onerror = () => failed(opening.error);
		opening.onsuccess = () => {
			const db = opening.result;
			const transaction = db.transaction("images", mode);
			const request = act(transaction.objectStore("images"));
			transaction.oncomplete = () => {
				db.close();
				done(request.result);
			};
			transaction.onerror = transaction.onabort = () => {
				db.close();
				failed(transaction.error);
			};
		};
	});
}
const keepHere = (image: string, blob: Blob) => local("readwrite", (store) => store.put(blob, image)).catch(() => {});

/** An image, from this browser or else from the Pi. */
export async function readImage(image: string): Promise<Blob | undefined> {
	const here = await local("readonly", (store) => store.get(image) as IDBRequest<Blob | undefined>).catch(
		() => undefined,
	);
	if (here !== undefined) return here;
	const blob = await remote?.get(image);
	if (blob !== undefined) await keepHere(image, blob);
	return blob;
}
export async function dropImage(image: string): Promise<void> {
	await local("readwrite", (store) => store.delete(image)).catch(() => {});
	await remote?.drop(image);
}

/** Keeps a picture, no larger than a screen needs, here and in the Pi; answers its key. */
export async function keepImage(file: Blob): Promise<string> {
	const picture = await createImageBitmap(file);
	const scale = Math.min(1, 2560 / Math.max(picture.width, picture.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(picture.width * scale));
	canvas.height = Math.max(1, Math.round(picture.height * scale));
	const context = canvas.getContext("2d", { willReadFrequently: true });
	context?.drawImage(picture, 0, 0, canvas.width, canvas.height);
	picture.close();
	const as = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.88));
	let blob = await as("image/webp");
	// Safari writes no WebP and answers a PNG, many times the size: only a picture with see-through parts needs one.
	if (blob !== null && blob.type !== "image/webp" && context !== null) {
		const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
		let solid = true;
		for (let at = 3; at < data.length && solid; at += 4) solid = data[at] === 255;
		if (solid) blob = await as("image/jpeg");
	}
	if (blob === null) throw new Error("This picture could not be read.");
	const image = crypto.randomUUID();
	await keepHere(image, blob);
	await remote?.put(image, blob);
	return image;
}
