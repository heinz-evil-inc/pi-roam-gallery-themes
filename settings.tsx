// Themes in the person's settings, one thing at a time: the gallery, the background, a theme of one's own, the time.

import { Heading, IconButton, SegmentedControl, Switch, Text } from "@earendil-works/elanor-react";
import { ArrowBackIcon, DeleteIcon, DownloadIcon, UploadFileIcon } from "@earendil-works/pi-roam/v1/web";
import { MeModalRoute } from "@earendil-works/pi-roam/v1/web/chrome";
import { closeModalRoute, openModalRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useRef, useState } from "react";
import { ART_NAMES, artUrl } from "./art.ts";
import {
	add,
	artOf,
	type Chosen,
	chosenOf,
	copyOf,
	customize,
	cycle,
	duration,
	type Library,
	type Look,
	lastOf,
	lookOf,
	PACES,
	pick,
	poolOf,
	remove,
	type Side,
	setLook,
	setStock,
	take,
	usage,
} from "./library.ts";
import { fromPixels } from "./palette.ts";
import styles from "./parts.module.css";
import {
	Gallery,
	Now,
	Pictures,
	Preview,
	Refresh,
	type Save,
	ThemePicker,
	useImage,
	useNow,
	useSave,
} from "./parts.tsx";
import { SECTION } from "./plugin.ts";
import { readImage, useLibrary, useOnline } from "./store.ts";
import { Swatch } from "./swatch.tsx";
import {
	ARTS,
	type Art,
	COLORS,
	type ColorName,
	hardToRead,
	legible,
	type Place,
	parseTemplate,
	type Template,
} from "./templates.ts";
import { fromVsCode, parseJsonc } from "./vscode.ts";

export const openSettings = () => openModalRoute(MeModalRoute, [SECTION]);

const VIEWS = { gallery: "Gallery", background: "Background", customize: "Customize", usage: "Usage" } as const;
type View = keyof typeof VIEWS;
const COLOR_LABELS: Readonly<Record<ColorName, string>> = {
	base: "Page",
	panel: "Panels",
	side: "Sidebar",
	ink: "Text",
	muted: "Soft text",
	accent: "Buttons",
	second: "Links",
	gold: "Highlights",
};

