# Archive

[Xiao Long, Feng’s personal website](https://crucifixion-fxl.github.io/Archive/) collects writing, projects and photographs.

The homepage opens About in the same reader on desktop and mobile. Select **Writing** to browse folders and read articles. Existing article links still open directly.

The theme and personal highlights are saved in the browser.

## Local preview

```sh
python3 -m http.server 4317 --directory dist
```

Open [the homepage](http://localhost:4317/).

## Update the archive

Edit the content in `dist/archive.html`. Each entry in `#photography-list` is one album. Copy an entry and give it a unique `data-entry-id` matching the first figure’s `data-photo-detail`. The first figure provides the cover thumbnail, album title and opening image. Add one figure per additional photo inside the same template in scroll order. Include image dimensions, alt text and any required credits. The index shows five covers per page. Keep the source and license links with the Iceland sample photos.

Projects are curated in `#projects-list` in the same HTML file. To add one, copy a project card, give it a unique entry ID and heading ID, and update its repository link, technology line and summary. The reader shows up to five projects per page and offers a Details button when the cards cannot fit on screen.

A push to `main` publishes `dist/` directly via GitHub Pages.
