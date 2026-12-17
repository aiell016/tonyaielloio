# Anthony Aiello’s portfolio

A static HTML and CSS portfolio of software projects, community websites. Pages, project filters and screenshot links work with JavaScript disabled. A small script collapses the navigation on narrow screens.

```sh
npm ci
npm run serve
```

Open `http://127.0.0.1:8080/` for a local preview. Run `npm run lint` for JavaScript syntax checks and `npm test` to build the site and check the actual HTML, project destinations, internal links, page metadata and sitemap.

## GitHub Actions and InterServer

The **Portfolio CI and deployment** workflow runs npm ci, npm run lint, and npm test on Node 24. It checks pushes to master and pull requests targeting master. A successful master build publishes the portfolio to `https://tony.aiello.io` over explicit FTPS. Deployments require only the canonical hostname.

### Hosting configuration

InterServer DirectAdmin serves the portfolio from the `public_html` folder for `tony.aiello.io`. In GitHub **Settings → Environments → InterServerPreviewTonyAielloio**, configure these environment secrets:

| Secret | Value |
| --- | --- |
| INTERSERVER_FTPS_USER | InterServer FTPS username with access to the tony.aiello.io document root |
| INTERSERVER_FTPS_PASSWORD | InterServer FTPS password |

The workflow uses stillmatter3d.com on port 21 with TLS and certificate validation. It verifies the destination directory and checks each uploaded file's SHA-256 digest before renaming the temporary upload into place. To publish, merge into master or manually run the [portfolio workflow](https://github.com/aiell016/tonyaielloio/actions/workflows/portfolio.yml) on master. Revert a commit to roll back a content change.

## Manual publishing on Apache

`npm run build` writes the deployable site to `dist/`. Publish its contents, including `.htaccess`, at the document root for `tony.aiello.io`. The production output contains an HTML document for every project and main page. Open `/projects` and refresh a project detail page to check direct navigation after deployment.

## Update the portfolio

Edit project descriptions, links, and screenshot descriptions in `src/data/projects.json`. Put web-ready images in `public/media/`. The HTML templates in `src/templates/` use EJS at build time. Edit page titles and descriptions in `src/data/pages.js`. For projects with multiple website destinations, set each screenshot’s `site` to the matching link’s `id`. The build generates canonical URLs, structured data, `sitemap.xml` and `robots.txt`.

Native apps can list one or more `mobileDownloads` in their project entry. Give each a platform-specific button label and the actual public TestFlight, store, or signed APK URL. While an invitation is pending, use a null URL and a short `pending` message. Cards and project pages share this setting.

Edit the Let’s Talk link in `src/data/profile.js` and its portfolio page in `src/templates/contact.html`.

## Consulting on Aiello.io

Update the public [Consulting page](https://aiello.io/consulting/), [workshop rates](https://aiello.io/consulting/workshops/) and five workshop guides in the aiello.io site. Keep topic names and slugs aligned with `workshopTopics` in `src/data/pages.js` and the allowed form values in `public/workshop-inquiry.php`. The portfolio links to selected work at `https://aiello.io/consulting/#featured`.

The portfolio build omits Consulting from its navigation and sitemap. Publish the new pages and verify the inquiry form before activating the permanent redirects in `public/.htaccess`. Keep those rules ahead of the general HTTPS and directory rules because older files can remain on the server after an upload. The public paths retain their query strings and browsers carry over fragments. Old `?manage=1` calendar links stay on the portfolio host at [workshop administration](https://tony.aiello.io/workshop-request/?manage=1#manage).

Run `npm test` to check every published workshop slug and the contact form markup. The local static preview skips Apache rewrites. On the host, verify that the first two requests return permanent redirects to aiello.io, the third redirects to the portfolio’s workshop administration page and the fourth returns the contact page.

```sh
curl -sSI https://tony.aiello.io/consulting/
curl -sSI 'https://tony.aiello.io/consulting/workshops/?topic=generative-ai'
curl -sSI 'https://tony.aiello.io/consulting/workshops/?manage=1'
curl -sSI https://tony.aiello.io/contact/
```

## Corporate workshop inquiry (summer 2027)

The public rates page embeds the inquiry form from `https://tony.aiello.io/workshop-request/`. The workshop form and Let’s Talk share the same `/workshop-inquiry.php` endpoint on the portfolio host. Keep the private calendar state there so existing reservations and blocks remain available. Inquiries with selected dates can hold them for 24 hours pending approval. No payment is collected.

The new form requires PHP 7.4+ with session support, cURL and a configured local mail transport. Cloudflare Turnstile is verified server-side against the widget hostname `tony.aiello.io` and action `workshop_inquiry`. Create a widget for that hostname. Install a private `workshop-inquiry-config.php` **one directory above the portfolio document root**, never in Git or the public web directory, with owner-only permissions. Create an owner-only writable state directory alongside it. Example structure (placeholders only):

```php
<?php
return [
    'enabled' => false, // Enable only after confirmed recipient, mail transport and widget setup.
    'site_key' => 'PUBLIC_WIDGET_SITE_KEY',
    'secret_key' => 'PRIVATE_WIDGET_SECRET',
    'recipient' => 'CONFIRMED_RECEIVING_MAILBOX',
    'sender' => 'AUTHORIZED_LOCAL_FROM_MAILBOX',
    'state_dir' => __DIR__ . '/workshop-inquiry-state'
];
```

The form stays hidden when the private configuration or required services are missing. The endpoint limits input size and attempts, validates fields, binds requests to a same-origin session, verifies Turnstile, and prevents user-specified mail recipients. Set enabled to true for a controlled synthetic test, then verify mail transport and deliverability to the confirmed mailbox with a synthetic inquiry before opening for business; consider a Cloudflare rate-limiting rule for `/workshop-inquiry.php`. No actual form data is needed in the repository. Do not collect payment information, credentials, confidential datasets or source code.
