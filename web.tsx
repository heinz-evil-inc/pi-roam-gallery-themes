// The page's life: the theme's colours and background, the switcher in the title bar, and Themes in the person's settings.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CheckRow, type Command, command, pageHold, useCommand } from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import { switchesPage } from "@earendil-works/pi-roam/v1/web/harness";
import { preferenceSection } from "@earendil-works/pi-roam/v1/web/preferences";
import { useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { artUrl } from "./art.ts";
import { activeOf, artOf, type Background, due, lookOf, next, offered } from "./library.ts";
import { THEME_TOOLS, ThemeToolsKind } from "./own.ts";
import { Palette, useImage } from "./parts.tsx";
import { gallery, messages, SECTION } from "./plugin.ts";
import { openSettings, ThemesSection } from "./settings.tsx";
import skin from "./skin.module.css";
import { change, current, useLibrary, useOffers, useTrying } from "./store.ts";
import { Switcher } from "./switcher.tsx";
import { Sync } from "./sync.tsx";
import { type Template, variables } from "./templates.ts";
import { TryBar } from "./try.tsx";

const Open: Command = {
	id: gallery.id("open"),
	title: messages.message("open"),
	searchTerms: [messages.message("aliases")],
	icon: Palette,
};

export default defineFacet((_host, self) => {
	self.contribute(Translations, messages.translations);
	command(self, Open);
	preferenceSection(self, {
		name: SECTION,
		title: messages.message("themes"),
		icon: Palette,
		component: ThemesSection,
	});
	pageHold(self, ThemesHold);
	switchesPage(self, ThemeToolsKind, {
		title: messages.message("tools"),
		icon: Palette,
		makeRow: CheckRow,
		note: messages.message("toolsNote"),
		hiddenLine: messages.message("toolsHidden"),
		switches: THEME_TOOLS,
		labels: { themes: { label: messages.message("toolThemes") }, add: { label: messages.message("toolAdd") } },
	});
});

function ThemesHold() {
	const library = useLibrary();
	const trying = useTrying();
	const offers = useOffers();
	const tried = trying === undefined ? undefined : offered(library, offers).find((each) => each.id === trying);
	const template = tried ?? activeOf(library);
	useCommand(Open, openSettings);
	const { side } = library;
	useLayoutEffect(() => {
		if (side !== "right") return;
		const name = skin.right ?? "";
		document.documentElement.classList.add(name);
		return () => document.documentElement.classList.remove(name);
	}, [side]);
	const { cycling } = library.background;
	useEffect(() => {
		if (!cycling) return;
		// Another tab may have turned the picture meanwhile: what is due is asked of the library as it is then.
		const turn = () => {
			if (due(current(), Date.now())) change((now) => next(now, Date.now()));
		};
		turn();
		const timer = setInterval(turn, 5_000);
		return () => clearInterval(timer);
	}, [cycling]);
	return (
		<>
			<Sync />
			{template === undefined ? null : <Skin background={library.background} template={template} />}
			{tried === undefined ? null : <TryBar library={library} template={tried} />}
			{side === "hidden" ? null : (
				<TitleBarItem id="gallery.themes">
					<Switcher />
				</TitleBarItem>
			)}
		</>
	);
}

function Skin({ template, background }: { readonly template: Template; readonly background: Background }) {
	useLayoutEffect(() => {
		const root = document.documentElement;
		const entries = Object.entries(variables(template));
		for (const [name, value] of entries) root.style.setProperty(name, value);
		root.classList.add(skin.on ?? "");
		return () => {
			root.classList.remove(skin.on ?? "");
			for (const [name] of entries) root.style.removeProperty(name);
		};
	}, [template]);
	const image = background.source === "image";
	const own = useImage(image ? background.image : undefined);
	const picture = image ? own : artUrl(artOf(template, background), "full");
	if (picture === undefined) return null;
	const look = lookOf(template, background);
	const style = { backgroundImage: picture, "--chat": look.chat / 100, "--home": look.home / 100 };
	return createPortal(
		<div
			aria-hidden="true"
			className={skin.picture}
			data-gallery-themes-picture={image ? "image" : "art"}
			key={picture}
			data-place={image ? look.place : "full"}
			style={style as React.CSSProperties}
		/>,
		document.body,
	);
}
