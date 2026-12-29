// What the title bar's popup and the settings section share: the theme's preview and card, the gallery, the pictures.

import { Heading, IconButton, Text } from "@earendil-works/elanor-react";
import { RefreshIcon, SearchField } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ART_NAMES, artUrl } from "./art.ts";
import { isNew } from "./catalog.ts";
import {
	activeOf,
	addImages,
	artOf,
	type Background,
	duration,
	type Library,
	lastOf,
	offered,
	pick,
	removeImage,
	type Source,
	search,
	show,
	sourcesOf,
	stretch,
	take,
} from "./library.ts";
import styles from "./parts.module.css";
import {
	change,
	dropImage,
	keepImage,
	readImage,
	readOnline,
	tryTheme,
	useLibrary,
	useOffers,
	useOnline,
} from "./store.ts";
import { BUILT_IN, type Template } from "./templates.ts";

export function Palette() {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height="20"
			stroke="currentColor"
			strokeWidth="1.8"
			viewBox="0 0 24 24"
			width="20"
		>
			<path d="M12 3a9 9 0 1 0 0 18c1.6 0 2-1.1 1.4-2.2-.7-1.4.1-2.8 1.8-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10Z" />
			<g fill="currentColor" stroke="none">
				<circle cx="7.5" cy="12" r="1.4" />
				<circle cx="9.5" cy="7.8" r="1.4" />
				<circle cx="14.5" cy="7.5" r="1.4" />
				<circle cx="17.5" cy="11" r="1.4" />
			</g>
		</svg>
	);
}

/** The person's image as a CSS image, for as long as it is drawn. */
export function useImage(key: string | undefined): string | undefined {
	const [shown, setShown] = useState<{ readonly key: string; readonly url: string }>();
	useEffect(() => {
		if (key === undefined) return;
		let made: string | undefined;
		let gone = false;
		readImage(key).then(
			(blob) => {
				if (gone || blob === undefined) return;
				made = URL.createObjectURL(blob);
				setShown({ key, url: `url("${made}")` });
			},
			() => {},
		);
		return () => {
			gone = true;
			if (made !== undefined) URL.revokeObjectURL(made);
		};
	}, [key]);
	return shown !== undefined && shown.key === key ? shown.url : undefined;
}

/** The time, again every half minute. */
export function useNow(): number {
	const [now, setNow] = useState(Date.now);
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 30_000);
		return () => clearInterval(timer);
	}, []);
	return now;
}

export type Save = (next: (now: Library) => Library) => void;
export function useSave(): readonly [Save, string, (note: string) => void] {
	const [note, setNote] = useState("");
	const full = "This browser is out of space, so the change lasts only until you reload.";
	return [(next) => setNote(change(next) ? "" : full), note, setNote];
}

/** The theme that is on, and since when. */
export function Now({ library }: { readonly library: Library }) {
	const now = useNow();
	const active = activeOf(library);
	return (
		<div className={styles.now} data-theme-now="">
			<Heading level={2} size={5}>
				{lastOf(library).name}
			</Heading>
			<Text className={styles.quiet} data-theme-stretch="">
				{active === undefined ? "Off" : `On for ${duration(stretch(library, now))}`}
			</Text>
		</div>
	);
}

/** A few lines of a page in a theme's colours, over the picture it would have. */
export function Preview({
	template,
	background,
	image,
}: {
	readonly template: Template;
	readonly background: Background;
	readonly image: string | undefined;
}) {
	const { colors: c } = template;
	const picture = background.source === "image" ? image : artUrl(artOf(template, background), "small");
	return (
		<span aria-hidden="true" className={styles.preview} style={{ backgroundColor: c.base }}>
			<span className={styles.picture} style={{ backgroundImage: picture }} />
			<span className={styles.side} style={{ background: c.side }} />
			<span className={styles.lines}>
				<i style={{ background: c.ink, width: "58%" }} />
				<i style={{ background: c.muted, width: "78%" }} />
				<i style={{ background: c.second, width: "36%" }} />
				<i style={{ background: c.accent, width: "22%" }} />
			</span>
		</span>
	);
}

