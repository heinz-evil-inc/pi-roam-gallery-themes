# Gallery Themes for Pi Roam

Classic themes, museum art and your own images for [Pi Roam](https://pi.dev/roam), one click away in the top bar. Bring a VS Code color theme with you.

![The theme menu open over a chat, in Nord with The Great Wave behind it](https://raw.githubusercontent.com/heinz-evil-inc/pi-roam-gallery-themes/main/docs/menu.png)

## Install

In Pi Roam press **Cmd+K** (Ctrl+K), open **Plugins**, choose **Add plugin** and paste:

```text
git:github.com/heinz-evil-inc/pi-roam-gallery-themes@stable
```

Then click the palette in the top bar. It needs Pi Roam 1.12 or later. `stable` moves only when a version is released.

Where Pi Roam runs on a Node that comes with npm, `npm:pi-roam-gallery-themes` works too. The Mac app has none, so use the line above there.

## What it does

- **15 classics:** Catppuccin, Dracula, Everforest, GitHub, Gruvbox, Nord, One Dark Pro, Rosé Pine, Solarized and Tokyo Night.
- **New themes without updating:** they arrive in your gallery on their own, marked New.
- **Backgrounds:** six works by Hokusai, Monet, Whistler and Le Gray, or your own images, one at a time or in turn.
- **Try before you keep:** the eye on a theme shows it on the page as it is. Arrow keys go through them, Enter keeps one, Escape goes back.
- **Make your own:** change a copy, take the colors of a picture, import a VS Code theme, or ask Pi for one.
- **Everywhere you sign in:** your themes, images and choices are kept in your Pi.

| Try a theme on your chat | Make it yours |
| --- | --- |
| ![Dracula tried on a chat, with a bar to go through themes](https://raw.githubusercontent.com/heinz-evil-inc/pi-roam-gallery-themes/main/docs/try.png) | ![The palette editor with its color picker open](https://raw.githubusercontent.com/heinz-evil-inc/pi-roam-gallery-themes/main/docs/customize.png) |

## Import from VS Code

In VS Code run **Developer: Generate Color Theme From Current Settings** and save the file as `.json`. In Pi open **Theme settings → Customize** and choose the import icon. Pi has fewer colors than VS Code, so it comes out close rather than identical.

## Privacy

About once a day your Pi reads the [list of new themes](catalog/catalog.json) from GitHub. It sends nothing about you beyond what any web request does, and the list holds names and colors, never code. **Get new themes** in the settings turns it off. There is no tracking. Usage times are kept in your own Pi.

## Add a theme

Themes are small JSON files, and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

[MIT](LICENSE). The palettes belong to their makers and are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md); some text colors are adjusted for contrast. Pictures: Art Institute of Chicago, public domain. Not affiliated with any of them, or with Earendil.
