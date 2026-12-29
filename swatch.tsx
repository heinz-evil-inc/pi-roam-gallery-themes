// A colour of the palette and its picker, which opens at the colour: a field of shades, the hue, and the hex.

import { Popover, usePopup } from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { type Hsv, parseHex, toHex, toHsv } from "./color.ts";
import styles from "./swatch.module.css";

type Props = {
	readonly name: string;
	readonly label: string;
	readonly value: string;
	readonly onPick: (value: string) => void;
};

export function Swatch({ name, label, value, onPick }: Props) {
	const popup = usePopup();
	return (
		<Popover.Root popup={popup}>
			<Popover.Trigger
				render={
					<button
						aria-label={`${label}, ${value}`}
						className={styles.swatch}
						data-color={name}
						data-value={value}
						type="button"
					>
						<span className={styles.fill} style={{ background: value }} />
						<span className={styles.label}>{label}</span>
					</button>
				}
			/>
			<Popover.Portal>
				<Popover.Positioner align="center" side="bottom" sideOffset={6}>
					<Popover.Popup aria-label={label} className={styles.popup} data-color-picker={name}>
						<Picker label={label} onPick={onPick} value={value} />
					</Popover.Popup>
				</Popover.Positioner>
			</Popover.Portal>
		</Popover.Root>
	);
}

const within = (value: number) => Math.min(1, Math.max(0, value));

function Picker({ label, value, onPick }: Omit<Props, "name">) {
	// Kept apart from the hex: a grey has no hue and black no saturation to come back to.
	const [kept, setKept] = useState<Hsv>(() => toHsv(value));
	const [typed, setTyped] = useState<string>();
	const hsv = toHex(kept) === value ? kept : toHsv(value);
	const move = (next: Hsv) => {
		setKept(next);
		setTyped(undefined);
		onPick(toHex(next));
	};
	const drag = (event: PointerEvent<HTMLDivElement>) => {
		if (event.type === "pointerdown") event.currentTarget.setPointerCapture(event.pointerId);
		else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
		const box = event.currentTarget.getBoundingClientRect();
		move({
			h: hsv.h,
			s: within((event.clientX - box.left) / box.width),
			v: 1 - within((event.clientY - box.top) / box.height),
		});
	};
	const step = (event: KeyboardEvent) => {
		const by = event.shiftKey ? 0.1 : 0.01;
		const [s, v] = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, by], ArrowDown: [0, -by] }[event.key] ?? [];
		if (s === undefined || v === undefined) return;
		event.preventDefault();
		move({ h: hsv.h, s: within(hsv.s + s), v: within(hsv.v + v) });
	};
	return (
		<>
			<div
				aria-label={`${label} shade`}
				aria-valuemax={100}
				aria-valuemin={0}
				aria-valuenow={Math.round(hsv.v * 100)}
				aria-valuetext={value}
				className={styles.field}
				data-color-field=""
				onKeyDown={step}
				onPointerDown={drag}
				onPointerMove={drag}
				role="slider"
				style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
				tabIndex={0}
			>
				<span
					className={styles.dot}
					style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: value }}
				/>
			</div>
			<input
				aria-label={`${label} hue`}
				className={styles.hue}
				data-color-hue=""
				max={359}
				min={0}
				onChange={(event) => move({ ...hsv, h: Number(event.currentTarget.value) })}
				type="range"
				value={Math.round(hsv.h)}
			/>
			<input
				aria-label={`${label} hex`}
				className={styles.hex}
				data-color-hex=""
				maxLength={7}
				onBlur={() => setTyped(undefined)}
				onChange={(event) => {
					const text = event.currentTarget.value;
					setTyped(text);
					const hex = parseHex(text);
					if (hex === undefined) return;
					setKept(toHsv(hex));
					onPick(hex);
				}}
				spellCheck={false}
				value={typed ?? value}
			/>
		</>
	);
}
