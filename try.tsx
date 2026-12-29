// Trying themes on the page as it is: a bar over it goes through them, and one is kept or none.

import { IconButton } from "@earendil-works/elanor-react";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useRef } from "react";
import { createPortal } from "react-dom";
import { type Library, offered, pick, take } from "./library.ts";
import { change, tryTheme, useOffers } from "./store.ts";
import type { Template } from "./templates.ts";
import styles from "./try.module.css";

export function TryBar({ library, template }: { readonly library: Library; readonly template: Template }) {
	const bar = useRef<HTMLDivElement>(null);
	const all = offered(library, useOffers());
	const step = (by: number) => tryTheme(all[(all.indexOf(template) + by + all.length) % all.length]?.id);
	const keep = () => {
		change((now) => pick(take(now, template), template.id, Date.now()));
		tryTheme(undefined);
	};
	const press = useEffectEvent((event: KeyboardEvent) => {
		const target = event.target instanceof HTMLElement ? event.target : undefined;
		// What is typed elsewhere stays typed; a button that has the keyboard takes its own Enter.
		if (target?.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
		if (event.key === "Enter" && target?.closest("button, a")) return;
		const act = {
			ArrowLeft: () => step(-1),
			ArrowRight: () => step(1),
			Enter: keep,
			Escape: () => tryTheme(undefined),
		}[event.key];
		if (act === undefined) return;
		event.preventDefault();
		event.stopPropagation();
		act();
	});
	useEffect(() => {
		const listen = (event: KeyboardEvent) => press(event);
		window.addEventListener("keydown", listen, true);
		// After the menu or the settings it was opened from gave the keyboard back.
		const timer = setTimeout(() => bar.current?.focus({ preventScroll: true }), 250);
		return () => {
			window.removeEventListener("keydown", listen, true);
			clearTimeout(timer);
		};
	}, []);
	return createPortal(
		<div
			aria-label="Trying a theme"
			className={styles.bar}
			data-theme-try={template.id}
			ref={bar}
			role="toolbar"
			tabIndex={-1}
		>
			<IconButton
				aria-label="Previous theme"
				data-try-previous=""
				hierarchy="tertiary"
				onClick={() => step(-1)}
				semantic="neutral"
			>
				<ChevronLeftIcon />
			</IconButton>
			<strong aria-live="polite">{template.name}</strong>
			<IconButton
				aria-label="Next theme"
				data-try-next=""
				hierarchy="tertiary"
				onClick={() => step(1)}
				semantic="neutral"
			>
				<ChevronRightIcon />
			</IconButton>
			<IconButton
				aria-label="Keep this theme"
				className={styles.keep}
				data-try-keep=""
				hierarchy="primary"
				onClick={keep}
				title="Keep (Enter)"
			>
				<CheckIcon />
			</IconButton>
			<IconButton
				aria-label="Cancel"
				data-try-cancel=""
				hierarchy="tertiary"
				onClick={() => tryTheme(undefined)}
				semantic="neutral"
				title="Cancel (Escape)"
			>
				<CloseIcon />
			</IconButton>
		</div>,
		document.body,
	);
}
