# Adding a theme

A theme added here reaches everybody's gallery within about a day of being merged. Nobody updates anything.

1. Add `catalog/themes/<id>.json`. Copy one that is there; `id` is the file's name, `added` today's date.
2. Run `npm install --ignore-scripts`, then `npm run catalog`. It checks the colors can be read (4.5:1) and writes `catalog/catalog.json`.
3. Open a pull request with both files.

| Color | Where it shows |
| --- | --- |
| `base`, `panel`, `side` | The page, its panels and the sidebar: keep them close to each other |
| `ink`, `muted` | Text and soft text |
| `accent`, `second`, `gold` | Buttons, links, and strings in code |

`art` is optional: `wave`, `storm`, `lilies`, `wheat`, `nocturne`, `sea` or `none`.

Only add palettes you made or may share. For somebody else's, name them and their license in the pull request.

## Themes on a schedule

A file in `catalog/queue` goes out by itself on the day in its `release` field: the "Release queued themes" workflow looks once a day. It takes the same form, with `release` in the place of `added`. To hold a theme back, change its day or delete the file.