export function ThemesSection() {
	const library = useLibrary();
	const [view, setView] = useState<View>("gallery");
	const [chosen, setChosen] = useState<Chosen>();
	const [save, note, say] = useSave();
	const template = chosen === undefined ? undefined : chosenOf(library, chosen);
	const choose = (id: string) => setChosen({ id, copy: crypto.randomUUID() });
	return (
		<div className={styles.section} data-themes-section="">
			{view !== "customize" ? (
				<Now library={library} />
			) : (
				<div className={styles.chosen} data-customizing={template?.id ?? ""}>
					{template === undefined ? null : (
						<IconButton
							aria-label="Choose another theme"
							data-choose-another=""
							hierarchy="tertiary"
							onClick={() => setChosen(undefined)}
							semantic="neutral"
							title="Choose another theme"
						>
							<ArrowBackIcon />
						</IconButton>
					)}
					<Heading level={2} size={5}>
						{template?.name ?? "Choose a theme"}
					</Heading>
				</div>
			)}
			<div className={styles.bar}>
				<SegmentedControl.Root<View>
					aria-label="Themes"
					className={styles.tabs}
					onValueChange={([next]) => {
						// The tab that is open, pressed again, starts over.
						setChosen(undefined);
						if (next !== undefined) setView(next);
					}}
					value={[view]}
				>
					{(Object.keys(VIEWS) as View[]).map((each) => (
						<SegmentedControl.Item data-themes-view={each} key={each} value={each}>
							{VIEWS[each]}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
				{view === "gallery" ? <Refresh /> : null}
				{view === "customize" ? (
					<Actions
						choose={choose}
						library={library}
						onDeleted={() => setChosen(undefined)}
						save={save}
						say={say}
						template={template}
					/>
				) : null}
			</div>
			{note === "" ? null : <output className={styles.warning}>{note}</output>}
			{view === "gallery" ? <Gallery library={library} onTry={closeModalRoute} save={save} /> : null}
			{view === "gallery" ? <OnlineThemes library={library} save={save} /> : null}
			{view === "background" ? <BackgroundView library={library} save={save} say={say} /> : null}
			{view !== "customize" ? null : template === undefined || chosen === undefined ? (
				<ThemePicker
					library={library}
					onPick={(picked) => {
						save((now) => take(now, picked));
						choose(picked.id);
					}}
				/>
			) : (
				<Customize edit={(change) => save((now) => customize(now, chosen, change, Date.now()))} template={template} />
			)}
			{view === "customize" ? <ButtonPlace library={library} save={save} /> : null}
			{view === "usage" ? <Usage library={library} save={save} /> : null}
		</div>
	);
}

/** Whether to read the online themes, where there are any. */
function OnlineThemes({ library, save }: Omit<Part, "say">) {
	const { there } = useOnline();
	if (!there && library.online) return null;
	return (
		<>
			<hr className={styles.rule} />
			<div className={styles.field}>
				<span id="gallery-themes-online">Get new themes</span>
				<Switch.Root
					aria-labelledby="gallery-themes-online"
					checked={library.online}
					data-theme-online=""
					onCheckedChange={(online) => save((now) => ({ ...now, online }))}
				>
					<Switch.Thumb />
				</Switch.Root>
			</div>
		</>
	);
}

type Part = { readonly library: Library; readonly save: Save; readonly say: (note: string) => void };

function BackgroundView({ library, save, say }: Part) {
	const { background } = library;
	const template = lastOf(library);
	const art = artOf(template, background);
	const look = lookOf(template, background);
	const edit = (patch: Partial<Look>) => save((now) => setLook(now, template, patch));
	const image = background.source === "image";
	return (
		<>
			<Pictures library={library} named save={save} say={say} />
			<div className={styles.fields}>
				<label className={styles.field}>
					Cycle
					<select
						data-background-cycle=""
						disabled={poolOf(background).length < 2}
						onChange={(event) => {
							const pace = Number(event.currentTarget.value);
							save((now) =>
								cycle(pace === 0 ? now : { ...now, background: { ...now.background, pace } }, pace !== 0, Date.now()),
							);
						}}
						value={background.cycling ? background.pace : 0}
					>
						<option value={0}>Off</option>
						{PACES.map((pace) => (
							<option key={pace} value={pace}>
								{pace === 1440 ? "Every day" : pace === 60 ? "Every hour" : `Every ${pace} minutes`}
							</option>
						))}
					</select>
				</label>
				<div className={styles.field}>
					<span id="gallery-themes-stock">Stock artwork</span>
					<Switch.Root
						aria-labelledby="gallery-themes-stock"
						checked={background.stock}
						data-background-stock=""
						onCheckedChange={(stock) => save((now) => setStock(now, stock))}
					>
						<Switch.Thumb />
					</Switch.Root>
				</div>
			</div>
			{!image && (art === undefined || art === "none") ? null : (
				<div className={styles.bar} data-picture-settings="">
					<div>
						<Heading level={3} size={6}>
							{art === undefined ? "Your image" : ART_NAMES[art][0]}
						</Heading>
						{art === undefined ? null : (
							<Text className={styles.quiet}>{`${ART_NAMES[art][1]}. Art Institute of Chicago, public domain.`}</Text>
						)}
					</div>
					<IconButton
						aria-label="Make a theme from this picture"
						data-theme-from-picture=""
						hierarchy="tertiary"
						onClick={() => {
							themeOf(art, background.image).then(
								(made) => save((now) => add(now, made, Date.now())),
								() => say("The colors of this picture couldn't be read."),
							);
						}}
						semantic="neutral"
						title="Make a theme from this picture"
					>
						<Wand />
					</IconButton>
				</div>
			)}
			{!image && (art === undefined || art === "none") ? null : (
				<div className={styles.fields}>
					{image ? (
						<label className={styles.field}>
							Position
							<select
								data-background-place=""
								onChange={(event) => edit({ place: event.currentTarget.value as Place })}
								value={look.place}
							>
								<option value="full">Full screen</option>
								<option value="right">Bottom right</option>
								<option value="center">Center</option>
							</select>
						</label>
					) : null}
					{(["chat", "home"] as const).map((where) => (
						<label className={styles.field} key={where}>
							{where === "chat" ? "Strength in chats" : "Strength on Home"}
							<span className={styles.range}>
								<input
									data-strength={where}
									max={where === "chat" ? 50 : 100}
									min={0}
									onChange={(event) => edit({ [where]: Number(event.currentTarget.value) })}
									type="range"
									value={look[where]}
								/>
								<span>{look[where]}%</span>
							</span>
						</label>
					))}
				</div>
			)}
		</>
	);
}

/** A theme in the colours of a work of art or of the person's image. */
async function themeOf(art: Art | undefined, image: string | undefined): Promise<Template> {
	const canvas = document.createElement("canvas");
	canvas.width = 72;
	canvas.height = 48;
	const context = canvas.getContext("2d", { willReadFrequently: true });
	if (context === null) throw new Error("no canvas");
	if (art === undefined) {
		const blob = image === undefined ? undefined : await readImage(image);
		if (blob === undefined) throw new Error("no image");
		const picture = await createImageBitmap(blob);
		context.drawImage(picture, 0, 0, 72, 48);
		picture.close();
	} else {
		const picture = new Image();
		picture.src = artUrl(art, "small")?.slice(5, -2) ?? "";
		await picture.decode();
		context.drawImage(picture, 0, 0, 72, 48);
	}
	const { data } = context.getImageData(0, 0, 72, 48);
	return fromPixels(data, {
		id: crypto.randomUUID(),
		name: art === undefined ? "From my image" : ART_NAMES[art][0],
		art: art ?? "none",
	});
}

function Wand() {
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
			<path d="M4 20 14.5 9.5M13 8l3 3M17.5 3v4M15.5 5h4M20 11.5v3M18.5 13h3M8.5 4v3M7 5.5h3" />
		</svg>
	);
}

/** Import, and for a chosen theme copy, export and delete. */
function Actions({
	template,
	library,
	save,
	say,
	choose,
	onDeleted,
}: Part & {
	readonly template: Template | undefined;
	readonly choose: (id: string) => void;
	readonly onDeleted: () => void;
}) {
	const file = useRef<HTMLInputElement>(null);
	const keep = (made: Template) => {
		save((now) => add(now, made, Date.now()));
		choose(made.id);
	};
	const load = async (picked: File | undefined) => {
		if (picked === undefined) return;
		try {
			const value = picked.size > 2_000_000 ? undefined : parseJsonc(await picked.text());
			const made = parseTemplate(value) ?? fromVsCode(value, picked.name.replace(/(-color-theme)?\.jsonc?$/i, ""));
			if (made === undefined) throw new Error("no theme");
			keep({ ...made, id: crypto.randomUUID() });
		} catch {
			say("That file isn't a theme. Choose a VS Code color theme (.json) or one exported here.");
		}
	};
	const share = (from: Template) => {
		const { id: _id, ...rest } = from;
		const url = URL.createObjectURL(new Blob([JSON.stringify(rest, null, "\t")], { type: "application/json" }));
		const link = document.createElement("a");
		link.href = url;
		link.download = `${from.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "theme"}.json`;
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
	};
	return (
		<div className={styles.actions}>
			{template === undefined ? null : (
				<>
					<IconButton
						aria-label="Duplicate theme"
						data-new-template=""
						hierarchy="tertiary"
						onClick={() => keep(copyOf(template, crypto.randomUUID()))}
						semantic="neutral"
						title="Duplicate"
					>
						<CopyIcon />
					</IconButton>
					<IconButton
						aria-label="Export theme"
						data-export=""
						hierarchy="tertiary"
						onClick={() => share(template)}
						semantic="neutral"
						title="Export"
					>
						<DownloadIcon />
					</IconButton>
					{library.mine.includes(template) ? (
						<IconButton
							aria-label="Delete theme"
							data-delete-template=""
							hierarchy="tertiary"
							onClick={() => {
								save((now) => remove(now, template.id, Date.now()));
								onDeleted();
							}}
							semantic="neutral"
							title="Delete"
						>
							<DeleteIcon />
						</IconButton>
					) : null}
				</>
			)}
			{template !== undefined ? null : (
				<IconButton
					aria-label="Import a theme"
					data-import=""
					hierarchy="tertiary"
					onClick={() => file.current?.click()}
					semantic="neutral"
					title="Import a VS Code theme"
				>
					<UploadFileIcon />
				</IconButton>
			)}
			<input
				accept="application/json,.json,.jsonc"
				aria-label="Theme file"
				className={styles.hidden}
				data-template-file=""
				onChange={(event) => {
					void load(event.currentTarget.files?.[0]);
					event.currentTarget.value = "";
				}}
				ref={file}
				type="file"
			/>
		</div>
	);
}

function CopyIcon() {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height="20"
			stroke="currentColor"
			strokeLinejoin="round"
			strokeWidth="1.8"
			viewBox="0 0 24 24"
			width="20"
		>
			<path d="M9 8.5h10.5V20H9zM15 8.5V4H4.5v11.5H9" />
		</svg>
	);
}

function Choice<T extends string>({
	label,
	value,
	options,
	onPick,
	data,
}: {
	readonly label: string;
	readonly value: T;
	readonly options: Readonly<Record<T, string>>;
	readonly onPick: (value: T) => void;
	readonly data: string;
}) {
	return (
		<div className={styles.field}>
			<span>{label}</span>
			<div>
				<SegmentedControl.Root<T>
					aria-label={label}
					data-choice={data}
					onValueChange={([next]) => {
						if (next !== undefined) onPick(next);
					}}
					value={[value]}
				>
					{(Object.keys(options) as T[]).map((each) => (
						<SegmentedControl.Item data-option={each} key={each} value={each}>
							{options[each]}
						</SegmentedControl.Item>
					))}
				</SegmentedControl.Root>
			</div>
		</div>
	);
}

/** The chosen theme's palette, name and picture, changed in place. */
function Customize({
	template,
	edit,
}: {
	readonly template: Template;
	readonly edit: (change: (template: Template) => Partial<Template>) => void;
}) {
	const [draft, setDraft] = useState<string>();
	const hard = hardToRead(template);
	return (
		<div className={styles.fields} data-template-editor="">
			<div className={styles.palette}>
				{COLORS.map((color) => (
					<Swatch
						key={color}
						label={COLOR_LABELS[color]}
						name={color}
						onPick={(value) => edit(({ colors }) => ({ colors: { ...colors, [color]: value } }))}
						value={template.colors[color]}
					/>
				))}
			</div>
			{hard.length === 0 ? null : (
				<div className={styles.bar} data-low-contrast="">
					<Text className={styles.warning}>{`Low contrast: ${hard.map((each) => COLOR_LABELS[each]).join(", ")}`}</Text>
					<IconButton
						aria-label="Fix contrast"
						data-fix-contrast=""
						hierarchy="tertiary"
						onClick={() => edit((from) => ({ colors: legible(from).colors }))}
						semantic="neutral"
						title="Fix contrast"
					>
						<Wand />
					</IconButton>
				</div>
			)}
			<label className={styles.field}>
				Name
				<input
					data-template-name=""
					maxLength={40}
					onBlur={() => setDraft(undefined)}
					onChange={(event) => {
						const name = event.currentTarget.value;
						setDraft(name);
						if (name.trim() !== "") edit(() => ({ name }));
					}}
					value={draft ?? template.name}
				/>
			</label>
			<label className={styles.field}>
				Background
				<select
					onChange={(event) => {
						const art = event.currentTarget.value as Art;
						edit(() => ({ art }));
					}}
					value={template.art}
				>
					{ARTS.map((art) => (
						<option key={art} value={art}>
							{ART_NAMES[art][0]}
						</option>
					))}
				</select>
			</label>
			<Choice
				data="scheme"
				label="Appearance"
				onPick={(scheme) => edit(() => ({ scheme }))}
				options={{ dark: "Dark", light: "Light" }}
				value={template.scheme}
			/>
		</div>
	);
}

/** Where the theme button is in the title bar. */
function ButtonPlace({ library, save }: Omit<Part, "say">) {
	return (
		<>
			<hr className={styles.rule} />
			<Choice<Side>
				data="side"
				label="Top bar icon"
				onPick={(side) => save((now) => ({ ...now, side }))}
				options={{ left: "Left", right: "Right", hidden: "Hidden" }}
				value={library.side}
			/>
		</>
	);
}

/** The time with each theme: all of it as a ribbon in their colours, the favourite large, the others small. */
function Usage({ library, save }: Omit<Part, "say">) {
	const now = useNow();
	const { background } = library;
	const image = useImage(background.source === "image" ? background.image : undefined);
	const { rows, brief } = usage(library, now);
	const [top, ...others] = rows;
	if (top === undefined) return <Text className={styles.quiet}>Turn on a theme to start counting.</Text>;
	const turnOn = (id: string) => save((each) => pick(each, id, Date.now()));
	// Each part of the ribbon has room for its name: what would be narrower shares one.
	const named = rows.filter(({ share }, at) => at === 0 || (at < 5 && share >= 0.08));
	const small = [...rows.slice(named.length), ...brief];
	const kind = (template: Template) => (library.mine.includes(template) ? " · Yours" : "");
	return (
		<div className={styles.usage} data-theme-stats="">
			<div className={styles.ribbon}>
				{named.map(({ template, time, share }) => (
					<button
						data-ribbon={template.id}
						key={template.id}
						onClick={() => turnOn(template.id)}
						style={{
							flexGrow: share,
							background: template.colors.base,
							color: template.colors.ink,
							borderColor: template.colors.accent,
						}}
						title={template.name}
						type="button"
					>
						<strong>{template.name}</strong>
						<span style={{ color: template.colors.muted }}>{`${duration(time)}${kind(template)}`}</span>
					</button>
				))}
				{small.length === 0 ? null : (
					<div
						data-ribbon="other"
						style={{ flexGrow: small.reduce((sum, { share }) => sum + share, 0) }}
						title={small.map(({ template }) => template.name).join(", ")}
					>
						<strong>Other</strong>
						<span>{duration(small.reduce((sum, { time }) => sum + time, 0))}</span>
					</div>
				)}
			</div>
			<button
				className={styles.favorite}
				data-favorite={top.template.id}
				onClick={() => turnOn(top.template.id)}
				type="button"
			>
				<Preview background={background} image={image} template={top.template} />
				<span className={styles.about}>
					<span className={styles.quiet}>{`Most used${kind(top.template)}`}</span>
					<strong>{top.template.name}</strong>
					<span>{`${duration(top.time)} · ${Math.round(top.share * 100)}%`}</span>
				</span>
			</button>
			{others.length === 0 ? null : (
				<div className={styles.grid}>
					{others.map(({ template, time }) => (
						<button
							className={styles.card}
							data-used={template.id}
							key={template.id}
							onClick={() => turnOn(template.id)}
							type="button"
						>
							<Preview background={background} image={image} template={template} />
							<span className={styles.name}>{template.name}</span>
							<span className={styles.quiet}>{`${duration(time)}${kind(template)}`}</span>
						</button>
					))}
				</div>
			)}
			{brief.length === 0 ? null : (
				<Text
					className={styles.quiet}
					title={brief.map(({ template }) => template.name).join(", ")}
				>{`+${brief.length} tried briefly`}</Text>
			)}
		</div>
	);
}
