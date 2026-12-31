# My Chrome Extensions

Two small Chrome extensions. Each works on its own, so install either or both.

| Extension | Folder | Runs on | What it does |
| --- | --- | --- | --- |
| **Pixel Street** | `extensions/decorations` | every website | Hangs a garland along the top of the page and runs a pixel-art street along the bottom |
| **Record Link Copier for Salesforce** | `extensions/sf-link-copier` | Salesforce | Click a record title to copy it as a link |

---

## Install in Chrome

Get the code with **Code → Download ZIP** on GitHub, or with git:

```bash
git clone https://github.com/pug-bugger/my-chrome-extensions.git
```

[SETUP.md](SETUP.md) has the detailed version of these steps, including how to
update and what to do when something goes wrong.

Both folders are ready to use. The compiled WebAssembly is included, so you don't
need Rust to install them.

1. Open **`chrome://extensions`** and turn on **Developer mode** (top-right).
2. If the old combined **My Chrome Extensions** is listed, **remove** it.
3. Click **Load unpacked** and select `extensions/decorations` or
   `extensions/sf-link-copier`. Repeat for the other one if you want both.
4. Click the puzzle-piece icon in the toolbar and pin them.

Chrome will say Pixel Street can read and change data on all websites. It needs
that to draw on every page.

## Pixel Street

Settings in the popup:

- **Garland**, in three groups you can collapse:
  - *Lights*: light bulbs, looped lights, candle lights, curly lights
  - *Evergreen*: bauble and fir, gift tag and leaves, present and fir, starry fir
  - *Stars & vines*: stars, leafy vines, and a monkey that swings hand over hand
    along the top edge of the page, from left to right
- **Street**: which of dogs, cats and cars are out along the bottom of the page
- **Car theme**: everyday, Christmas or summer
- **Animation**: everything moves, or is completely still
- **Size**: small, medium or large

Both ignore the mouse, so you can click whatever is behind them. They are left
out when you print.

### Life on the street

Nothing on the street is a recording. Every animal has its own temperament
(playful, social, brave, agile) and energy, and chooses what to do from what is
going on around it:

- Dogs that meet sniff and circle each other. Depending on their mood they then
  play **tag**, **race** to a flag, cuddle up, walk on together, or quarrel until
  one of them backs down.
- Now and then a **ball** bounces in. Dogs fetch it and steal it from each other;
  whoever held it longest gets the crown.
- Dogs chase **cats**. A cat escapes to the roof of a parked car, jumps over the
  dog, or turns round and hisses. Sometimes they become friends.
- **Cars** queue, park and pull away. They brake and honk for a dog that follows
  the ball onto the road, and some dogs like to see them off.

They remember each other: friends play more often, a dog that was hissed at keeps
away from that cat, and grudges fade with time. Every page has its own street,
which starts afresh when you open or reload the page.

Chrome does not let extensions draw on the browser's own toolbar or bookmarks
bar, so the garland hangs from the top edge of the page, right below them. It
also cannot appear on Chrome's own pages (`chrome://…`, the New Tab page) or the
Chrome Web Store.

## Record Link Copier for Salesforce

One click on a record's title copies it **as a link to the record**:

