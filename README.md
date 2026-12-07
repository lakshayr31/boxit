# Boxit (Google Sheet edition)

Share anything from your Android phone into one place. Your Google Sheet is the database, so you,
the app and your AI agents all read the same rows. Everything here is free.

```
Android share menu ──> Boxit app on your phone ──> script inside your sheet ──> Google Sheet
                                                                                  ▲
                                         Claude / other agents read and write ────┘
```

## What's in this folder

| Folder | What it is |
| --- | --- |
| `google/Code.gs` | The script you paste into your Google Sheet. It receives saves and writes rows. |
| `app/` | The phone app. Plain files, no build step. Upload them to any free static host. |
| `extension/` | The Chrome extension for saving from a computer. |
| `app/tokens.css` | The design tokens: colours, type, spacing, motion. Change the look here. |
| `DESIGN.md` | The design system: what each token and component is for. |

## Setup (about 15 minutes, once)

### Part 1: the sheet

Use a personal Google account. Work accounts often block the sharing setting in step 6.

1. Create a new Google Sheet and name it, for example, "Boxit".
2. In the sheet: **Extensions → Apps Script**.
3. Delete whatever is in the editor, paste all of `google/Code.gs`, and save.
4. Choose the function **setup** in the toolbar and press **Run**. Google asks for permission.
   Because this is your own unpublished script, it shows an "unverified app" warning:
   choose **Advanced → Go to (your project)** and allow.
5. Open the **Execution log**. Copy the long key it prints. Keep it private; it is the password.
6. **Deploy → New deployment → Web app**. Set *Execute as* **Me** and *Who has access* **Anyone**,
   then **Deploy**. Copy the **Web app URL** (it ends in `/exec`).

"Anyone" means anyone can *reach* the address. Without your key the script refuses every request.

Your sheet now has two tabs, **Saves** and **Reports**, and your Drive has a folder **Boxit uploads**.

### Part 2: put the app online

The app's files need a web address so Android can install them. No data is stored there.
GitHub Pages is free:

1. Create a GitHub account and a new **public** repository, for example `boxit`.
2. Upload this whole project to the repository, keeping the `app/` and `google/` folders.
3. Repository **Settings → Pages → Deploy from a branch → main / (root) → Save**.
4. After a minute your app is at `https://YOUR-USERNAME.github.io/boxit/app/`.

Any other static host works too. The app uses relative paths, so it runs from any address.

### Part 3: your phone

1. Open the app address in **Chrome** on Android.
2. Paste the Web app URL and the key, tap **Connect**.
3. Chrome menu (⋮) → **Add to Home screen → Install**.
4. In any app tap **Share → Boxit**. It opens and says "Saved". Type a note if you want one
   (or tap Skip, or just leave), then go back. The save does not wait for the note.

If you are offline, the save is kept on the phone and uploads when you are back online.

### Part 4: your computer (Chrome extension)

1. Download this repository (**Code → Download ZIP**) and unzip it.
2. In Chrome open `chrome://extensions`, turn on **Developer mode** (top right), click
   **Load unpacked** and pick the `extension` folder. Keep that folder where it is; Chrome
   loads the extension from it each time.
3. A settings page opens. Paste the same Web app URL and key as on your phone, click **Connect**.
4. Pin Boxit to the toolbar (puzzle-piece icon → pin).

Then, on any web page:

- **Click the Boxit icon.** The page is saved straight away. The popup then lets you add a note,
  save a screenshot of what's on screen, or undo.
- **Alt+Shift+B** (Option+Shift+B on a Mac) saves the page without opening anything. A tick shows
  on the icon. If the keys do nothing, set them at `chrome://extensions/shortcuts`.
- **Right-click** a page, a link, or selected text → **Save … to Boxit**. Selected text is saved
  as the note, in quotes.

The URL and key are stored only in Chrome on that computer. A company-managed Chrome may block
"Load unpacked"; in that case use a personal Chrome profile.

## Agents and the weekend report

Agents read the sheet directly; no extra server.

- **Saves tab** columns: `id, saved_at, kind, source, url, title, description, author, image_url,
  note, shared_text, file_id, file_type, file_link`. `saved_at` is UTC. `kind` is `link`, `image`,
  `file` or `note`. Screenshots have a Drive link in `file_link`.
- **Reports tab** columns: `created_at, title, markdown`. Any new row appears in the app's
  Reports tab. Headings, lists, bold and links are rendered.

A weekly prompt for your agent:

> Open my "Boxit" Google Sheet. Read the rows in the Saves tab from the last 7 days. Look at the
> screenshots through their Drive links and read the links you can reach. Group everything into
> themes, say in a sentence or two what drew me to each, and suggest one next step per theme.
> Add one row to the Reports tab: the current time, the title "Week of <date>", and the report
> in markdown.

## Changing the script later

After editing `Code.gs`: **Deploy → Manage deployments → edit (pencil) → Version: New version →
Deploy**. That keeps the same Web app URL, so the phone stays connected.

## Known limits

- Saves take a second or two; Apps Script is not fast.
- Instagram and some other sites refuse previews, so those rows keep the bare link and any caption.
- Files over 20 MB are skipped. Screenshots over 8 MB save but do not preview in the app.
- The key is stored on the phone. If you lose the phone, change it: in Apps Script open
  **Project Settings → Script properties**, delete `KEY`, run `setup` again, and reconnect.
- One person, one sheet.
