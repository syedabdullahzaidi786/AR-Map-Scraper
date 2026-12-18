// ---------------- SETTINGS ----------------
var CHUNK_SIZE = 10;     // listings read per step (also how often the table updates)
var CONCURRENCY = 5;     // requests at the same time inside a step
var STORAGE_KEY = 'lastRun';
// Fallback request template, only used if the page has not made a fresh one.
var EMBEDDED_TEMPLATE = "https://www.google.com/maps/preview/place?authuser=0&hl=en&pb=!1m21!1s0x3eb33b76672a9f53%3A0x7fd67632ad48a7cb!3m9!1m3!1d5301.169790567266!2d67.16871311545206!3d24.83578990296573!2m0!3m2!1i819!2i772!4f13.1!4m2!3d24.8309936!4d67.1634059!15m6!1m5!1s0x3eb33b76672a9f53%3A0x7fd67632ad48a7cb!4s%2Fg%2F11t1lmcmmw!5sChIJU58qZ3Y7sz4Ry6dIrTJ21n8!6s16778720949019612302!7s118178135396399947053!6ssalons!12m4!2m3!1i360!2i120!4i8!13m57!2m2!1i203!2i100!3m2!2i4!5b1!6m6!1m2!1i86!2i86!1m2!1i408!2i240!7m33!1m3!1e1!2b0!3e3!1m3!1e2!2b1!3e2!1m3!1e2!2b0!3e3!1m3!1e8!2b0!3e3!1m3!1e10!2b0!3e3!1m3!1e10!2b1!3e2!1m3!1e10!2b0!3e4!1m3!1e9!2b1!3e2!2b1!9b0!15m8!1m7!1m2!1m1!1e2!2m2!1i195!2i195!3i20!14m2!1sLAkha5-1Jorui-gPw_Pz2QM!7e81!15m112!1m29!4e2!13m9!2b1!3b1!4b1!6i1!8b1!9b1!14b1!20b1!25b1!18m17!3b1!4b1!5b1!6b1!9b1!13b1!14b1!17b1!20b1!21b1!22b1!30b1!32b1!33m1!1b1!34b1!36e2!10m1!8e3!11m1!3e1!17b1!20m2!1e3!1e6!24b1!25b1!26b1!27b1!29b1!30m1!2b1!36b1!37b1!39m3!2m2!2i1!3i1!43b1!52b1!54m1!1b1!55b1!56m1!1b1!61m2!1m1!1e1!65m5!3m4!1m3!1m2!1i224!2i298!72m22!1m8!2b1!5b1!7b1!12m4!1b1!2b1!4m1!1e1!4b1!8m10!1m6!4m1!1e1!4m1!1e3!4m1!1e4!3sother_user_google_review_posts__and__hotel_and_vr_partner_review_posts!6m1!1e1!9b1!89b1!90m2!1m1!1e2!98m4!1b1!2b1!3b1!6b0!103b1!113b1!114m3!1b1!2m1!1b1!117b1!122m1!1b1!126b1!127b1!128m1!1b1!21m0!22m2!1e81!8e4!29m0!30m6!3b1!6m1!2b1!7m1!2b1!9b1!34m3!7b1!10b1!14b1!37i807!38sCgZzYWxvbnNaCCIGc2Fsb25zkgEMYmVhdXR5X3NhbG9umgFEQ2k5RFFVbFJRVU52WkVOb2RIbGpSamx2VDJ4U1MyVlhXa1JYVldSNlRsZGFabVZYU1RCYWVtaEtUVE5vTlZsc1JSQULgAQD6AQQIABA_!39sLavish+Women+Salon+Korangi+No+5!41b1&q=Lavish%20Women%20Salon%20Korangi%20No%205";
// ------------------------------------------

var state = {
    items: [],
    running: false,
    stopRequested: false,
    tabClosed: false,
    runTabId: null,
    failed: 0,
    templateSource: '',
    query: ''
};
var els = {};
var sortState = { field: '', direction: 'asc' };

document.addEventListener('DOMContentLoaded', init);

