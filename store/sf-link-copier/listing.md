# Store listing: Record Link Copier for Salesforce

Copy these into the [developer dashboard](https://chrome.google.com/webstore/devconsole).

**Upload:** the `dist/sf-link-copier-….zip` made by `./package.sh`

## Store listing

- **Category:** Workflow & Planning
- **Language:** English
- **Icon:** `extensions/sf-link-copier/icons/icon128.png`
- **Screenshots:** `screenshot-1.png`, `screenshot-2.png`
- **Small promo tile:** `promo-440x280.png`

**Description:**

> Share a Salesforce record in one click. Click the record's title and paste.
>
> • In chat, email and documents you get a clickable link with the record's name
> • In plain-text fields you get the name followed by the address
> • The address is clean, without console parameters
>
> Works on record pages in Lightning Experience, including Console apps, and in
> Salesforce Classic. Selecting text and Shift, Ctrl, Cmd or Alt clicks keep
> working as usual.
>
> The extension runs only on Salesforce pages. No accounts, no data collection.
>
> This is an independent extension. It is not affiliated with or endorsed by
> Salesforce, Inc.

## Privacy

- **Single purpose:** Copies a link to the current Salesforce record when its title is clicked.
- **storage:** Saves whether the extension is switched on.
- **scripting:** Starts the extension in Salesforce tabs that are already open when it is installed or updated, so they need no reload.
- **Host permissions (force.com, salesforce.com):** Reads the title and address of the record being viewed to build the link. It runs on no other sites.
- **Remote code:** No, I am not using remote code. (The WebAssembly file is inside the package.)
- **Data usage:** the title and address are used only on the user's device and never sent anywhere. If the form counts reading them as handling data, tick **Website content**. Then tick the three certifications.
- **Privacy policy:** https://github.com/pug-bugger/my-chrome-extensions/blob/main/PRIVACY.md
- **Notes for the reviewer:** needs a Salesforce login to try. A free Developer Edition org works: open any account and click its name.
