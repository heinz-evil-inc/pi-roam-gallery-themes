// Keeps each person's library in a table and their images as files under the Pi's data folder.

import { randomUUID } from "node:crypto";
import { mkdir, open, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
	allow,
	constant,
	contribute,
	defineFacet,
	deny,
	eq,
	int,
	invalid,
	type JsonValue,
	json,
	method,
	nul,
	obj,
	PersonId,
	queries,
	query,
	union,
	unknown,
} from "@earendil-works/pi-roam/v1";
import { switchesValue } from "@earendil-works/pi-roam/v1/harness";
import { PersonsRemoved, ServerRuntime, Things } from "@earendil-works/pi-roam/v1/server";
import { serveToolSwitches } from "@earendil-works/pi-roam/v1/server/harness";
import { catalogReader } from "./catalog-server.ts";
import { add, allOf, parseLibrary } from "./library.ts";
import { AgentThemes, IMAGE_MAX, IMAGES_MAX, Mine, own, PIECE, THEME_TOOLS, ThemeToolsKind } from "./own.ts";
import { legible } from "./templates.ts";

const Libraries = own.table("libraries", {
	version: 1,
	columns: { person: PersonId, revision: int(), value: json(unknown(), { version: 1 }) },
	key: ["person"],
});
/** The libraries' one writer. */
const Store = own.local("store", {
	version: 1,
	params: {},
	members: {
		libraries: queries(obj({ revision: int(), value: unknown() }), { one: obj({ person: PersonId }) }),
		set: method(obj({ person: PersonId, base: int(), value: unknown() }), union([int(), nul()])),
		get: method(obj({ person: PersonId }), obj({ revision: int(), value: unknown() })),
		forget: method(obj({ person: PersonId })),
	},
});
const VALUE_MAX = 700_000;
const THEMES_MAX = 200;
const NOBODY = deny("gallery-themes: only a person has themes");
const EMPTY = { revision: 0, value: null };
/** Bytes in one piece: base64 without padding inside. */
const BYTES = (PIECE / 4) * 3;

const switches = own.thingValue(ThemeToolsKind, "switches", switchesValue(THEME_TOOLS));
const OTHERS = deny("gallery-themes: only this session's agents");