function init() {
    ['actionButton', 'stopButton', 'downloadCsvButton', 'downloadJsonButton', 'copyButton',
     'clearButton', 'dedupeButton', 'filenameInput', 'message', 'tabHint', 'progressWrap', 'progressBar',
     'count', 'resultsTable', 'fPhone', 'fSite', 'fRating', 'fReviews', 'textSearch',
     'statTotal', 'statPhone', 'statSite', 'statRating'].forEach(function (id) {
        els[id] = document.getElementById(id);
    });

    els.actionButton.addEventListener('click', run);
    els.stopButton.addEventListener('click', function () {
        state.stopRequested = true;
        setMessage('Stopping safely...');
    });
    els.downloadCsvButton.addEventListener('click', downloadFiltered);
    els.downloadJsonButton.addEventListener('click', downloadJson);
    els.copyButton.addEventListener('click', copyResults);
    els.clearButton.addEventListener('click', clearResults);
    els.dedupeButton.addEventListener('click', dedupeResults);
    ['fPhone', 'fSite'].forEach(function (id) { els[id].addEventListener('change', render); });
    ['fRating', 'fReviews', 'textSearch'].forEach(function (id) { els[id].addEventListener('input', render); });

    chrome.tabs.onActivated.addListener(refreshTabHint);
    chrome.tabs.onUpdated.addListener(function (tabId, info) {
        if (info.url || info.status === 'complete') refreshTabHint();
    });
    chrome.tabs.onRemoved.addListener(function (tabId) {
        if (state.running && tabId === state.runTabId) {
            state.tabClosed = true;
            state.stopRequested = true;
        }
    });

    setupWelcomeAndTools();
    refreshTabHint();
    render();
    restoreSaved();
}

function setupWelcomeAndTools() {
    var welcome = document.getElementById('welcomePage');
    var start = document.getElementById('welcomeStart');
    var countdown = document.getElementById('welcomeCountdown');
    var seconds = 10;
    var timer = null;

    var closeWelcome = function () {
        if (timer) clearInterval(timer);
        if (welcome) welcome.classList.add('hidden');
    };

    if (start) start.addEventListener('click', closeWelcome);
    timer = setInterval(function () {
        seconds--;
        if (countdown) countdown.textContent = '(' + seconds + 's)';
        if (seconds <= 0) closeWelcome();
    }, 1000);

    var themeToggle = document.getElementById('themeToggle');
    if (themeToggle) themeToggle.addEventListener('click', function () { document.body.classList.toggle('dark'); });

    var resetFilters = document.getElementById('resetFilters');
    if (resetFilters) resetFilters.addEventListener('click', function () {
        ['textSearch','fRating','fReviews','fPhone','fSite'].forEach(function (id) {
            var el = document.getElementById(id);
            if (!el) return;
            if (el.type === 'checkbox') el.checked = false; else el.value = '';
            el.dispatchEvent(new Event(el.type === 'checkbox' ? 'change' : 'input', { bubbles: true }));
        });
    });
}


// ---------- small helpers ----------

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function setMessage(text) { els.message.textContent = text; }

// pct = null -> moving bar (unknown length), number -> filled bar, 'hide' -> hidden
function setProgress(pct) {
    if (pct === 'hide') {
        els.progressWrap.hidden = true;
        return;
    }
    els.progressWrap.hidden = false;
    if (pct === null) {
        els.progressBar.classList.add('indeterminate');
        els.progressBar.style.width = '';
    } else {
        els.progressBar.classList.remove('indeterminate');
        els.progressBar.style.width = Math.max(0, Math.min(100, pct)) + '%';
    }
}

function isMapsSearch(url) {
    return !!url && url.indexOf('://www.google.com/maps/search') !== -1;
}

async function getActiveTab() {
    var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs && tabs[0];
}

function safeHref(url) {
    return /^https?:\/\//i.test(url || '') ? url : '';
}

function getFilters() {
    return {
        hasPhone: els.fPhone.checked,
        realWebsite: els.fSite.checked,
        minRating: parseFloat(els.fRating.value) || 0,
        minReviews: parseInt(els.fReviews.value, 10) || 0
    };
}

