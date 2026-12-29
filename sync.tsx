// Holds the person's library in their Pi for the page's life and hands it to the store.

import { useAction, useHeld } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent } from "react";
import { Mine, PIECE } from "./own.ts";
import { connect, readOnline, receive, useLibrary } from "./store.ts";

const STORED = ["stored"] as const;

export function Sync() {
	const hold = useHeld(Mine, {}, STORED);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const stored = held?.data.stored;
	const plain = held?.plain;
	const { overlap } = useAction(held);
	const call = useEffectEvent(async <T,>(act: Parameters<typeof overlap<T>>[0]): Promise<T> => {
		const answer = await overlap(act);
		if (answer.kind === "failed") throw new Error(answer.error);
		return answer.value;
	});
	useEffect(() => {
		if (plain === undefined) return;
		connect({
			set: (base, value) => call((ctx) => plain.set({ base, value }, ctx)),
			images: () => call((ctx) => plain.images({}, ctx)),
			put: async (image, blob) => {
				const text = await base64(blob);
				const last = Math.max(0, Math.ceil(text.length / PIECE) - 1);
				for (let piece = 0; piece <= last; piece++)
					await call((ctx) =>
						plain.putImage({ image, piece, last, data: text.slice(piece * PIECE, (piece + 1) * PIECE) }, ctx),
					);
			},
			get: async (image) => {
				const pieces: Uint8Array<ArrayBuffer>[] = [];
				for (let piece = 0; ; piece++) {
					const text = await call((ctx) => plain.getImage({ image, piece }, ctx));
					if (text === null) return undefined;
					if (text !== "") pieces.push(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));
					if (text.length < PIECE) return new Blob(pieces, { type: typeOf(pieces[0]) });
				}
			},
			catalog: (ask) => call((ctx) => plain.catalog({ ask }, ctx)),
			drop: async (image) => void (await call((ctx) => plain.dropImage({ image }, ctx))),
		});
		return () => connect(undefined);
	}, [plain]);
	useEffect(() => {
		if (stored !== undefined) receive(stored.revision, stored.value);
	}, [stored]);
	const { online } = useLibrary();
	useEffect(() => {
		if (plain === undefined || stored === undefined || !online) return;
		void readOnline(false);
		const timer = setInterval(() => void readOnline(false), 6 * 3_600_000);
		return () => clearInterval(timer);
	}, [plain, stored === undefined, online]);
	return null;
}

const typeOf = (start: Uint8Array | undefined) =>
	start?.[0] === 0x89 ? "image/png" : start?.[0] === 0xff ? "image/jpeg" : "image/webp";

const base64 = (blob: Blob) =>
	new Promise<string>((done, failed) => {
		const reader = new FileReader();
		reader.onload = () => done(String(reader.result).replace(/^[^,]*,/, ""));
		reader.onerror = () => failed(reader.error);
		reader.readAsDataURL(blob);
	});
