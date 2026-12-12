# Archive

[Xiao Long, Feng’s personal website](https://crucifixion-fxl.github.io/Archive/) collects writing, projects and photographs.

The desktop homepage opens the About note in Quiet’s browser notebook. Select the library name in the sidebar to see its folders. **Reader** opens the published HTML version of the current item. Phones and existing article links open in that reading view directly.

In the reader, the navigation and page controls stay in place. Long articles scroll within the text column. Use Contents to jump to a section.

Click the theme button beside **Reader** to switch between Light and Dark. The reading view offers the same toggle in its navigation and article toolbar. Both views use Feishu document styling and remember the appearance in this browser. The first visit uses Light. Personal highlights in the HTML reader and personal edits in the notebook are stored locally in their respective views.

## Local preview

```sh
python3 scripts/build-quiet-library.py
python3 -m http.server 4317 --directory dist
```

Open [the homepage](http://localhost:4317/) or [the notebook’s folder view](http://localhost:4317/quiet/).

## Update the archive

Edit the content in `dist/archive.html`. Each Photography entry holds one photograph. Place the original in `dist/images/` and a small JPEG preview in `dist/images/photography/thumbs/` (the current previews are 864 pixels wide). Copy one `#photography-list` entry, give its `data-entry-id` and `data-photo-detail` the same new slug, and set the thumbnail path, original path, dimensions, alt text, title and date. Credits can be added in the caption. The index shows up to five previews per page. The original loads when a visitor opens it.

The two Iceland photographs are credited examples by Syony. Update the sample note above the list when replacing them with your own work.

Projects are curated in `#projects-list` in the same HTML file. To add one, copy a project card, give it a unique entry ID and heading ID, and update its repository link, technology line and summary. The reader shows up to five projects per page and offers a Details button when the cards cannot fit on screen. The notebook builds its Projects overview and individual notes from those cards.

Run `python3 scripts/build-quiet-library.py` to update the local notebook from the HTML. A push to `main` regenerates the notebook and publishes `dist/` with GitHub Pages.

## Notebook runtime

The desktop notebook uses [Quiet at revision 980dafa](https://github.com/s1dashu/quiet-md/tree/980dafa5964b445aec9c488d0e699a9bfab3f9bf). The static distribution includes its browser runtime, fonts and [third-party notices](dist/quiet/licenses/Archive.txt). Archive uses Lucide replacements for upstream icons with separate distribution terms.

To rebuild the runtime, install the versions listed in [the build script](scripts/build-quiet-runtime.sh) and run `bash scripts/build-quiet-runtime.sh`. Editing website content only requires the Python library build above.

## Writing Studio

Open `/Archive/studio/` or the pen in the notebook. New posts use Markdown.
The editor preserves the HTML source of older illustrated articles. The title
is a separate field. Paste or drop local PNG, JPEG, WebP or GIF files. For a
Mac with the owner's GitHub CLI already signed in, run `./Studio.command`.
This starts a loopback-only editor at http://127.0.0.1:43871/studio/.
Close the terminal to stop it. Only use this on your own computer.

On Pages, local writing needs no sign-in. For sync, select 连接 GitHub on a
trusted device and use a short-lived fine-grained token restricted to Archive
and Archive-drafts with Contents read/write. It is held in memory until the
page closes, reloads or disconnects. Anyone can open the editor. Repository
permissions control private drafts and publishing. Browser storage remains
after disconnecting. Avoid shared devices.

IndexedDB saves on input. After four idle seconds the connected editor backs
up to the private Archive-drafts repository, including referenced images
(about 6 MB total per draft). Wait for the sync status before switching
devices. Reconnect to refresh. History restores a version as an editable
draft. Export first to preserve conflicting edits. Publishing commits the
selected article and referenced images to Archive/main after confirmation.
The existing Pages workflow rebuilds Quiet. Check Actions before sharing.
Source Markdown is public after publishing. The editor stops before the
archive reaches the GitHub Contents API inline file limit of 1 MB.