function shownItems() {
    var shown = MapsLogic.applyFilters(state.items, getFilters());
    shown = MapsLogic.searchItems(shown, els.textSearch ? els.textSearch.value : '');
    if (sortState.field) shown = MapsLogic.sortItems(shown, sortState.field, sortState.direction);
    return shown;
}


// ---------- tab hint ----------

async function refreshTabHint() {
    if (state.running) return;
    var tab = await getActiveTab();
    var ok = !!tab && isMapsSearch(tab.url);

    els.tabHint.textContent = '';
    if (ok) {
        els.tabHint.textContent = 'Google Maps search page detected.';
    } else {
        els.tabHint.appendChild(document.createTextNode('Open a Google Maps search page to start. '));
        var a = document.createElement('a');
        a.href = 'https://www.google.com/maps/search/';
        a.target = '_blank';
        a.rel = 'noopener';
        a.textContent = 'Go to Google Maps Search.';
        els.tabHint.appendChild(a);
    }
    els.actionButton.disabled = !ok;
}


// ---------- table ----------

function render() {
    var shown = shownItems();
    var table = els.resultsTable;
    while (table.firstChild) table.removeChild(table.firstChild);

    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    MapsLogic.COLUMNS.forEach(function (col) {
        var th = document.createElement('th');
        th.textContent = col[0];
        th.className = 'sortable';
        if (sortState.field === col[1]) {
            th.className += sortState.direction === 'asc' ? ' sorted-asc' : ' sorted-desc';
        }
        th.addEventListener('click', function () {
            if (sortState.field === col[1]) {
                sortState.direction = sortState.direction === 'asc' ? 'desc' : 'asc';
            } else {
                sortState.field = col[1];
                sortState.direction = 'asc';
            }
            render();
        });
        headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');
    if (!shown.length) {
        var empty = document.createElement('tr');
        empty.className = 'empty-row';
        var emptyTd = document.createElement('td');
        emptyTd.colSpan = MapsLogic.COLUMNS.length;
        emptyTd.textContent = state.items.length ? 'No businesses match the active filters.' : 'Run a scrape to see results here.';
        empty.appendChild(emptyTd);
        tbody.appendChild(empty);
    } else {
        shown.forEach(function (item) {
            var row = document.createElement('tr');
            MapsLogic.COLUMNS.forEach(function (col) {
                var key = col[1];
                var td = document.createElement('td');
                var value = item[key] || '';
                if (key === 'href' && safeHref(value)) {
                    var open = document.createElement('a');
                    open.href = value;
                    open.target = '_blank';
                    open.rel = 'noopener';
                    open.textContent = 'Open';
                    td.appendChild(open);
                } else if (key === 'companyUrl' && safeHref(value)) {
                    var site = document.createElement('a');
                    site.href = value;
                    site.target = '_blank';
                    site.rel = 'noopener';
                    site.textContent = value;
                    td.appendChild(site);
                } else {
                    td.textContent = value;
                }
                row.appendChild(td);
            });
            tbody.appendChild(row);
        });
    }
    table.appendChild(tbody);

    var withPhone = state.items.filter(function (i) { return i.phone; }).length;
    var withSite = state.items.filter(function (i) { return i.websiteType === 'Website'; }).length;
    var ratings = state.items.map(function (i) { return parseFloat(i.rating); }).filter(function (r) { return isFinite(r) && r > 0; });
    var averageRating = ratings.length ? (ratings.reduce(function (sum, r) { return sum + r; }, 0) / ratings.length).toFixed(1) : '-';
    els.statTotal.textContent = state.items.length;
    els.statPhone.textContent = withPhone;
    els.statSite.textContent = withSite;
    els.statRating.textContent = averageRating;

    els.count.textContent = state.items.length
        ? 'Showing ' + shown.length + ' of ' + state.items.length + ' businesses'
        : 'No results yet';
    els.filenameInput.placeholder = 'Auto: ' + MapsLogic.makeFileName(state.query, shown.length);
    var hasShown = shown.length > 0;
    els.downloadCsvButton.disabled = state.running || !hasShown;
    els.downloadJsonButton.disabled = state.running || !hasShown;
    els.copyButton.disabled = state.running || !hasShown;
    els.clearButton.disabled = state.running || state.items.length === 0;
    els.dedupeButton.disabled = state.running || state.items.length < 2;
}


// ---------- saved results ----------

function saveRun(complete) {
    try {
        var data = {};
        data[STORAGE_KEY] = { items: state.items, query: state.query, savedAt: Date.now(), complete: complete };
        var p = chrome.storage.local.set(data);
        if (p && p.catch) p.catch(function () {});
    } catch (e) {}
}

async function restoreSaved() {
    try {
        var res = await chrome.storage.local.get(STORAGE_KEY);
        var saved = res && res[STORAGE_KEY];
        if (saved && saved.items && saved.items.length && !state.running && !state.items.length) {
            state.items = saved.items;
            state.query = saved.query || '';
            render();
            setMessage('Restored ' + saved.items.length + ' saved results from ' +
                new Date(saved.savedAt).toLocaleString() +
                (saved.complete ? '.' : ' (that run was not finished).'));
        }
    } catch (e) {}
}

function dedupeResults() {
    if (state.running) return;
    var before = state.items.length;
    state.items = MapsLogic.dedupeByPlaceId(state.items);
    var removed = before - state.items.length;
    saveRun(true);
    render();
    setMessage(removed ? 'Removed ' + removed + ' duplicate listing' + (removed === 1 ? '.' : 's.') : 'No duplicates found.');
}

function clearResults() {
    if (state.running) return;
    state.items = [];
    state.query = '';
    try {
        var p = chrome.storage.local.remove(STORAGE_KEY);
        if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    setMessage('');
    setProgress('hide');
    render();
}


// ---------- CSV download ----------

function downloadFiltered() {
    var shown = shownItems();
    if (!shown.length) return;
    var csv = MapsLogic.toCsv(shown);
    // Typed name wins; otherwise build one from the search and today's date
    var filename = MapsLogic.customFileName(els.filenameInput.value) ||
        MapsLogic.makeFileName(state.query, shown.length);
    downloadCsv(csv, filename);
}

function downloadCsv(csv, filename) {
    // UTF-8 BOM so Excel reads non-English characters correctly
    var csvFile = new Blob(['\uFEFF' + csv], { type: 'text/csv; charset=utf-8' });
    var link = document.createElement('a');
    link.download = filename;
    link.href = window.URL.createObjectURL(csvFile);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(function () {
        window.URL.revokeObjectURL(link.href);
        link.remove();
    }, 10000);
}


// ---------- JSON download ----------

function downloadJson() {
    var shown = shownItems();
    if (!shown.length) return;
    var json = JSON.stringify(shown, null, 2);
    var base = MapsLogic.customFileName(els.filenameInput.value) || MapsLogic.makeFileName(state.query, shown.length);
    downloadBlob(json, base.replace(/\.csv$/i, '.json'), 'application/json;charset=utf-8');
}

function downloadBlob(content, filename, type) {
    var blob = new Blob(['\uFEFF' + content], { type: type });
    var link = document.createElement('a');
    link.download = filename;
    link.href = window.URL.createObjectURL(blob);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(function () {
        window.URL.revokeObjectURL(link.href);
        link.remove();
    }, 10000);
}


// ---------- clipboard copy ----------

async function copyResults() {
    var shown = shownItems();
    if (!shown.length) return;
    var csv = MapsLogic.toCsv(shown);
    try {
        await navigator.clipboard.writeText(csv);
        setMessage('Copied ' + shown.length + ' filtered rows to the clipboard.');
    } catch (e) {
        setMessage('Clipboard access was blocked by the browser.');
    }
}


// ---------- the run ----------

function setRunningUI(running) {
    els.stopButton.hidden = !running;
    els.actionButton.disabled = running;
    var live = document.querySelector('.live-dot');
    if (live) live.textContent = running ? 'Working' : 'Ready';
    render();
}

function summary() {
    var withPhone = state.items.filter(function (i) { return i.phone; }).length;
    var withSite = state.items.filter(function (i) { return i.companyUrl; }).length;
    return state.items.length + ' listings (' + withPhone + ' with phone, ' + withSite + ' with website' +
        (state.failed ? ', ' + state.failed + ' failed' : '') + ')';
}

async function run() {
    if (state.running) return;

    var tab = await getActiveTab();
    if (!tab || !isMapsSearch(tab.url)) {
        refreshTabHint();
        setMessage('Open a Google Maps search page first, then click Scrape.');
        return;
    }

    state.running = true;
    state.stopRequested = false;
    state.tabClosed = false;
    state.runTabId = tab.id;
    state.query = MapsLogic.queryFromUrl(tab.url);
    state.items = [];
    state.failed = 0;
    setRunningUI(true);

    var outcome = 'error';
    var errorText = '';
    try {
        outcome = await doRun(tab.id);
    } catch (err) {
        console.error(err);
        outcome = state.tabClosed ? 'tabclosed' : 'error';
        errorText = err && err.message ? err.message : String(err);
    }
    if (state.tabClosed) outcome = 'tabclosed';

    state.running = false;
    setProgress('hide');

    if (outcome === 'done') {
        setMessage('Done! ' + summary() + '.' +
            (state.templateSource === 'embedded' ? ' Note: a backup request was used, so results may be less reliable.' : ''));
    } else if (outcome === 'stopped') {
        setMessage('Stopped. Kept ' + summary() + '.');
    } else if (outcome === 'ratelimited') {
        setMessage('Stopped early: Google is slowing requests down. Wait a few minutes and try again, or lower CONCURRENCY. Kept ' + summary() + '.');
    } else if (outcome === 'tabclosed') {
        setMessage('The Maps tab was closed or changed, so the run stopped. Kept ' + summary() + '.');
    } else if (outcome === 'nolist') {
        setMessage('No results were visible. If a place panel is open, click the Back arrow in Maps and try again.');
    } else {
        setMessage('Something went wrong: ' + errorText + (state.items.length ? ' Kept ' + summary() + '.' : ''));
    }

    saveRun(outcome === 'done');
    setRunningUI(false);
    refreshTabHint();
}

async function doRun(tabId) {
    // Step 1: get a request template from the page (done BEFORE scrolling,
    // because it may briefly open one listing and come back)
    setMessage('Preparing...');
    setProgress(null);
    var prepRes = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: prepareTemplate,
        args: [EMBEDDED_TEMPLATE]
    });
    var prep = (prepRes && prepRes[0] && prepRes[0].result) || { template: EMBEDDED_TEMPLATE, source: 'embedded' };
    state.templateSource = prep.source;
    if (state.stopRequested) return 'stopped';

    // Step 2: scroll the results list until Google stops loading more
    setMessage('Loading all results (scrolling the list)...');
    var stable = 0, lastCount = -1;
    for (var round = 0; round < 150; round++) {
        if (state.stopRequested) return 'stopped';
        var scrollRes = await chrome.scripting.executeScript({
            target: { tabId: tabId },
            func: scrollResultsStep
        });
        var s = (scrollRes && scrollRes[0] && scrollRes[0].result) || { count: 0, ended: true };
        setMessage('Loading all results... ' + s.count + ' found so far');
        if (s.ended) break;
        if (s.count === lastCount) {
            stable++;
            if (stable >= 4) break;
        } else {
            stable = 0;
            lastCount = s.count;
        }
    }
    if (state.stopRequested) return 'stopped';

    // Step 3: read the list (title, rating, link, place ID)
    var listRes = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: scrapeData
    });
    var raw = (listRes && listRes[0] && listRes[0].result) || [];
    if (!raw.length) return 'nolist';
    raw.forEach(function (item) {
        item.reviewCount = String(item.reviewCount || '').replace(/[()]/g, '');
    });
    state.items = MapsLogic.dedupeByPlaceId(raw);
    render();
    saveRun(false);

    // Step 4: read the details of every listing, a few at a time
    var total = state.items.length;
    setProgress(0);
    for (var start = 0; start < total; start += CHUNK_SIZE) {
        if (state.stopRequested) return 'stopped';

        var slice = state.items.slice(start, start + CHUNK_SIZE);
        var chunk = slice.map(function (it) { return { name: it.name || it.title, fid: it.fid }; });
        setMessage('Reading details: ' + Math.min(start + CHUNK_SIZE, total) + ' / ' + total);

        var detRes = await chrome.scripting.executeScript({
            target: { tabId: tabId },
            func: fetchChunk,
            args: [chunk, prep.template, CONCURRENCY]
        });
        var details = (detRes && detRes[0] && detRes[0].result) || [];

        var rateLimited = false;
        for (var k = 0; k < slice.length; k++) {
            var d = details[k];
            var it = slice[k];
            if (!d || d.error) {
                state.failed++;
                if (d && d.error === 'rate-limited') rateLimited = true;
                continue;
            }
            if (d.phone) it.phone = d.phone;
            if (d.website) it.companyUrl = d.website;
            if (d.address) it.address = d.address;
            if (d.category) it.industry = d.category;
            if (!it.rating && d.rating) it.rating = String(d.rating);
            if (!it.reviewCount && d.reviews) it.reviewCount = String(d.reviews);
            it.websiteType = MapsLogic.classifyWebsite(it.companyUrl);
        }
        render();
        saveRun(false);
        setProgress((Math.min(start + CHUNK_SIZE, total) / total) * 100);
        if (rateLimited) return 'ratelimited';
        await sleep(300);
    }
    return 'done';
}


