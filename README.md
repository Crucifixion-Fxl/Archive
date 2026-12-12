# Archive

[Xiao Long, Feng’s personal website](https://crucifixion-fxl.github.io/Archive/) collects writing, projects and photographs.

The homepage opens About in the same reader on desktop and mobile. Select **Writing** to browse folders or **Writing Studio** at the bottom of the desktop sidebar to edit articles. Existing article links still open directly.

The theme and personal highlights are saved in the browser.

## Local preview

```sh
python3 -m http.server 4317 --directory dist
```

Open [the homepage](http://localhost:4317/).

## Update the archive

Edit the content in `dist/archive.html`. Each Photography entry holds one photograph. Place the original in `dist/images/` and a small JPEG preview in `dist/images/photography/thumbs/` (the current previews are 864 pixels wide). Copy one `#photography-list` entry, give its `data-entry-id` and `data-photo-detail` the same new slug, and set the thumbnail path, original path, dimensions, alt text, title and date. Credits can be added in the caption. The index shows up to five previews per page. The original loads when a visitor opens it.

The two Iceland photographs are credited examples by Syony. Update the sample note above the list when replacing them with your own work.

Projects are curated in `#projects-list` in the same HTML file. To add one, copy a project card, give it a unique entry ID and heading ID, and update its repository link, technology line and summary. The reader shows up to five projects per page and offers a Details button when the cards cannot fit on screen.

A push to `main` publishes `dist/` directly via GitHub Pages.

## Writing Studio

Open `/Archive/studio/` or use the desktop sidebar. New posts use Markdown.
The editor preserves the HTML source of older illustrated articles. The title
is a separate field. Paste or drop local PNG, JPEG, WebP or GIF files. For a
Mac with the owner's GitHub CLI already signed in, run `./Studio.command`.
This starts a loopback-only editor at http://127.0.0.1:43871/studio/.
Close the terminal to stop it. Only use this on your own computer.

On Pages, local writing needs no sign-in. To publish, select 连接 GitHub on a
trusted device and use a short-lived fine-grained token with Contents
read/write on Archive. Include Archive-drafts for private draft sync. If the
private repository is unavailable, drafts stay local and you can still
confirm publication. By default the token stays in memory for this page.
Selecting 记住这台设备 saves the token encrypted in IndexedDB alongside a
non-exportable key. The same browser profile reconnects and syncs drafts on
startup. Publishing still requires confirmation. Anyone using the profile
or running scripts on the same origin can use that access. Avoid shared
devices. Use GitHub · 已记住 → 断开并清除令牌 to remove the saved login.
Local drafts remain.

For password protection choose GitHub · 已记住 → 设置发布密码. This replaces
the stored key with a random salt and re-encrypts the token using AES-GCM
with a key derived from the password (PBKDF2-SHA256, 600,000 iterations).
The editor locks immediately and on reload. Unlocking enables draft sync
until lock or reload. Publishing prompts for the password each time.
Use a unique long passphrase. A forgotten password requires clearing the
login and entering the token again. This setting applies only to this
browser profile and does not change the local Mac CLI bridge. Revoke the token on GitHub to invalidate all copies.

IndexedDB saves on input. After four idle seconds the connected editor backs
up to the private Archive-drafts repository, including referenced images
(about 6 MB total per draft). Wait for the sync status before switching
devices. Reconnect to refresh. History restores a version as an editable
draft. Export first to preserve conflicting edits. Publishing commits the
selected article and referenced images to Archive/main after confirmation.
Check Actions before sharing.
Source Markdown is public after publishing. The editor stops before the
archive reaches the GitHub Contents API inline file limit of 1 MB.

### Removing a document

Use the trash icon on a document row or the top-right menu. Confirm the
title and scope. Deleting a local-only draft removes it from this browser.
Deleting a synced draft requires GitHub and removes its private file and this
browser's copy. Copies on other devices are not remotely erased. Deleting a
published article removes its listing and body in one commit and leaves
drafts, image files and Git history intact. Wait for Pages to deploy.
