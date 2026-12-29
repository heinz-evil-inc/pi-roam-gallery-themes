// The title bar's theme button and its popup: what is on, the gallery, the picture, and the way to the settings.

import { Heading, IconButton } from "@earendil-works/elanor-react";
import { ImageIcon, Popover, SettingsIcon, usePopup } from "@earendil-works/pi-roam/v1/web";
import { cycle, poolOf, setStock, toggle } from "./library.ts";
import styles from "./parts.module.css";
import { Gallery, Now, Palette, Pictures, useSave } from "./parts.tsx";
import { openSettings } from "./settings.tsx";
import { useLibrary } from "./store.ts";

export function Switcher() {
	const popup = usePopup();
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger
				data-gallery-themes-open=""
				render={<IconButton aria-label="Themes" hierarchy="tertiary" semantic="neutral" />}
			>
				<Palette />
			</Popover.Trigger>
			<Popover.Portal>
				<Popover.Positioner align="end" side="bottom" sideOffset={8}>
					<Popover.Popup aria-label="Themes" className={styles.popup} data-gallery-themes-popup="">
						<Panel close={() => popup.onOpenChange(false)} />
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

function Panel({ close }: { readonly close: () => void }) {
	const library = useLibrary();
	const [save, note, say] = useSave();
	const on = library.active !== null;
	const { background } = library;
	return (
		<>
			<div className={styles.top}>
				<Now library={library} />
				<div className={styles.actions}>
					<IconButton
						aria-label="Theme"
						aria-pressed={on}
						className={on ? undefined : styles.off}
						data-theme-power=""
						hierarchy="tertiary"
						onClick={() => save((now) => toggle(now, Date.now()))}
						semantic="neutral"
						title={on ? "Turn off theme" : "Turn on theme"}
					>
						<Power />
					</IconButton>
					<IconButton
						aria-label="Theme settings"
						data-theme-settings=""
						hierarchy="tertiary"
						onClick={() => {
							close();
							openSettings();
						}}
						semantic="neutral"
						title="Theme settings"
					>
						<SettingsIcon />
					</IconButton>
				</div>
			</div>
			<div className={styles.scroll}>
				<Gallery library={library} onTry={close} save={save} />
			</div>
			<section className={styles.group}>
				<div className={styles.top}>
					<Heading level={3} size={6}>
						Background
					</Heading>
					<div className={styles.actions}>
						<IconButton
							aria-label="Cycle backgrounds"
							aria-pressed={background.cycling}
							className={background.cycling ? undefined : styles.off}
							data-theme-cycle=""
							disabled={!background.cycling && poolOf(background).length < 2}
							hierarchy="tertiary"
							onClick={() => save((now) => cycle(now, !now.background.cycling, Date.now()))}
							semantic="neutral"
							title={background.cycling ? "Stop cycling" : "Cycle backgrounds"}
						>
							<Cycle />
						</IconButton>
						<IconButton
							aria-label="Stock artwork"
							aria-pressed={background.stock}
							className={background.stock ? undefined : styles.off}
							data-theme-stock=""
							hierarchy="tertiary"
							onClick={() => save((now) => setStock(now, !now.background.stock))}
							semantic="neutral"
							title={background.stock ? "Hide stock artwork" : "Show stock artwork"}
						>
							<ImageIcon />
						</IconButton>
					</div>
				</div>
				<Pictures library={library} named={false} save={save} say={say} />
			</section>
			{note === "" ? null : <output className={styles.warning}>{note}</output>}
		</>
	);
}

function Power() {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height="20"
			stroke="currentColor"
			strokeLinecap="round"
			strokeWidth="1.8"
			viewBox="0 0 24 24"
			width="20"
		>
			<path d="M12 3.5v8M7 6.6a7.8 7.8 0 1 0 10 0" />
		</svg>
	);
}

function Cycle() {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height="20"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="1.8"
			viewBox="0 0 24 24"
			width="20"
		>
			<path d="M5 11a7.2 7.2 0 0 1 12.6-3.8L19.5 9M19.5 4.5V9H15M19 13a7.2 7.2 0 0 1-12.6 3.8L4.5 15M4.5 19.5V15H9" />
		</svg>
	);
}