// =====================================================================
// Everything below runs INSIDE the Google Maps page (not in the panel).
// Each function must stay fully self-contained.
// =====================================================================

// Finds a "preview/place" request the page itself made.
// If none exists yet, it opens the first listing briefly to trigger one, then goes Back.
async function prepareTemplate(embedded) {
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var find = function () {
        var names = performance.getEntriesByType('resource')
            .map(function (x) { return x.name; })
            .filter(function (n) { return n.indexOf('/maps/preview/place?') !== -1; });
        return names.length ? names[names.length - 1] : null;
    };

    var t = find();
    if (t) return { template: t, source: 'page' };

    var link = document.querySelector('a[href^="https://www.google.com/maps/place"]');
    if (link) {
        link.click();
        for (var i = 0; i < 40 && !t; i++) {
            await sleep(250);
            t = find();
        }
        await sleep(500);
        var back = document.querySelector('button[aria-label="Back"]');
        if (back) back.click();
        await sleep(1200);
        if (t) return { template: t, source: 'page' };
    }
    return { template: embedded, source: 'embedded' };
}


// Scrolls the results list once and reports progress.
async function scrollResultsStep() {
    var feed = document.querySelector('div[role="feed"]');
    var count = document.querySelectorAll('a[href^="https://www.google.com/maps/place"]').length;
    if (!feed) return { count: count, ended: true };

    feed.scrollTop = feed.scrollHeight;
    await new Promise(function (r) { setTimeout(r, 1500); });

    count = document.querySelectorAll('a[href^="https://www.google.com/maps/place"]').length;
    var ended = /reached the end of the list/i.test(feed.textContent || '');
    return { count: count, ended: ended };
}


