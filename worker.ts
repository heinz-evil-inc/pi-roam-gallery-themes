// The agents' theme tools: what themes there are, and a new one in the colours asked for.

import {
	agentTool,
	arr,
	bool,
	contribute,
	defineFacet,
	obj,
	oneOf,
	opt,
	type SessionId,
	str,
} from "@earendil-works/pi-roam/v1";
import { chord, WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	type CodeModeTool,
	defineTool,
	switchedTools,
	switchesTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import { AgentThemes, own, THEME_TOOLS, ThemeColors, ThemeToolsKind } from "./own.ts";
import { ARTS } from "./templates.ts";

const themes = (session: SessionId): CodeModeTool =>
	defineTool({
		name: agentTool(ThemeToolsKind.name, "themes"),
		description: "Lists the owner's themes: name, scheme, whether it is their own, and whether it is on.",
		parameters: obj({}),
		structuredOutputSchema: arr(obj({ name: str(), scheme: str(), own: bool(), on: bool() })),
		execute: async (_args, _api, context) =>
			answered(await chord(async (ctx) => (await ctx.get(AgentThemes, { session })).themes({}, ctx), context)),
	});

const add = (session: SessionId): CodeModeTool =>
	defineTool({
		name: agentTool(ThemeToolsKind.name, "add"),
		description:
			"Adds a theme to the owner's themes, made for what they asked. Colors are #rrggbb: base (page), panel, side (sidebar), " +
			"ink (text), muted (soft text), accent (buttons), second (links), gold (strings). Keep base, panel and side close to each " +
			"other; text colors are moved to 4.5:1 contrast where needed. `art` is a picture behind it; `turnOn` only when they asked to use it. " +
			"Answers the name and the colors as kept.",
		parameters: obj({
			name: str({ min: 1, max: 40 }),
			scheme: oneOf("dark", "light"),
			colors: ThemeColors,
			art: opt(oneOf(...ARTS)),
			turnOn: opt(bool()),
		}),
		structuredOutputSchema: obj({ name: str(), colors: ThemeColors, on: bool() }),
		execute: async (args, _api, context) =>
			answered(await chord(async (ctx) => (await ctx.get(AgentThemes, { session })).add(args, ctx), context)),
	});

export default defineFacet((host, self) => {
	switchesTools(self, ThemeToolsKind, {
		description: "Pi's look: list the owner's themes and add new ones.",
		instructions:
			"Make original palettes named for the mood or place asked for. Add one theme per request unless asked for more.",
		names: THEME_TOOLS,
		seed: "Theme tools",
	});
	contribute(host, own.id("agent"), (part) => {
		const { session } = part.registry(WorkerRuntime).value;
		switchedTools(part, ThemeToolsKind, [themes(session), add(session)]);
	});
});
