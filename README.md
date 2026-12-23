# My Chrome Extensions

One Chrome extension that holds several small features. Click its toolbar icon to
switch each feature on or off; changes apply to open tabs immediately.

| Feature | Runs on | What it does |
| --- | --- | --- |
| **Salesforce link copier** | Salesforce | Click a record title to copy it as a link |
| **Decorations** | every website | Hangs a garland along the top of the page and runs a pixel-art street along the bottom |

---

## Install in Chrome

Get the code with **Code → Download ZIP** on GitHub, or with git:

```bash
git clone https://github.com/pug-bugger/my-chrome-extensions.git
```

[SETUP.md](SETUP.md) has the detailed version of these steps, including how to
update and what to do when something goes wrong.

The ready-to-use extension is the **`extension`** folder. It already contains
the compiled WebAssembly, so you don't need Rust to install it.

1. Open **`chrome://extensions`** and turn on **Developer mode** (top-right).
2. If the old **Salesforce Record Link Copier** is listed, **remove** it.
3. Click **Load unpacked** and select `my-chrome-extensions/extension`
   (the folder that contains `manifest.json`).
4. Click the puzzle-piece icon in the toolbar and pin **My Chrome Extensions**.

Chrome will say the extension can read and change data on all websites. The
decorations need that to draw on every page.

## Decorations

Settings in the popup:

- **Garland**, in three groups you can collapse:
  - *Lights*: light bulbs, looped lights, candle lights, curly lights
  - *Evergreen*: bauble and fir, gift tag and leaves, present and fir, starry fir
  - *Stars & vines*: stars, leafy vines, and a monkey that swings hand over hand
    along the top edge of the page, from left to right
- **Street**: which of dogs, cats and cars are out along the bottom of the page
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

## Salesforce link copier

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

After changing any file, increase `version` in `extension/manifest.json` and open
the popup: it notices the new version, reloads the extension and updates your
open tabs. Clicking **reload** (↻) in `chrome://extensions` does the same.

Only the Salesforce link copier needs a build; everything else is plain
JavaScript. The built files in `extension/features/sf-link-copier/pkg` are
committed, so the extension works straight after cloning.

### Building the Rust feature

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

This writes the compiled files to `extension/features/sf-link-copier/pkg`. Commit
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
├── SETUP.md                      setting up on another computer
├── build.sh                      builds the Rust feature
├── crates/sf-link-copier/        Rust source of the Salesforce link copier
└── extension/                    ← load THIS folder in Chrome
    ├── manifest.json
    ├── background.js             updates open tabs after a new version
    ├── icons/                    pugbug.lt logo
    ├── popup/                    feature toggles and settings
    ├── shared/settings.js        default settings, load / save / watch
    └── features/
        ├── sf-link-copier/       content.js (loader) + pkg/ (compiled Rust)
        └── decorations/          garland.js and street-sprites.js (drawing),
                                  street.js (behavior), content.js (placement)
```

### Adding a feature

1. Add an `…Enabled` default to `extension/shared/settings.js`.
2. Create `extension/features/<name>/content.js` and react to the setting with
   `MyExtSettings.watch(…)`.
3. Register it under `content_scripts` in `extension/manifest.json`, after
   `shared/settings.js`.
4. Add a switch to `extension/popup/popup.html` whose `name` is the setting.

### Customising

- **New garland style**: add an entry to `STYLES` in
  `extension/features/decorations/garland.js` and give it one of the `GROUPS`.
  The popup picks it up by itself.
- **New dog, cat or car**: add an entry to `DOGS`, `CATS` or `CARS` in
  `extension/features/decorations/street-sprites.js`. A car also needs its shape
  in `drawCar`.
- **What animals do**: `decide` in `extension/features/decorations/street.js`
  weighs the activities; each activity is a generator function above it.
- **Plain-text link format** (`Title - URL`): change `link_formats` in
  `crates/sf-link-copier/src/text.rs`, then run `./build.sh`.
- **Other Salesforce domains**, for example Government Cloud: add the domain to
  both Salesforce `matches` lists in `extension/manifest.json`.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| No underline when hovering the title | Reload the Salesforce tab. Check that the feature is on in the popup, and that **Site access** is **On all sites** in the extension’s **Details**. |
| "Could not copy the link to the clipboard" | Click once inside the page first so it has focus, then click the title again. |
| "Load unpacked" is missing or greyed out | Your Chrome is managed by your company, which blocks developer-mode extensions. Ask your IT admin to allow it, or to deploy the extension for you. |
| Need details | Right-click the page → **Inspect** → **Console**, and look for messages starting with `[SF Link Copier]`. |

## Privacy

The extension sends nothing to any server of its own. Your settings are kept in
Chrome's extension storage, which Chrome may sync through your Google account if
you are signed in. The link copier reads the record title from the page and
writes to your clipboard only when you click the title. The decorations do not
read page content.
