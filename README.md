# Personal site

A static personal website with writing, projects, and photography.

Website: https://crucifixion-fxl.github.io/personal-site/

## Local preview

Run `python3 -m http.server 4317 --directory dist`, then open http://localhost:4317/.

## Publishing

Edit `dist/index.html` and assets in `dist/images/`. Commit and push to `main`.
GitHub Actions publishes only `dist/` to GitHub Pages. `.openai/hosting.json` is retained from the previous hosting setup and is not included in the published website.

The credited Iceland photographs remain layout samples; their source and license links are included in their captions.
