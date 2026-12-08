# Boxit: Chrome Web Store listing text

Paste these into the Developer Dashboard. Nothing here is secret.

## Store listing tab

**Description**

Boxit saves the page you're on to your own Google Sheet in one click.

Click the Boxit icon and the page is saved. Add a note, save a screenshot of what's on screen, or undo. You can also press Alt+Shift+B, or right-click a page, a link or selected text.

Boxit has no server of its own. You connect it to a Google Sheet you own (setup guide: https://github.com/lakshayr31/boxit), and your saves go only there.

**Category:** Workflow & Planning (under Productivity)
**Language:** English
**Store icon:** icon-128.png (inside the zip)
**Screenshot:** boxit-store-screenshot.png (1280x800)
**Small promo tile:** boxit-store-tile.png (440x280)
**Homepage / support URL:** https://github.com/lakshayr31/boxit

## Privacy tab

**Single purpose**

Save the web page the user is viewing (its address, title, an optional note and an optional screenshot) to the user's own Google Sheet.

**Permission justifications**

- activeTab: read the address and title of the current tab when the user clicks the Boxit icon or presses the shortcut, and capture a screenshot of it when the user asks for one.
- contextMenus: add "Save to Boxit" items to the right-click menu for pages, links and selected text.
- storage: keep the user's Google Apps Script web app address and access key on their own computer.
- Host permission (script.google.com, script.googleusercontent.com): send each save to the Google Apps Script web app that the user set up in their own Google Sheet. No other host is contacted.

**Remote code:** No, I am not using remote code.

**Data usage** (tick these)

- Web history (the addresses and titles of pages the user chooses to save)
- Website content (selected text and screenshots the user chooses to save)
- Authentication information (the access key for the user's own sheet, stored locally)

Then certify all three statements: data is not sold, not used for unrelated purposes, not used for creditworthiness or lending.

**Privacy policy URL:** needs a public page (see chat).

## Distribution tab

- Free
- Visibility: **Unlisted**
- Regions: all
