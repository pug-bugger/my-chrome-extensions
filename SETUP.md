# Set up on another computer

There are two extensions, each in its own folder: **`extensions/decorations`**
(Pixel Street) and **`extensions/sf-link-copier`** (Record Link Copier for
Salesforce). Use either or both. There is nothing to build and nothing else to
install. It works the same on macOS, Windows and Linux.

**You need:** Google Chrome 123 or newer (check at `chrome://settings/help`).

## 1. Get the files

Pick one way. Put the files in a folder that will stay where it is, for example
`Documents/my-chrome-extensions`.

**With git** (easiest to update later):

```bash
git clone https://github.com/pug-bugger/my-chrome-extensions.git
```

**Without git:** open <https://github.com/pug-bugger/my-chrome-extensions>, choose
**Code → Download ZIP** and unpack it. On Windows, right-click the zip and choose
**Extract All…**; opening the zip is not enough.

If the repository is private, sign in to GitHub first with an account that has
access.

**Without GitHub:** compress the `extensions` folder on a computer that has it, send
the zip over (AirDrop, USB stick, cloud storage) and unpack it.

Then check that `manifest.json` is directly inside each of the two folders.

> **Do not move, rename or delete this folder later.** Chrome runs the extension
> from it. If you do move it, remove the extension in Chrome and load it again.

## 2. Load it in Chrome

1. Type `chrome://extensions` in the address bar and press Enter.
2. Turn on **Developer mode** (top right) and leave it on.
3. Click **Load unpacked** (top left) and select **`extensions/decorations`** or
   **`extensions/sf-link-copier`**. Repeat for the other one if you want both.
4. The extension appears in the list. If the old combined **My Chrome Extensions**
   is there too, remove it.
5. Click the puzzle-piece icon in the toolbar and pin the extension.

If you use several Chrome profiles, repeat this step in each one.

## 3. Check that it works

- **Pixel Street:** open any website, for example `https://example.com`. A garland
  hangs from the top of the page, and dogs, cats and cars are out at the bottom.
- **Record Link Copier:** open a Salesforce record and click its title. The
  message "Link copied" appears.
- **Settings:** click an extension's icon to switch it on or off, and in Pixel
  Street to choose the garland. Expect to choose your settings again on each computer.

## Updating later

1. Get the new files into the **same folder**. With git, run this inside it:

   ```bash
   git pull
   ```

   Without git, delete the contents of the old `extensions` folder and put the new
   files in its place.
2. Click the extension's icon. If the version number has changed, the popup
   closes while the extension updates itself. Otherwise, click **reload** (↻) on
   its card in `chrome://extensions`.

Your settings are kept.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| "Manifest file is missing or unreadable" | You selected the wrong folder. Select the one that directly contains `manifest.json`. |
| "File path cannot be resolved" | The folder was moved or renamed. Click **Remove**, then load it again from its new place. |
| **Load unpacked** is missing | Turn on **Developer mode**. |
| Developer mode is greyed out or blocked | The computer is managed by a company that blocks it. Ask its IT department. |
| The extension is switched off after a while | Turn **Developer mode** back on, then switch the extension on. |
| No garland on a page | Check that Pixel Street is switched on in its popup. Chrome never allows it on `chrome://` pages, the New Tab page or the Chrome Web Store. |
| Nothing happens on any website | In `chrome://extensions`, open **Details** and set **Site access** to **On all sites**. |

## To change the code there too

Clone the repository with git. Only the link copier needs build tools;
see [Developing](README.md#developing).
