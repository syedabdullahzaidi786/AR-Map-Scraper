# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [1.0.0 Beta] - 2026-12-18

### Added
- Rebranded the extension as **AR Map Scraper** with a professional dashboard interface.
- Added live business, phone and website statistics.
- Added instant text search across names, addresses, phones and websites.
- Added sortable table columns.
- Added JSON export and clipboard copy for filtered results.
- Improved status, progress and empty-state feedback.

## [2.0.0] - 2026-12-16

First public release.

### Added
- Chrome side panel with a full table that scrolls sideways and up and down, with a fixed header row.
- Reads the name, rating, review count, phone, business type, address, website and Google Maps link of each place.
- Scrolls the results list automatically so every available result is loaded.
- Fast loading of place details, using the same request Google Maps makes when you open a place.
- Progress bar and a Stop button.
- Results are saved and come back when you reopen the panel. A Clear button removes them.
- Duplicate businesses are removed, matched by place ID.
- "Website Type" column that marks Facebook, Instagram, TikTok and similar links as "Social".
- Filters: has phone, has real website, minimum rating, minimum reviews. They apply to the table and the CSV.
- CSV download with automatic file names such as `salon-korangi_97-results_2026-12-16.csv`, unless you type your own.
- Tests for the helper functions, a README, the MIT license, and contributor files.