function Cards({
	templates,
	library,
	onPick,
	onTry,
	on,
}: {
	readonly templates: readonly Template[];
	readonly library: Library;
	readonly onPick: (template: Template) => void;
	readonly onTry?: (template: Template) => void;
	/** The ones shown as chosen, if any may be. */
	readonly on?: readonly (string | null)[];
}) {
	const image = useImage(library.background.source === "image" ? library.background.image : undefined);
	const now = useNow();
	const news = new Set(
		useOffers()
			.filter((each) => isNew(each, now))
			.map(({ id }) => id),
	);
	return (
		<div className={styles.grid}>
			{templates.map((each) => (
				<div className={styles.tile} key={each.id}>
					<button
						aria-pressed={on === undefined ? undefined : on.includes(each.id)}
						className={styles.card}
						data-template={each.id}
						onClick={() => onPick(each)}
						type="button"
					>
						<Preview background={library.background} image={image} template={each} />
						<span className={styles.name}>
							<span className={styles.title}>{each.name}</span>
							{news.has(each.id) ? (
								<span className={styles.new} data-new="">
									New
								</span>
							) : null}
						</span>
					</button>
					{onTry === undefined ? null : (
						<button
							aria-label={`Try ${each.name}`}
							className={`${styles.remove} ${styles.try}`}
							data-try={each.id}
							onClick={() => onTry(each)}
							title="Try it on"
							type="button"
						>
							<Eye />
						</button>
					)}
				</div>
			))}
		</div>
	);
}

const glyph = (d: string, size = 14) => (
	<svg
		aria-hidden="true"
		fill="none"
		height={size}
		stroke="currentColor"
		strokeLinecap="round"
		strokeLinejoin="round"
		strokeWidth="2"
		viewBox="0 0 24 24"
		width={size}
	>
		<path d={d} />
	</svg>
);
const Eye = () =>
	glyph(
		"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z",
	);
/** Every theme as a picture, found by name or style; the last three used come first. */
export function Gallery({
	library,
	save,
	onTry,
}: {
	readonly library: Library;
	readonly save: Save;
	readonly onTry: () => void;
}) {
	const on = library.active === null ? [] : [library.active];
	const start = ({ id }: Template) => {
		onTry();
		tryTheme(id);
	};
	const [query, setQuery] = useState("");
	const online = useOffers();
	const all = offered(library, online);
	const found = search(all, query);
	const looking = query.trim() !== "";
	const turnOn = (template: Template) => save((now) => pick(take(now, template), template.id, Date.now()));
	const recent = library.recent
		.filter((id) => id !== lastOf(library).id)
		.map((id) => all.find((each) => each.id === id))
		.filter((each) => each !== undefined)
		.slice(0, 3);
	return (
		<>
			<div className={styles.search} data-theme-search="">
				<SearchField autoFocus={false} onChange={setQuery} placeholder="Search themes" value={query} />
			</div>
			{looking || recent.length === 0 ? null : (
				<section className={styles.group} data-theme-recent="">
					<Heading level={3} size={6}>
						Recent
					</Heading>
					<Cards library={library} on={on} onPick={turnOn} onTry={start} templates={recent} />
				</section>
			)}
			<section className={styles.group} data-theme-all="">
				{looking ? null : (
					<Heading level={3} size={6}>
						All themes
					</Heading>
				)}
				{found.length === 0 ? (
					<Text className={styles.quiet}>No themes found</Text>
				) : (
					<Cards library={library} on={on} onPick={turnOn} onTry={start} templates={found} />
				)}
			</section>
		</>
	);
}

/** Every theme to choose one from, none of them chosen. */
export function ThemePicker({
	library,
	onPick,
}: {
	readonly library: Library;
	readonly onPick: (template: Template) => void;
}) {
	const [query, setQuery] = useState("");
	const found = search(offered(library, useOffers()), query);
	return (
		<div className={styles.group} data-theme-picker="">
			<div className={styles.search}>
				<SearchField autoFocus={false} onChange={setQuery} placeholder="Search themes" value={query} />
			</div>
			{found.length === 0 ? (
				<Text className={styles.quiet}>No themes found</Text>
			) : (
				<Cards library={library} onPick={onPick} templates={found} />
			)}
		</div>
	);
}

/** Reads the online themes again. */
export function Refresh() {
	const { there, failed, reading } = useOnline();
	const { online } = useLibrary();
	if (!there || !online) return null;
	const says = reading
		? "Looking for new themes"
		: failed
			? "Couldn't reach the online themes. Try again"
			: "Look for new themes";
	return (
		<IconButton
			aria-label={says}
			className={reading ? styles.off : undefined}
			data-theme-refresh=""
			disabled={reading}
			hierarchy="tertiary"
			onClick={() => void readOnline(true)}
			semantic={failed ? "negative" : "neutral"}
			title={says}
		>
			<RefreshIcon />
		</IconButton>
	);
}

export const nameOf = (source: Source): string =>
	source === "theme" ? "Match theme" : source === "image" ? "Your image" : ART_NAMES[source][0];

