# Anthony Aiello’s portfolio

A static HTML and CSS portfolio of software projects, community websites. Pages, project filters and screenshot links work with JavaScript disabled. A small script collapses the navigation on narrow screens.

```sh
npm ci
npm run serve
```

Open `http://127.0.0.1:8080/` for a local preview. Run `npm run lint` for JavaScript syntax checks and `npm test` to build the site and check the actual HTML, project destinations, internal links, page metadata and sitemap.

## GitHub Actions and InterServer

The **Portfolio CI and deployment** workflow runs npm ci, npm run lint, and npm test on Node 24. It checks pushes to master and pull requests targeting master. A successful master build publishes the portfolio to `https://tony.aiello.io` over explicit FTPS. The former `tony.stillmatter3d.com` address permanently redirects to the matching page on `tony.aiello.io` and carries the query string forward.

### Hosting configuration

InterServer DirectAdmin serves the portfolio from the `public_html` folder for `tony.aiello.io`. The `public_html` folder for `tony.stillmatter3d.com` serves the redirect. In GitHub **Settings → Environments → InterServerPreviewTonyAielloio**, configure these environment secrets:

| Secret | Value |
| --- | --- |
| INTERSERVER_FTPS_USER | InterServer FTPS username with access to both document roots |
| INTERSERVER_FTPS_PASSWORD | InterServer FTPS password |

The workflow uses stillmatter3d.com on port 21 with TLS and certificate validation. It verifies the destination directory and checks each uploaded file's SHA-256 digest before renaming the temporary upload into place. To publish, merge into master or manually run the [portfolio workflow](https://github.com/aiell016/tonyaielloio/actions/workflows/portfolio.yml) on master. Revert a commit to roll back a content change.

## Manual publishing on Apache

`npm run build` writes the deployable site to `dist/`. Publish its contents, including `.htaccess`, at the document root for `tony.aiello.io`. The production output contains an HTML document for every project and main page. Open `/projects` and refresh a project detail page to check direct navigation after deployment.

## Update the portfolio

Edit project descriptions, links, and screenshot descriptions in `src/data/projects.json`. Put web-ready images in `public/media/`. The HTML templates in `src/templates/` use EJS at build time. Edit page titles and descriptions in `src/data/pages.js`. For projects with multiple website destinations, set each screenshot’s `site` to the matching link’s `id`. The build generates canonical URLs, structured data, `sitemap.xml` and `robots.txt`.

Native apps can list one or more `mobileDownloads` in their project entry. Give each a platform-specific button label and the actual public TestFlight, store, or signed APK URL. While an invitation is pending, use a null URL and a short `pending` message. Cards and project pages share this setting.

The public contact address is in `src/data/profile.js`.