// Reads the (fully loaded) results list.
function scrapeData() {
    var links = Array.from(document.querySelectorAll('a[href^="https://www.google.com/maps/place"]'));
    var seen = {};
    var out = [];

    links.forEach(function (link) {
        if (seen[link.href]) return;
        seen[link.href] = true;

        var container = link.closest('[jsaction*="mouseover:pane"]');
        var name = (link.getAttribute('aria-label') || '').split(' \u00b7 ')[0].trim();
        var titleText = '';
        if (container) {
            var titleEl = container.querySelector('.fontHeadlineSmall');
            titleText = titleEl ? titleEl.textContent : '';
        }
        if (!titleText) titleText = name;

        var fidMatch = link.href.match(/!1s(0x[0-9a-f]+)(?::|%3A)(0x[0-9a-f]+)/i);
        var fid = fidMatch ? fidMatch[1] + '%3A' + fidMatch[2] : '';

        var rating = '';
        var reviewCount = '';
        if (container) {
            var roleImgContainer = container.querySelector('[role="img"]');
            if (roleImgContainer) {
                var ariaLabel = roleImgContainer.getAttribute('aria-label');
                if (ariaLabel && ariaLabel.includes('stars')) {
                    var parts = ariaLabel.split(' ');
                    rating = parts[0];
                    reviewCount = '(' + parts[2] + ')';
                } else {
                    rating = '0';
                    reviewCount = '0';
                }
            }
        }

        out.push({
            title: titleText,
            name: name || titleText,
            fid: fid,
            rating: rating,
            reviewCount: reviewCount,
            phone: '',
            industry: '',
            address: '',
            companyUrl: '',
            websiteType: '',
            href: link.href
        });
    });
    return out;
}