/** A tile of the pictures: a press shows it behind every theme. */
function Tile({
	label,
	on,
	named,
	picture,
	color,
	mark,
	data,
	onPick,
	onRemove,
}: {
	readonly label: string;
	readonly on: boolean;
	readonly named: boolean;
	readonly picture?: string | undefined;
	readonly color?: string;
	readonly mark?: ReactNode;
	readonly data: string;
	readonly onPick: () => void;
	readonly onRemove?: () => void;
}) {
	return (
		<div className={styles.tile}>
			<button
				aria-label={label}
				aria-pressed={on}
				className={styles.card}
				data-background={data}
				onClick={onPick}
				title={label}
				type="button"
			>
				<span aria-hidden="true" className={styles.thumb} style={{ backgroundColor: color, backgroundImage: picture }}>
					{mark}
				</span>
				{named ? <span className={styles.name}>{label}</span> : null}
			</button>
			{onRemove === undefined ? null : (
				<button
					aria-label={`Remove ${label.toLowerCase()}`}
					className={styles.remove}
					data-remove-image=""
					onClick={onRemove}
					title="Remove"
					type="button"
				>
					<svg
						aria-hidden="true"
						height="10"
						stroke="currentColor"
						strokeLinecap="round"
						strokeWidth="1.6"
						viewBox="0 0 10 10"
						width="10"
					>
						<path d="M2 2l6 6M8 2l-6 6" />
					</svg>
				</button>
			)}
		</div>
	);
}

function OwnTile({
	image,
	at,
	library,
	save,
	named,
}: {
	readonly image: string;
	readonly at: number;
	readonly library: Library;
	readonly save: Save;
	readonly named: boolean;
}) {
	const { background } = library;
	return (
		<Tile
			data="image"
			label={background.images.length === 1 ? "Your image" : `Your image ${background.images.length - at}`}
			named={named}
			on={background.source === "image" && background.image === image}
			onPick={() => save((now) => show(now, { source: "image", image }, Date.now()))}
			onRemove={() => {
				save((now) => removeImage(now, image));
				void dropImage(image).catch(() => {});
			}}
			picture={useImage(image)}
		/>
	);
}

/** The one picture behind every theme: what each theme brings, add one, the person's own, the latest first, the art. */
export function Pictures({
	library,
	save,
	say,
	named,
}: {
	readonly library: Library;
	readonly save: Save;
	readonly say: (note: string) => void;
	readonly named: boolean;
}) {
	const file = useRef<HTMLInputElement>(null);
	const strip = useRef<HTMLDivElement>(null);
	const { background } = library;
	const template = activeOf(library) ?? (BUILT_IN[0] as Template);
	const upload = async (picked: readonly File[]) => {
		const kept: string[] = [];
		let failed = 0;
		for (const each of picked)
			try {
				kept.push(await keepImage(each));
			} catch {
				failed++;
			}
		save((now) => addImages(now, kept, Date.now()));
		strip.current?.scrollTo({ left: 0 });
		if (failed > 0) say("Some pictures couldn't be used. Try PNG, JPEG or WebP.");
	};
	const stock = (source: Exclude<Source, "image">) => (
		<Tile
			color={template.colors.base}
			data={source}
			key={source}
			label={nameOf(source)}
			mark={source === "theme" ? <span className={styles.auto}>Auto</span> : undefined}
			named={named}
			on={background.source === source}
			onPick={() => save((now) => show(now, { source }, Date.now()))}
			picture={artUrl(artOf(template, { ...background, source }), "small")}
		/>
	);
	return (
		<>
			<div className={named ? styles.grid : styles.strip} data-theme-pictures="" ref={strip}>
				{sourcesOf(background).slice(0, 1).map(stock)}
				<Tile
					data="add"
					label="Add image"
					mark={
						<svg
							aria-hidden="true"
							height="18"
							stroke="currentColor"
							strokeLinecap="round"
							strokeWidth="1.8"
							viewBox="0 0 18 18"
							width="18"
						>
							<path d="M9 3v12M3 9h12" />
						</svg>
					}
					named={named}
					on={false}
					onPick={() => file.current?.click()}
				/>
				{background.images.map((image, at) => (
					<OwnTile at={at} image={image} key={image} library={library} named={named} save={save} />
				))}
				{sourcesOf(background).slice(1).map(stock)}
			</div>
			<input
				accept="image/png,image/jpeg,image/webp"
				aria-label="Background images"
				className={styles.hidden}
				data-background-file=""
				multiple
				onChange={(event) => {
					void upload([...(event.currentTarget.files ?? [])]);
					event.currentTarget.value = "";
				}}
				ref={file}
				type="file"
			/>
		</>
	);
}
