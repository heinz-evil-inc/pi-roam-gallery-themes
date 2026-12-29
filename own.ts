// What the plugin's server and page share: the person's stored library and images. Not an API for other plugins.

import {
	arr,
	bool,
	int,
	method,
	nul,
	obj,
	oneOf,
	opt,
	PersonId,
	plugin,
	Server,
	SessionId,
	str,
	union,
	unknown,
} from "@earendil-works/pi-roam/v1";
import { toolSwitches } from "@earendil-works/pi-roam/v1/harness";
import { ARTS } from "./templates.ts";

export const own = plugin("gallery.themes");

/** An image's key, made by the page that adds it. */
export const ImageKey = str({ pattern: "^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$" });
/** Characters of base64 in one piece of an image: a frame of the page's link holds at most 1 MiB. */
export const PIECE = 400_000;
export const IMAGE_MAX = 16 * 1024 * 1024;
export const IMAGES_MAX = 60;

/** The signed-in person's library (as `parseLibrary` reads it) and images, the same on each of their devices. */
export const Mine = own.remote("mine", {
	version: 1,
	params: {},
	hostAddress: () => Server(),
	admission: obj({ person: PersonId }),
	state: { stored: obj({ revision: int(), value: unknown() }) },
	methods: {
		/** Writes over revision `base`; answers the new revision, or null where another page wrote first. */
		set: method(obj({ base: int({ min: 0 }), value: unknown() }), union([int(), nul()])),
		images: method(obj({}), arr(ImageKey)),
		putImage: method(
			obj({ image: ImageKey, piece: int({ min: 0 }), last: int({ min: 0, max: 200 }), data: str({ max: PIECE }) }),
		),
		getImage: method(obj({ image: ImageKey, piece: int({ min: 0 }) }), union([str(), nul()])),
		dropImage: method(obj({ image: ImageKey })),
		/** The online themes as last read (`parseCatalog` reads `value`), read anew where `ask`; `there`: whether there is a list. */
		catalog: method(obj({ ask: bool() }), obj({ value: unknown(), checked: int(), failed: bool(), there: bool() })),
	},
});

export const THEME_TOOLS = ["themes", "add"] as const;
/** The agents' theme tools, each switched on or off where the thing lives. */
export const ThemeToolsKind = own.thing("tools", toolSwitches(THEME_TOOLS, "Theme tools"));

const hex = str({ pattern: "^#[0-9a-fA-F]{6}$" });
export const ThemeColors = obj({
	base: hex,
	panel: hex,
	side: hex,
	ink: hex,
	muted: hex,
	accent: hex,
	second: hex,
	gold: hex,
});

/** The owner's themes for the agents of a session: to list, and to add to. Nothing of theirs is changed or removed. */
export const AgentThemes = own.remote("agent-themes", {
	version: 1,
	params: { session: SessionId },
	hostAddress: () => Server(),
	admission: obj({}),
	state: {},
	methods: {
		themes: method(obj({}), arr(obj({ name: str(), scheme: str(), own: bool(), on: bool() }))),
		add: method(
			obj({
				name: str({ min: 1, max: 40 }),
				scheme: oneOf("dark", "light"),
				colors: ThemeColors,
				art: opt(oneOf(...ARTS)),
				turnOn: opt(bool()),
			}),
			obj({ name: str(), colors: ThemeColors, on: bool() }),
		),
	},
});