// Reads place details for a group of listings using the same request Maps makes
// when you open a listing.
async function fetchChunk(chunk, template, concurrency) {
    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var enc = function (s) {
        return encodeURIComponent(s)
            .replace(/!/g, '%21').replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\*/g, '%2A');
    };
    var at = function (o) {
        for (var i = 1; i < arguments.length; i++) {
            if (o == null) return undefined;
            o = o[arguments[i]];
        }
        return o;
    };

    var tm = template.match(/!1s(0x[0-9a-f]+)(?::|%3A)(0x[0-9a-f]+)/i);
    if (!tm) return chunk.map(function () { return { error: 'bad-template' }; });
    var fidRe = new RegExp(tm[1] + '(?::|%3A)' + tm[2], 'gi');

    function buildUrl(l) {
        var u = template.replace(fidRe, l.fid);
        u = u.replace(/(!39s)[^!&]*/, '$1' + enc(l.name).replace(/%20/g, '+'));
        u = u.replace(/&q=[^&]*$/, '&q=' + enc(l.name));
        return u;
    }

    function parse(raw) {
        var s = raw.replace(/^\)\]\}'\s*/, '').replace(/\/\*""\*\/\s*$/, '').trim();
        try { return JSON.parse(s); } catch (e) {}
        var a = s.indexOf('['), b = s.lastIndexOf(']');
        if (a >= 0 && b > a) { try { return JSON.parse(s.slice(a, b + 1)); } catch (e) {} }
        return null;
    }

    async function one(l, attempt) {
        try {
            if (!l.fid) return { error: 'no-place-id' };
            var res = await fetch(buildUrl(l), { credentials: 'include' });
            if (res.status === 429) return { error: 'rate-limited' };
            var raw = await res.text();
            var data = res.ok ? parse(raw) : null;
            var p = at(data, 6);
            if (!p) {
                if (attempt < 1) { await sleep(800); return one(l, attempt + 1); }
                return { error: 'status ' + res.status };
            }
            return {
                name: at(p, 11),
                phone: at(p, 178, 0, 0),
                website: at(p, 7, 0),
                address: at(p, 39),
                category: at(p, 13, 0),
                rating: at(p, 4, 7),
                reviews: at(p, 4, 8)
            };
        } catch (e) {
            if (attempt < 1) { await sleep(800); return one(l, attempt + 1); }
            return { error: String(e) };
        }
    }

    var out = new Array(chunk.length);
    var idx = 0;
    async function worker() {
        while (true) {
            var i = idx++;
            if (i >= chunk.length) return;
            await sleep(Math.random() * 150);   // small random gap so requests don't fire in lockstep
            out[i] = await one(chunk[i], 0);
        }
    }
    var workers = [];
    for (var w = 0; w < (concurrency || 5); w++) workers.push(worker());
    await Promise.all(workers);
    return out;
}