export default defineFacet((host) => {
	let folder: string | undefined;
	const catalog = catalogReader(() => join(folder ?? ".", "catalog.json"));
	contribute(host, own.id("catalog"), (self) => {
		folder = join(self.registry(ServerRuntime).value.dataDir, own.name);
	});
	serveToolSwitches(host, ThemeToolsKind, THEME_TOOLS, switches);
	host.serve(
		AgentThemes,
		(_params, _principal, _admitted, self) => {
			const store = self.get(Store, {});
			const things = self.get(Things, {});
			return {
				themes: async (_args, ctx) => {
					const { value } = await store.get({ person: await things.owner({}, ctx) }, ctx);
					const library = parseLibrary(value, Date.now());
					return allOf(library).map((each) => ({
						name: each.name,
						scheme: each.scheme,
						own: library.mine.includes(each),
						on: each.id === library.active,
					}));
				},
				add: async ({ name, scheme, colors, art, turnOn }, ctx) => {
					const person = await things.owner({}, ctx);
					const made = legible({
						id: randomUUID(),
						name: name.trim() || "New theme",
						scheme,
						colors,
						art: art ?? "none",
					});
					// Another write may come between: the theme is then added to what that one left.
					for (let attempt = 0; attempt < 5; attempt++) {
						const now = Date.now();
						const { revision, value } = await store.get({ person }, ctx);
						const library = parseLibrary(value, now);
						if (library.mine.length >= THEMES_MAX)
							throw invalid("args", "gallery-themes: the owner has as many themes as fit");
						const next = turnOn === true ? add(library, made, now) : { ...library, mine: [...library.mine, made] };
						if ((await store.set({ person, base: revision, value: next }, ctx)) !== null)
							return { name: made.name, colors: { ...made.colors }, on: turnOn === true };
					}
					throw invalid("args", "gallery-themes: the themes were being changed; try again");
				},
			};
		},
		{
			admit: ({ session }, principal) =>
				constant(principal.kind === "worker" && principal.session === session ? allow({}) : OTHERS),
		},
	);
	host.serve(Store, (_params, self) => {
		const libraries = self.table(Libraries);
		return {
			libraries: self.queries(
				libraries,
				{ reads: ["revision", "value"], map: ({ revision, value }) => ({ revision, value }) },
				{ one: ({ person }: { person: PersonId }) => query(Libraries).where((row) => eq(row.person, person)) },
			),
			set: ({ person, base, value }, ctx) =>
				self.tx(async (tx) => {
					const old = await tx.get(libraries, { person });
					if ((old?.revision ?? 0) !== base) return null;
					tx.put(libraries, { person, revision: base + 1, value });
					return base + 1;
				}, ctx),
			get: ({ person }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(libraries, { person });
					return { revision: row?.revision ?? 0, value: row?.value ?? null };
				}, ctx),
			forget: ({ person }, ctx) =>
				self.tx(async (tx) => {
					tx.delete(libraries, { person });
					return null;
				}, ctx),
		};
	});
	host.serve(
		Mine,
		(_params, _principal, { person }, self) => {
			const store = self.get(Store, {});
			const runtime = self.registry(ServerRuntime);
			const row = self.liveQuery(store.libraries.one, { person }, { first: 1 });
			const folder = () => join(runtime.value.dataDir, own.name, "images", person);
			const fileOf = (image: string) => join(folder(), image);
			return {
				stored: self.derive([row], ([{ rows }]) =>
					rows[0] === undefined ? EMPTY : { revision: rows[0].revision, value: rows[0].value as JsonValue },
				),
				set: ({ base, value }, ctx) => {
					if (typeof value !== "object" || value === null || JSON.stringify(value).length > VALUE_MAX)
						throw invalid("args", "gallery-themes: these themes are too large to keep");
					return store.set({ person, base, value }, ctx);
				},
				images: async () => (await names(folder())).filter((name) => !name.endsWith(".part")),
				putImage: async ({ image, piece, last, data }) => {
					const file = fileOf(image);
					const part = `${file}.part`;
					if (piece === 0) {
						await mkdir(folder(), { recursive: true, mode: 0o700 });
						if ((await names(folder())).length >= IMAGES_MAX) throw invalid("args", "gallery-themes: too many images");
						await rm(part, { force: true });
					}
					const at = piece === 0 ? 0 : await sizeOf(part);
					// Pieces come in order: one sent again, or after a lost one, would leave a broken picture.
					if (at !== piece * BYTES) throw invalid("args", "gallery-themes: the image's pieces are out of order");
					const bytes = Buffer.from(data, "base64");
					if (at + bytes.length > IMAGE_MAX) {
						await rm(part, { force: true });
						throw invalid("args", "gallery-themes: the image is too large");
					}
					await writeFile(part, bytes, { flag: "a", mode: 0o600 });
					if (piece === last) await rename(part, file);
					return null;
				},
				getImage: async ({ image, piece }) => {
					const handle = await open(fileOf(image), "r").catch(() => undefined);
					if (handle === undefined) return null;
					try {
						const { bytesRead, buffer } = await handle.read(Buffer.alloc(BYTES), 0, BYTES, piece * BYTES);
						return buffer.subarray(0, bytesRead).toString("base64");
					} finally {
						await handle.close();
					}
				},
				catalog: ({ ask }) => catalog(ask),
				dropImage: async ({ image }) => {
					await rm(fileOf(image), { force: true });
					return null;
				},
			};
		},
		{
			admit: (_params, principal) =>
				constant(principal.kind === "person" ? allow({ person: principal.person }) : NOBODY),
		},
	);
	contribute(host, own.id("forget"), (self) => {
		const store = self.get(Store, {});
		const runtime = self.registry(ServerRuntime);
		self.contribute(PersonsRemoved, async (persons, ctx) => {
			for (const person of persons) {
				await store.forget({ person }, ctx);
				await rm(join(runtime.value.dataDir, own.name, "images", person), { recursive: true, force: true });
			}
		});
	});
});

const names = (folder: string) => readdir(folder).catch((): string[] => []);
const sizeOf = async (file: string) => (await stat(file).catch(() => undefined))?.size ?? -1;