| Where you paste | What you get |
| --- | --- |
| Slack, Teams, Gmail, Outlook, Google Docs, Notion, Jira, Confluence… | a clickable link: [Burlington Textiles Corp of America](#) |
| Plain-text places (terminal, Notepad, code editor) | `Burlington Textiles Corp of America - https://acme.lightning.force.com/lightning/r/Account/001.../view` |

Hovering the title shows a pointer cursor, an underline and the tooltip
*"Click to copy link: …"*. After a click, a short **"Link copied: …"** message
appears at the bottom of the page.

The copied URL is the clean record URL. Console parameters such as `?ws=…` are removed.

1. Open any record in Salesforce (Account, Contact, Opportunity, Case, custom objects…).
2. Hover the record name in the page header. It gets underlined.
3. Click it. The link is now on your clipboard.
4. Paste it anywhere.

Notes:

- A plain left click copies. Shift/Ctrl/Cmd/Alt-clicks and text selection keep working as usual.
- This works in Lightning Experience, including Console apps, and in Salesforce Classic record pages.
- List views, setup pages and home pages are not changed.

---

## Developing

After changing any file, increase `version` in that extension's `manifest.json` and
open its popup: it notices the new version, reloads the extension and updates your
open tabs. Clicking **reload** (↻) in `chrome://extensions` does the same.

Only the link copier needs a build; everything else is plain JavaScript. The built
files in `extensions/sf-link-copier/pkg` are committed, so the extension works
straight after cloning.

### Publishing

```bash
./package.sh
```

This puts a zip of each extension in `dist`, ready for the Chrome Web Store. The
listing text, permission explanations and images are in [`store`](store).

### Building the link copier

**One-time setup** (macOS/Linux):

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
```

```bash
rustup target add wasm32-unknown-unknown
```

```bash
cargo install wasm-pack
```

On macOS you can use `brew install wasm-pack` instead of the last command.

**Build:**

```bash
./build.sh
```

This writes the compiled files to `extensions/sf-link-copier/pkg`. Commit
them together with the Rust change.

Rust normally stores the full path of its source files in the compiled file,
including your computer's user name. `build.sh` shortens your home folder to `~`
and stops with an error if the path is still there, so always build with this
script rather than calling `wasm-pack` yourself.

**Unit tests:**

```bash
cargo test --manifest-path crates/sf-link-copier/Cargo.toml
```

### Project layout

```
my-chrome-extensions/
├── SETUP.md                 setting up on another computer
├── PRIVACY.md               privacy policy of both extensions
├── build.sh                 builds the Rust part of the link copier
├── package.sh               makes the zips for the Chrome Web Store
├── store/                   listing text and images for the store
├── crates/sf-link-copier/   Rust source of the link copier
└── extensions/              ← load a folder from here in Chrome
    ├── decorations/
    │   ├── garland.js, street-sprites.js   drawing
    │   ├── street.js                       behavior of the street
    │   └── content.js                      placement on the page
    └── sf-link-copier/
        ├── content.js                      loads the compiled Rust
        └── pkg/                            compiled Rust
```

Both also have a `manifest.json`, `popup/`, `icons/`, `settings.js` (defaults, load,
save, watch) and `background.js` (updates open tabs after a new version).

### Customising

- **New garland style**: add an entry to `STYLES` in
  `extensions/decorations/garland.js` and give it one of the `GROUPS`.
  The popup picks it up by itself.
- **New dog, cat or car**: add an entry to `DOGS`, `CATS` or `CARS` in
  `extensions/decorations/street-sprites.js`. A car also needs its shape
  in `drawCar`.
- **New car theme**: add an entry to `CAR_THEMES` in the same file. The popup picks
  it up by itself.
- **What animals do**: `decide` in `extensions/decorations/street.js`
  weighs the activities; each activity is a generator function above it.
- **Plain-text link format** (`Title - URL`): change `link_formats` in
  `crates/sf-link-copier/src/text.rs`, then run `./build.sh`.
- **Other Salesforce domains**, for example Government Cloud: add the domain to
  `host_permissions` and both `matches` lists in
  `extensions/sf-link-copier/manifest.json`.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| No underline when hovering the title | Reload the Salesforce tab. Check that the extension is switched on in its popup, and that **Site access** allows the Salesforce sites in the extension’s **Details**. |
| "Could not copy the link to the clipboard" | Click once inside the page first so it has focus, then click the title again. |
| "Load unpacked" is missing or greyed out | Your Chrome is managed by your company, which blocks developer-mode extensions. Ask your IT admin to allow it, or to deploy the extension for you. |
| Need details | Right-click the page → **Inspect** → **Console**, and look for messages starting with `[SF Link Copier]`. |

## Privacy

Neither extension collects or sends any data. See [PRIVACY.md](PRIVACY.md).
