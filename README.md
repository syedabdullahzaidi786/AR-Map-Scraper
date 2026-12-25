<p align="center">
  <img src="extension/logo.webp" alt="AR Map Scraper logo" width="110">
</p>

<h1 align="center">AR Map Scraper</h1>

<p align="center">
  A modern Google Maps business-lead workspace with live analytics, advanced filters, saved runs and CSV, JSON or clipboard exports.
</p>

<p align="center"><strong>Powered By: AR Developers</strong></p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.0--beta-blue" alt="Version 1.0.0 Beta">
  <img src="https://img.shields.io/badge/Chrome-114%2B-4285F4?logo=googlechrome&logoColor=white" alt="Chrome 114 or newer">
  <img src="https://img.shields.io/badge/Manifest-V3-brightgreen" alt="Manifest V3">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License">
  <img src="https://img.shields.io/badge/contributions-welcome-orange" alt="Contributions welcome">
</p>

<p align="center">
  <img src="demo.png" alt="AR Map Scraper side panel showing scraped results next to Google Maps" width="800">
</p>

---

## Table of contents

- [What it does](#-what-it-does)
- [Features](#-features)
- [Install](#-install)
- [How to use](#-how-to-use)
- [Columns](#-the-columns)
- [Filters](#-filters)
- [Good to know](#-good-to-know)
- [Troubleshooting](#-if-something-looks-wrong)
- [Project structure](#-project-structure)
- [Contributing](#-contributing)
- [Security](#-security)
- [License](#-license)
- [Responsible use](#-please-use-responsibly)
- [Credits](#-credits)

## 🗺️ What it does

You search for businesses on Google Maps, for example "salon Korangi". The extension collects the details of every result and shows them in a table next to the map:

- name, rating and number of reviews
- phone number
- type of business
- address
- website
- a link back to the place on Google Maps

You can filter the table, then download it as a CSV file that opens in Excel or Google Sheets.

## ✨ Features

- **Side panel.** The extension lives in Chrome's side panel instead of a small popup. It stays open while you click around, so a run is no longer lost when you click somewhere else.
- **Fast detail loading.** Details are read in the background, a few places at a time, instead of opening every place one by one.
- **Progress bar and Stop button.** You can see how far the run is, and stop at any time without losing what was already found.
- **Saved results.** Close the panel, come back later, and your last results are still there.
- **No double entries.** The same business is removed when it appears more than once, using its Google Maps place ID.
- **Website Type column.** Facebook, Instagram, TikTok and similar links are marked "Social" so you can tell them apart from real company websites.
- **Useful filters.** Show only places with a phone number, only places with a real website, or only places above a minimum rating or review count.
- **Automatic CSV file names.** Downloads are named from your search, the number of rows and today's date. You can type your own name if you prefer.
- **Local-first.** Collected results stay in your browser until you click **Clear**.
- **Instant search and sorting.** Search all visible fields and sort any table column with a single click.
- **Multiple exports.** Download filtered data as CSV or JSON, or copy it directly to the clipboard.
- **Live dashboard.** Track total businesses, phone coverage and real website coverage while you work.

## 📥 Install

You need Chrome version 114 or newer. To check, type `chrome://version` in the address bar.

### Load the extension from source

1. Download or clone this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `extension` folder (the folder that contains `manifest.json`).
5. Click the puzzle-piece icon in the Chrome toolbar and pin **AR Map Scraper**.

**Updating from an older version?** Replace the old files with the new ones, then click the small reload arrow on the extension's card in `chrome://extensions`. If you changed files, reload the extension and reopen the side panel.

## 🚀 How to use

### AR-Devs-SSO Google sign-in setup

Authentication uses the ready-made public SSO service at [AR-Devs-SSO](https://github.com/syedabdullahzaidi786/AR-Devs-SSO), backed by Better Auth, Google SSO, Prisma, and Postgres.

This repository is an integration, not a copy of the SSO backend. OAuth secrets and database credentials remain in the AR-Devs-SSO Vercel project.

The live SSO URL is configured in [auth-config.js](extension/auth-config.js). The extension opens AR-Devs-SSO in a normal tab, the user signs in with Google, and the extension checks the SSO custom session endpoint:

- `GET https://ar-devs-sso.vercel.app/api/auth/get-session`

Important repository/API notes:

- The README in AR-Devs-SSO documents older/example endpoint names. The source uses Better Auth's catch-all route under `src/app/api/auth/[...betterauth]/route.ts`.
- Sign-in is initiated by the SSO web UI using Better Auth's social sign-in, not a dedicated `GET /api/auth/sign-in/google` in the source.
- Sign-out is handled by Better Auth; `/api/auth/sign-out` may require the standard Better Auth POST flow.
- The extension cannot safely treat its locally stored user object as proof of a live session; restore should verify `/api/auth/get-session`.

#### Chrome extension session limitation

Chrome MV3 session-cookie behavior must be tested in the installed extension. A normal-tab login and extension `fetch(..., { credentials: "include" })` are not guaranteed to share cookies depending on Chrome cookie partitioning, `SameSite`, extension-cookie policy, and Chrome/OS settings. If session verification remains `null`, the SSO service needs an explicit Chrome-extension bridge/authorization-code flow or bearer-token exchange; copying the session cookie or putting OAuth secrets in the extension is not recommended.

#### To use the existing live SSO

1. Confirm `https://ar-devs-sso.vercel.app` is deployed and Google sign-in works in a normal browser tab.
2. Keep `ssoUrl` set to `https://ar-devs-sso.vercel.app` in [auth-config.js](extension/auth-config.js).
3. Load/reload `extension/` in `chrome://extensions`.
4. Open the side panel and click **Sign in with Google**.
5. Complete Google sign-in in the tab opened by the extension.
6. Return to the side panel. The extension polls `/api/auth/get-session` and opens the dashboard when SSO returns a user.

#### Dashboard profile

The dashboard header has a profile button. Opening it refreshes `GET https://ar-devs-sso.vercel.app/api/auth/get-session` and displays the SSO user fields:

- name
- email
- profile image
- experience level
- access platform
- primary purpose
- onboarding status

These values come from AR-Devs-SSO and are not maintained separately by the scraper extension. If a field is absent from the live SSO response, the profile shows "Not set".

If Chrome does not return the live session to extension fetch:

1. Add a Chrome-extension callback/bridge to the AR-Devs-SSO repository (for example, a short-lived one-time authorization code).
2. Configure the bridge callback in Neon/SSO as appropriate.
3. Have the bridge validate the Better Auth session server-side and return only a short-lived, revocable token to the extension.
4. The extension stores that token and verifies it with SSO; do not expose Google or Better Auth secrets.

#### Logout and session security

- Logout uses the Better Auth sign-out operation in a temporary AR-Devs-SSO tab.
- The extension then removes AR-Devs-SSO cookies visible to Chrome and removes its local cached SSO user.
- The profile/dashboard is not opened from cached local user data; restore requires a live `get-session` response.
- OAuth/database secrets are not stored in or read from the extension.
- Only the required AR-Devs-SSO and Google profile-image hosts are granted; broad wildcard Vercel permissions should not be used for this integration.

1. Go to [Google Maps](https://www.google.com/maps) and search for what you want, for example "dentists in Lahore".
2. Click the extension icon. The side panel opens.
3. Click **Scrape Google Maps**.
4. Wait while it loads the whole list and reads the details. The bar shows the progress. Keep the Maps tab in front during the first part, while the list is loading.
5. Use the filters if you want to narrow things down.
6. Click **Download as CSV**. The file name is made for you from your search, the number of rows and today's date, for example `salon-korangi_97-results_2026-12-16.csv`. If you would rather use your own name, type it in the box first.

The table scrolls sideways and up and down, so you can see every column.

## 📋 The columns

| Column | What it shows |
| --- | --- |
| Title | The business name |
| Rating | Star rating |
| Reviews | Number of reviews |
| Phone | Exactly as Google shows it |
| Industry | Type of business, such as "Beauty salon" |
| Address | The full address |
| Website | The website Google lists for the business |
| Website Type | "Social" for Facebook, Instagram, TikTok and similar. "Website" for anything else. Empty if there is no website. |
| Google Maps Link | Opens the place on Google Maps |

## 🔎 Filters

- **Has phone:** hides places with no phone number.
- **Has real website (not social):** hides places with no website, or with only a social media page.
- **Min rating** and **Min reviews:** hide places below the number you type.

The line under the filters, such as "Showing 42 of 97", tells you how many rows match. The CSV file contains only the rows you can see.

## 💡 Good to know

- **About 120 results per search.** Google Maps does not give more than that for a single search. To cover a bigger area, run several searches, for example one for each neighbourhood, and download each one.
- **Closing the side panel stops a run.** What was already found is saved, and it comes back the next time you open the panel.
- **Phone numbers are not changed.** They appear exactly as Google lists them, with or without a country code.
- **Some places have no phone or website.** Many small businesses do not list them on Google. In that case the cell is simply empty.
- **Works best with Google Maps in English.** Parts of the page are read by their English labels.
- **If Excel changes a phone number**, for example drops the first zero, open the file through Data, then From Text/CSV, and set the Phone column to Text.
- **Your data stays in your browser.** Results are stored locally with Chrome extension storage and are not sent to the developer.

## 🛠️ If something looks wrong

| Problem | What to do |
| --- | --- |
| The Scrape button is grey | Make sure the current tab is a Google Maps search results page, not a single place. |
| "No results were visible" | If a place's details are open, click the Back arrow in Maps and try again. |
| Phone or website columns are empty for most places | Google may have changed its page or request format. Please open an issue with a made-up example, not real scraped data. |
| "Google is slowing requests down" | Wait a few minutes and try again. If it keeps happening, lower `CONCURRENCY` near the top of `extension/sidepanel.js`. |
| The extension changed but Chrome still shows old behaviour | Reload the extension from `chrome://extensions`, then close and reopen the side panel. |

## 📁 Project structure

```text
google-maps-easy-scrape/
├── extension/          # Chrome extension source (load this folder as unpacked)
│   ├── manifest.json   # Extension settings
│   ├── background.js   # Opens the side panel from the toolbar icon
│   ├── sidepanel.html  # Side panel UI
│   ├── sidepanel.js    # Scraping flow, state, rendering, save/filter
│   ├── logic.js        # Helpers for filters, website labels, dedupe, CSV
│   └── logo.webp       # AR Map Scraper and extension icon
├── .github/            # Issue/PR templates and CI workflow
├── demo.png            # README screenshot
├── README.md
└── LICENSE / CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / CODE_OF_CONDUCT.md
```

## 🤝 Contributing

Contributions are welcome through issues and pull requests. Keep changes focused, use plain JavaScript, and test on a real Google Maps search page before opening a PR.

For setup steps, testing checklist, code guidelines, and pull request rules, read [CONTRIBUTING.md](CONTRIBUTING.md). Community expectations are in [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), security reports should follow [SECURITY.md](SECURITY.md), and contributions are shared under the [MIT License](LICENSE).

## 🔐 Security

Please do **not** open a public issue for a security problem. Read [SECURITY.md](SECURITY.md) to learn how to report it privately.

The extension only requests the permissions it needs:

| Permission | Why |
| --- | --- |
| `activeTab` and `scripting` | To read the results list and place details on your Google Maps tab |
| `sidePanel` | To show the extension in Chrome's side panel |
| `storage` | To keep your last results so they are there when you reopen the panel |
| `https://www.google.com/maps/*` | To work only on Google Maps pages |

## 📄 License

This project is released under the [MIT License](LICENSE). By contributing, you agree that your contribution can be shared under the same license.

## ⚖️ Please use responsibly

Collecting data from Google Maps may go against Google's terms of service. Phone numbers and names of individuals can count as personal data, and many countries have rules about contacting people for marketing. You are responsible for how you use what you collect.

## 🙌 Attribution

Powered By: **AR Developers**
"# AR-Map-Scraper" 
