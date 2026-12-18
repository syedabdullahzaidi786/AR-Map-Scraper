// Small helper functions used by the side panel.
// Kept in their own file so they can be tested without a browser.
(function () {
    // Columns shown in the table and written to the CSV (label, field name)
    var COLUMNS = [
        ['Title', 'title'],
        ['Rating', 'rating'],
        ['Reviews', 'reviewCount'],
        ['Phone', 'phone'],
        ['Industry', 'industry'],
        ['Address', 'address'],
        ['Website', 'companyUrl'],
        ['Website Type', 'websiteType'],
        ['Google Maps Link', 'href']
    ];

    // Links that belong to social networks, messaging apps or "link in bio" pages
    var SOCIAL_DOMAINS = [
        'facebook.com', 'fb.com', 'fb.me', 'instagram.com', 'tiktok.com',
        'twitter.com', 'x.com', 'threads.net', 'youtube.com', 'youtu.be',
        'pinterest.com', 'snapchat.com',
        'whatsapp.com', 'wa.me', 't.me', 'telegram.me',
        'linktr.ee', 'beacons.ai', 'bio.link', 'linkin.bio'
    ];

    // "Social" for social links, "Website" for everything else, "" when there is no usable link
    function classifyWebsite(url) {
        if (!url) return '';
        var parsed;
        try {
            parsed = new URL(url);
        } catch (e) {
            try { parsed = new URL('https://' + url); } catch (e2) { return ''; }
        }
        var host = parsed.hostname.toLowerCase();
        if (!host || host.indexOf('.') === -1) return '';
        for (var i = 0; i < SOCIAL_DOMAINS.length; i++) {
            var d = SOCIAL_DOMAINS[i];
            if (host === d || host.endsWith('.' + d)) return 'Social';
        }
        return 'Website';
    }

    // "(1,845)" -> 1845, "1.2K" -> 1200, "" -> 0
    function parseReviewCount(value) {
        if (value == null) return 0;
        var s = String(value).replace(/[()\s,]/g, '');
        var m = s.match(/^([\d.]+)([kK])?$/);
        if (!m) return 0;
        var n = parseFloat(m[1]);
        if (isNaN(n)) return 0;
        if (m[2]) n = n * 1000;
        return Math.round(n);
    }

    // Keep the first listing for each place ID (falls back to the link when there is no ID)
    function dedupeByPlaceId(items) {
        var seen = {};
        var out = [];
        items.forEach(function (it) {
            var key = it.fid || it.href;
            if (!key) { out.push(it); return; }
            if (seen[key]) return;
            seen[key] = true;
            out.push(it);
        });
        return out;
    }

    // filters: { hasPhone, realWebsite, minRating, minReviews }
    function applyFilters(items, f) {
        f = f || {};
        return items.filter(function (it) {
            if (f.hasPhone && !it.phone) return false;
            if (f.realWebsite && it.websiteType !== 'Website') return false;
            if (f.minRating && !(parseFloat(it.rating) >= f.minRating)) return false;
            if (f.minReviews && !(parseReviewCount(it.reviewCount) >= f.minReviews)) return false;
            return true;
        });
    }

    function quote(value) {
        var s = value == null ? '' : String(value);
        return '"' + s.replace(/"/g, '""') + '"';
    }

    // Phone numbers and every other value are written exactly as they are stored.
    function toCsv(items) {
        var lines = [COLUMNS.map(function (c) { return quote(c[0]); }).join(',')];
        items.forEach(function (it) {
            lines.push(COLUMNS.map(function (c) { return quote(it[c[1]]); }).join(','));
        });
        return lines.join('\n');
    }

    // "/maps/search/salon+Korangi/@24.8,67.1,13z" -> "salon Korangi"
    function queryFromUrl(url) {
        var m = String(url || '').match(/\/maps\/search\/([^\/@?]+)/);
        if (!m) return '';
        var text = m[1].replace(/\+/g, ' ');
        try { text = decodeURIComponent(text); } catch (e) {}
        return text.trim();
    }

    function slug(text) {
        return String(text || '')
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 50)
            .replace(/-+$/, '');
    }

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    // e.g. "salon-korangi_97-results_2026-12-16.csv"
    function makeFileName(query, count, date) {
        date = date || new Date();
        var day = date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
        var parts = [slug(query) || 'google-maps'];
        if (count > 0) parts.push(count + '-results');
        parts.push(day);
        return parts.join('_') + '.csv';
    }

    // A name the user typed: made safe for a file, ".csv" added. Empty input -> "".
    function customFileName(input) {
        var base = String(input || '').trim().replace(/\.csv$/i, '');
        base = base.replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '').toLowerCase();
        return base ? base + '.csv' : '';
    }

    // Search across the most useful business fields.
    function searchItems(items, text) {
        var q = String(text || '').trim().toLowerCase();
        if (!q) return items;
        return items.filter(function (it) {
            return [it.title, it.rating, it.reviewCount, it.phone, it.industry,
                it.address, it.companyUrl, it.websiteType, it.href]
                .join(' ').toLowerCase().includes(q);
        });
    }

    // Sort a copy without mutating the stored results.
    function sortItems(items, field, direction) {
        var dir = direction === 'desc' ? -1 : 1;
        return items.slice().sort(function (a, b) {
            var av = a[field] == null ? '' : a[field];
            var bv = b[field] == null ? '' : b[field];
            if (field === 'rating') { av = parseFloat(av) || 0; bv = parseFloat(bv) || 0; }
            if (field === 'reviewCount') { av = parseReviewCount(av); bv = parseReviewCount(bv); }
            if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
            return String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: 'base' }) * dir;
        });
    }

    var api = {
        COLUMNS: COLUMNS,
        queryFromUrl: queryFromUrl,
        makeFileName: makeFileName,
        customFileName: customFileName,
        classifyWebsite: classifyWebsite,
        parseReviewCount: parseReviewCount,
        dedupeByPlaceId: dedupeByPlaceId,
        applyFilters: applyFilters,
        searchItems: searchItems,
        sortItems: sortItems,
        toCsv: toCsv
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    } else {
        globalThis.MapsLogic = api;
    }
})();
