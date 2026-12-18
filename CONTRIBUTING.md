# Contributing to AR Map Scraper

Thank you for wanting to help! This project is small and friendly, and every kind of help is welcome: bug reports, ideas, fixes, better wording in the README, or testing on a different language or country.

## Ways to help

- **Report a bug.** Something broke or the data looks wrong. Open an issue and choose "Bug report".
- **Suggest an idea.** Open an issue and choose "Feature request".
- **Fix something or add a feature.** Send a pull request (steps below).
- **Improve the words.** Clearer README text is a real contribution.
- **Test in other places.** Maps in other languages or countries can behave differently. Tell us what you find.

Before opening an issue, take a quick look at the existing ones. Your problem may already be reported.

**Please never paste scraped data or personal details** (phone numbers, names, addresses of real people) into an issue or pull request. A made-up example is fine.

## Set it up on your computer

There is nothing to install and no build step.

1. Fork this repository and download your copy.
2. Open `chrome://extensions` in Chrome (version 114 or newer).
3. Turn on **Developer mode** and click **Load unpacked**. Choose the `extension` folder (the folder that contains `manifest.json`).
4. Open a Google Maps search page and click the extension icon. The side panel opens.

After you change a file, click the reload arrow on the extension's card in `chrome://extensions`, then close and reopen the side panel.

## What is in the project

| File | What it does |
| --- | --- |
| `extension/manifest.json` | The extension's settings and permissions |
| `extension/background.js` | Makes the toolbar icon open the side panel |
| `extension/sidepanel.html` | The look of the side panel |
| `extension/sidepanel.js` | The panel's behavior, plus the small functions that run inside the Maps page |
| `extension/logic.js` | Plain helpers: website labels, duplicates, filters, CSV, file names |
| `extension/logo.webp` | The AR Map Scraper logo and extension icon |

## Checking your change

The code that runs on the Maps page needs a real Google Maps tab, so please try every change by hand:

1. Search for something with 30 or more results.
2. Click **Scrape Google Maps** and let it finish. Check that phone, website and address are filled in where Maps shows them.
3. Try **Stop** halfway, and try the filters.
4. Close and reopen the panel. Your results should come back.
5. Download the CSV and open it.

## How the data is read (for developers)

1. **The list.** The panel scrolls the results list until Google stops loading more. It then reads the title, rating, review count, link and place ID of each result from the page.
2. **The details.** For each place, the panel sends the same request Maps itself sends when you open a place (`/maps/preview/place`), with that place's ID and name swapped in. The answer is a set of nested lists with no labels, so values are read by position:

| Field | Position |
| --- | --- |
| Name | `[6][11]` |
| Phone | `[6][178][0][0]` |
| Website | `[6][7][0]` |
| Address | `[6][39]` |
| Category | `[6][13][0]` |
| Rating | `[6][4][7]` |
| Review count | `[6][4][8]` |

These positions are not documented by Google and can change at any time. If most phone or website cells suddenly come back empty:

1. Open a Maps search page, click one result, then click the Back arrow.
2. Open the browser console (F12) and inspect the most recent `/maps/preview/place?` request in the Network tab.
3. Open an issue with what you find. Remove anything personal first.

## Code guidelines

- Plain JavaScript. No frameworks and no build tools.
- In `sidepanel.js`, everything below the line that says "runs INSIDE the Google Maps page" is sent to the page as text. Those functions must be fully self-contained. They cannot use variables from outside or anything from `logic.js`.
- Put plain helper logic in `logic.js` and add a test for it.
- Phone numbers are shown exactly as Google returns them. Please do not reformat them.
- Be gentle with Google. Do not raise `CONCURRENCY` or `CHUNK_SIZE` by default without testing for rate limiting.
- Do not add new permissions to `manifest.json` unless you really need them, and explain why in your pull request.
- Keep text shown to users in plain, simple English.

## Sending a pull request

1. Fork the repository and create a branch with a short name, such as `fix-empty-phone` or `add-hours-column`.
2. Make a small, focused change. Several small pull requests are easier to review than one big one.
3. Try your change by hand on Google Maps using the checklist above.
4. If users will notice the change, add a line to `CHANGELOG.md` and update the README if needed.
5. Open the pull request and fill in the short checklist.

Write commit messages in the present tense and keep them short, for example "Fix empty phone column on listings with no address".

## Your contribution and the license

By sending a contribution you agree that it can be shared under the project's [MIT License](LICENSE).

## Be kind

Everyone taking part is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md). For security problems, please read [SECURITY.md](SECURITY.md) instead of opening a public issue.
