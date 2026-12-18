# Security Policy for AR Map Scraper

## Supported versions

| Version | Supported |
| --- | --- |
| 2.x | Yes |

## Reporting a security problem

Please **do not open a public issue** for a security problem.

Instead, use one of these:

1. On GitHub, open the **Security** tab of this repository and choose **Report a vulnerability** (if it is available).
2. Or contact the AR Developers project maintainers through a private project channel.

Please include:

- What the problem is and why it matters
- Steps to reproduce it
- Your Chrome version and the extension version

This is a small project maintained in spare time, so replies are best effort. You will get an answer as soon as possible, and a fix will be released once the problem is understood.

## What the extension does and does not do

- It only acts on Google Maps search pages. Its standing site access is limited to `https://www.google.com/maps/*`.
- The results you collect stay in your browser (in Chrome's local extension storage) until you click **Clear**. They are not sent to the developer or to any other server.
- The only requests it makes are to Google Maps, to read the details of the places in your search, and to Google Fonts, to load the font used in the side panel.

## Why it asks for each permission

| Permission | Why |
| --- | --- |
| `activeTab` and `scripting` | To read the results list and the place details on your Google Maps tab |
| `sidePanel` | To show the extension in Chrome's side panel |
| `storage` | To keep your last results so they are still there when you reopen the panel |
| Access to `https://www.google.com/maps/*` | To work only on Google Maps pages |

If you notice the extension asking for more than this, please report it.
