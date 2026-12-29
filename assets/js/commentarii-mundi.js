/* Commentarii Mundi
 *
 * Historia Arcana customisation — NOT part of upstream Ghost Source. gulp picks up
 * every file in assets/js by itself.
 *
 * Everything here improves markup that Ghost has already rendered: it colours the
 * world map, counts sources and places, sorts and filters the feed. Nothing is
 * invented: a part without data stays hidden. Without our markup it does nothing.
 */

(function () {
    'use strict';

    /* Optional, set in Ghost Admin → Code injection:
       window.COMMENTARII = {aboutUrl, methodologyUrl, stats: {sources}} */
    var CONFIG = window.COMMENTARII || {};
    var SEVERITY_COLORS = {critical: '#dc3427', serious: '#ef7215', watch: '#f2b705'};
    var UNRATED = '#8d4a2b';

    /* The OSINT app names a conflict's countries on its tag. These are for tags
       without that; every other one is found by its address: "sudan" is the
       country whose German name is Sudan. */
    var AREAS = {
        'naher-osten': ['IL', 'PS', 'LB', 'SY'],
        gaza: ['PS'],
        sahel: ['ML', 'BF', 'NE'],
        'dr-kongo': ['CD']
    };

    function all(selector, root) {
        return Array.prototype.slice.call((root || document).querySelectorAll(selector));
    }

    function toSlug(name) {
        return name.toLowerCase()
            .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
            .normalize('NFD').replace(/[̀-ͯ]/g, '')
            .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }

    function severityOf(root) {
        var marker = root && root.querySelector('[data-cm-severity]');
        return marker ? marker.getAttribute('data-cm-severity') : null;
    }

    /* --- Sources of a report ------------------------------------------------ */

    var HEADING = /^\s*(Quellenapparat|Quellen)\s*:?\s*/;

    function dateOf(text, word) {
        var match = new RegExp(word + '(?: am)? (\\d{4})-(\\d\\d)-(\\d\\d)').exec(text);
        return match ? {iso: match.slice(1).join('-'), text: match[3] + '.' + match[2] + '.' + match[1]} : null;
    }

    /* "Ukrajinska Prawda (ukrainische Nachrichtenseite, Telegram) — https://…,
       veröffentlicht 2026-12-27, abgerufen 2026-12-27" */
    function parseSource(text) {
        var match = /^\s*(?:-\s+)?(.+?)\s+—\s+(https?:\/\/[^\s,]+)/.exec(text);
        if (!match) return null;
        var label = /^(.*?)\s*\(([^()]*)\)$/.exec(match[1]);
        var notes = label ? label[2].split(/,\s*/) : [];
        return {
            name: label ? label[1] : match[1],
            medium: notes.length > 1 ? notes.pop() : '',
            note: notes.join(', '),
            url: match[2],
            date: dateOf(text, 'veröffentlicht') || dateOf(text, 'abgerufen')
        };
    }

    /* The source list at the end of a report: a heading with a list, or in older
       reports a single paragraph. `nodes` is what to take out of the text. */
    function readSources(root) {
        var found = {sources: [], nodes: []};
        all('h2, h3, h4, p', root).some(function (node) {
            var heading = HEADING.exec(node.textContent);
            if (!heading) return false;
            var next = node.nextElementSibling;
            var texts;
            if (node.textContent.trim() === heading[0].trim() && next && next.matches('ul, ol')) {
                texts = all('li', next).map(function (li) { return li.textContent; });
                found.nodes = [node, next];
            } else if (node.tagName === 'P') {
                texts = node.textContent.slice(heading[0].length).split(/\s-\s(?=[^—]+—\s*https?:)/);
                found.nodes = [node];
            } else {
                return false;
            }
            found.sources = texts.map(parseSource).filter(Boolean);
            // An unreadable entry must not vanish from the article.
            if (found.sources.length !== texts.length) found.nodes = [];
            return true;
        });
        return found;
    }

    function plural(n, one, many) {
        return n + ' ' + (n === 1 ? one : many);
    }

    function namesOf(card) {
        var text = card.querySelector('[data-cm-report-text]');
        if (!text) return [];
        return readSources(text.content).sources.map(function (s) { return s.name; });
    }

    function unique(values) {
        return values.filter(function (v, i) { return values.indexOf(v) === i; });
    }

    function countSources(root) {
        all('[data-cm-report]', root).forEach(function (card) {
            var slot = card.querySelector('[data-cm-sources]');
            var count = unique(namesOf(card)).length;
            if (!slot || !count) return;
            slot.querySelector('[data-cm-sources-value]').textContent = plural(count, 'Quelle', 'Quellen');
            slot.hidden = false;
        });
    }

    function buildEvidence() {
        var content = document.querySelector('[data-cm-content]');
        var list = document.querySelector('[data-cm-evidence]');
        if (!content || !list) return;
        var found = readSources(content);
        if (!found.sources.length || !found.nodes.length) return;

        found.sources.forEach(function (source) {
            var item = document.createElement('li');
            var link = document.createElement('a');
            link.href = source.url;
            link.target = '_blank';
            link.rel = 'noopener nofollow';
            link.textContent = source.name;
            item.appendChild(link);
            [source.note, source.medium].forEach(function (text) {
                var cell = document.createElement('span');
                cell.textContent = text;
                item.appendChild(cell);
            });
            var time = document.createElement('time');
            if (source.date) {
                time.dateTime = source.date.iso;
                time.textContent = source.date.text;
            }
            item.appendChild(time);
            list.appendChild(item);
        });
        found.nodes.forEach(function (node) { node.remove(); });
        document.querySelector('[data-cm-evidence-count]').textContent =
            plural(found.sources.length, 'Beleg', 'Belege');
        list.hidden = false;
    }

    /* --- Figures and panels ------------------------------------------------- */

    function fillStat(key, value) {
        var stat = document.querySelector('[data-cm-stat="' + key + '"]');
        if (!stat || !value) return;
        stat.querySelector('[data-cm-stat-value]').textContent = value;
        stat.hidden = false;
    }

    function fillSourceStat() {
        var names = [];
        all('.cm-report[data-cm-report]').forEach(function (card) { names = names.concat(namesOf(card)); });
        fillStat('sources', (CONFIG.stats && CONFIG.stats.sources) || unique(names).length);
    }

    function fillSituation() {
        var panel = document.querySelector('[data-cm-situation]');
        var markers = all('.cm-rank-list [data-cm-severity]');
        if (!panel || !markers.length) return;
        all('[data-cm-situation-row]', panel).forEach(function (row) {
            var count = markers.filter(function (m) {
                return m.getAttribute('data-cm-severity') === row.getAttribute('data-cm-situation-row');
            }).length;
            row.querySelector('[data-cm-bar-value]').textContent = count;
            row.querySelector('[data-cm-bar]').style.setProperty('--cm-share', (count / markers.length) * 100 + '%');
        });
        panel.hidden = false;
    }

    /* The internal tags "#Ort: Kyjiw" become "Kyjiw ▬▬▬ 2". */
    function fillPlaces() {
        var panel = document.querySelector('[data-cm-places]');
        if (!panel) return;
        var counts = {};
        all('[data-cm-place]', panel).forEach(function (item) {
            var name = item.textContent.replace(/^\s*#Ort:\s*/i, '').trim();
            if (name) counts[name] = (counts[name] || 0) + 1;
        });
        var names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
        if (!names.length) return;

        var list = panel.querySelector('[data-cm-place-list]');
        list.textContent = '';
        names.slice(0, 6).forEach(function (name) {
            var item = document.createElement('li');
            var label = document.createElement('span');
            var value = document.createElement('b');
            var bar = document.createElement('i');
            label.textContent = name;
            value.textContent = counts[name];
            bar.style.setProperty('--cm-share', (counts[name] / counts[names[0]]) * 100 + '%');
            bar.style.setProperty('--cm-severity', counts[name] > 1 ? '#8f2419' : '#c9702f');
            item.append(label, value, bar);
            list.appendChild(item);
        });
        fillStat('places', names.length);
        panel.hidden = false;
    }

    function foldTimeline() {
        var panel = document.querySelector('[data-cm-timeline]');
        if (!panel) return;
        var rest = all('.cm-timeline li', panel).slice(4);
        var button = panel.querySelector('[data-cm-timeline-more]');
        if (!rest.length) return;
        rest.forEach(function (item) { item.style.display = 'none'; });
        button.hidden = false;
        button.addEventListener('click', function () {
            rest.forEach(function (item) { item.style.display = ''; });
            button.remove();
        });
    }

    function pruneFacts() {
        all('[data-cm-fact-optional]').forEach(function (fact) {
            if (!fact.querySelector('dd').textContent.trim()) fact.remove();
        });
    }

    function fillLinks() {
        var about = document.querySelector('[data-cm-about]') ? '#ueber' : null;
        var urls = {about: CONFIG.aboutUrl || about, methodology: CONFIG.methodologyUrl};
        all('[data-cm-link]').forEach(function (link) {
            var url = urls[link.getAttribute('data-cm-link')];
            if (!url) return;
            link.href = url;
            link.hidden = false;
        });
    }

    /* Inside the publication the masthead leads to its own start page. */
    function linkLogo() {
        all('.gh-navigation-logo').forEach(function (logo) { logo.href = '/commentarii-mundi/'; });
    }

    /* Ghost's own sign-up window subscribes to Historia Arcana, so "Abonnieren" in the
       masthead leads to our form. Capturing, because Ghost listens on the button itself. */
    function linkSubscribe() {
        var form = document.querySelector('[data-cm-signup]');
        if (!form) return;
        document.addEventListener('click', function (event) {
            if (!event.target.closest('.gh-navigation [data-portal="signup"]')) return;
            event.preventDefault();
            event.stopPropagation();
            var burger = document.querySelector('.gh-navigation.is-open .gh-burger');
            if (burger) burger.click();
            var field = form.querySelector('[data-members-email]');
            field.focus({preventScroll: true});
            field.scrollIntoView({block: 'center', behavior: 'smooth'});
        }, true);
    }

    /* --- Feed: order, type, next page ---------------------------------------- */

    var feed = {order: 'new', type: ''};

    function applyFeed() {
        var list = document.querySelector('[data-cm-reports]');
        if (!list) return;
        var cards = all('[data-cm-report]', list);
        var sign = feed.order === 'old' ? 1 : -1;
        cards.sort(function (a, b) {
            return sign * a.getAttribute('data-cm-date').localeCompare(b.getAttribute('data-cm-date'));
        });
        var shown = 0;
        cards.forEach(function (card) {
            var type = card.querySelector('[data-cm-type]');
            var fits = !feed.type || (type && type.getAttribute('data-cm-type') === feed.type);
            card.hidden = !fits;
            if (fits) shown += 1;
            list.appendChild(card);
        });
        var none = document.querySelector('[data-cm-none]');
        if (none) none.hidden = shown > 0;
    }

    function setupFeed() {
        if (!document.querySelector('[data-cm-reports]')) return;
        all('[data-cm-sort]').forEach(function (sort) {
            sort.hidden = false;
            sort.querySelector('select').addEventListener('change', function (event) {
                feed.order = event.target.value;
                applyFeed();
            });
        });
        all('[data-cm-types]').forEach(function (group) {
            var buttons = all('[data-cm-type-filter]', group);
            group.hidden = false;
            buttons.forEach(function (button) {
                button.addEventListener('click', function () {
                    feed.type = button.getAttribute('data-cm-type-filter');
                    buttons.forEach(function (b) {
                        b.classList.toggle('is-active', b === button);
                        b.setAttribute('aria-pressed', String(b === button));
                    });
                    applyFeed();
                });
            });
        });
    }

    function setupMore() {
        var link = document.querySelector('[data-cm-more]');
        var list = document.querySelector('[data-cm-reports]');
        if (!link || !list) return;
        var busy = false;
        link.addEventListener('click', function (event) {
            event.preventDefault();
            if (busy) return;
            busy = true;
            fetch(link.href).then(function (res) {
                if (!res.ok) throw new Error(res.status);
                return res.text();
            }).then(function (html) {
                var page = new DOMParser().parseFromString(html, 'text/html');
                all('[data-cm-reports] > [data-cm-report]', page).forEach(function (card) {
                    list.appendChild(document.importNode(card, true));
                });
                countSources(list);
                drawLocators(list);
                applyFeed();
                var next = page.querySelector('[data-cm-more]');
                if (next) link.href = next.getAttribute('href');
                else link.parentNode.remove();
                busy = false;
            }).catch(function () {
                window.location.href = link.href;
            });
        });
    }

    /* --- World map ----------------------------------------------------------- */

    var world = null;

    function loadWorld(url) {
        if (!world) {
            world = fetch(url).then(function (res) {
                if (!res.ok) throw new Error(res.status);
                return res.text();
            }).then(function (text) {
                return new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
            });
        }
        return world.then(function (svg) { return document.importNode(svg, true); });
    }

    /* `marker` is the tag's <meta name="commentarii-konflikt" content="IL PS">. */
    function countriesOf(svg, slug, marker) {
        var named = /commentarii-konflikt" content="([A-Z ]+)"/.exec(marker || '');
        var area = named ? named[1].split(' ') : AREAS[slug];
        return all('path', svg).filter(function (path) {
            return area ?
                area.indexOf(path.getAttribute('data-c')) !== -1 :
                toSlug(path.getAttribute('data-n') || '') === slug;
        });
    }

    function paint(paths, color) {
        paths.forEach(function (path) {
            path.setAttribute('fill', color);
            path.setAttribute('data-cm-hot', '');
            path.parentNode.appendChild(path);
        });
    }

    /* In map units, over all given countries. */
    function boundsOf(paths) {
        var boxes = paths.map(function (path) { return path.getBBox(); });
        var x = Math.min.apply(null, boxes.map(function (b) { return b.x; }));
        var y = Math.min.apply(null, boxes.map(function (b) { return b.y; }));
        var right = Math.max.apply(null, boxes.map(function (b) { return b.x + b.width; }));
        var bottom = Math.max.apply(null, boxes.map(function (b) { return b.y + b.height; }));
        return {x: x, y: y, w: right - x, h: bottom - y};
    }

    function overlap(a, b) {
        var w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        var h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        return w > 0 && h > 0 ? w * h : 0;
    }

    /* Each plate goes to the free side of its country, biggest conflict first. */
    function placePlates(surface, svg, spots) {
        all('.cm-pin, .cm-leader', surface).forEach(function (node) { node.remove(); });
        var width = surface.clientWidth;
        var height = svg.getBoundingClientRect().height;
        var matrix = svg.getScreenCTM();
        var origin = surface.getBoundingClientRect();
        var pins = spots.map(function (spot) {
            var box = boundsOf(spot.paths);
            return {
                x: (box.x + box.w / 2) * matrix.a + matrix.e - origin.left,
                y: (box.y + box.h / 2) * matrix.d + matrix.f - origin.top
            };
        });
        var taken = pins.map(function (p) { return {x: p.x - 14, y: p.y - 14, w: 28, h: 28}; });

        spots.forEach(function (spot, i) {
            var pin = pins[i];
            var w = spot.plate.offsetWidth;
            var h = spot.plate.offsetHeight;
            var best = null;
            [[-1, -1], [-1, 0], [1, 0], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]].forEach(function (side, rank) {
                var box = {
                    x: pin.x + side[0] * (w / 2 + 30) - w / 2,
                    y: pin.y + side[1] * (h / 2 + (side[0] ? 16 : 34)) - h / 2,
                    w: w,
                    h: h
                };
                var x = Math.max(6, Math.min(width - w - 6, box.x));
                var y = Math.max(6, Math.min(height - h - 6, box.y));
                var cost = rank + 3 * (Math.abs(x - box.x) + Math.abs(y - box.y));
                box.x = x;
                box.y = y;
                taken.forEach(function (other) { cost += overlap(box, other); });
                if (!best || cost < best.cost) best = {box: box, cost: cost};
            });
            taken.push(best.box);
            spot.plate.style.left = best.box.x + 'px';
            spot.plate.style.top = best.box.y + 'px';

            var dx = best.box.x + w / 2 - pin.x;
            var dy = best.box.y + h / 2 - pin.y;
            var leader = document.createElement('span');
            leader.className = 'cm-leader';
            leader.style.left = pin.x + 'px';
            leader.style.top = pin.y + 'px';
            leader.style.width = Math.hypot(dx, dy) + 'px';
            leader.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)';
            var dot = document.createElement('span');
            dot.className = 'cm-pin';
            dot.style.left = pin.x + 'px';
            dot.style.top = pin.y + 'px';
            surface.append(leader, dot);
        });
    }

    function drawWorld() {
        var surface = document.querySelector('[data-cm-world]');
        if (!surface) return;
        loadWorld(surface.getAttribute('data-cm-world')).then(function (svg) {
            svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
            svg.setAttribute('aria-hidden', 'true');
            surface.querySelector('img').replaceWith(svg);
            var spots = [];
            all('[data-cm-plate]', surface).forEach(function (plate) {
                var paths = countriesOf(svg, plate.getAttribute('data-cm-plate'), plate.getAttribute('data-cm-countries'));
                // No such country: the plate has no place on the map, its page stays
                // reachable through the pills and the cards.
                if (!paths.length) return plate.remove();
                paint(paths, SEVERITY_COLORS[severityOf(plate)] || UNRATED);
                spots.push({plate: plate, paths: paths});
            });
            surface.classList.add('is-ready');
            var place = function () { placePlates(surface, svg, spots); };
            place();
            new ResizeObserver(place).observe(surface);
            if (document.fonts) document.fonts.ready.then(place);
        }).catch(function () { /* The picture and the plates below it stay. */ });
    }

    function drawLocators(root) {
        all('[data-cm-locator]:empty', root).forEach(function (box) {
            loadWorld(box.getAttribute('data-cm-world-src')).then(function (svg) {
                box.textContent = '';
                box.appendChild(svg);
                var paths = countriesOf(svg, box.getAttribute('data-cm-locator'), box.getAttribute('data-cm-countries'));
                if (paths.length) {
                    paint(paths, '#a83222');
                    var b = boundsOf(paths);
                    var w = Math.max(b.w * 2.4, b.h * 1.8 * 16 / 9);
                    svg.setAttribute('viewBox', [b.x + b.w / 2 - w / 2, b.y + b.h / 2 - w * 9 / 32, w, w * 9 / 16].join(' '));
                }
                svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
                svg.setAttribute('aria-hidden', 'true');
            }).catch(function () { /* The plain surface stays. */ });
        });
    }

    function init() {
        if (!document.querySelector('.cm-page')) return;
        all('[data-cm-short]').forEach(function (node) {
            node.textContent = node.textContent.replace(/-/g, ' ');
        });
        pruneFacts();
        countSources(document);
        fillSourceStat();
        buildEvidence();
        fillSituation();
        fillPlaces();
        foldTimeline();
        fillLinks();
        linkLogo();
        linkSubscribe();
        setupFeed();
        setupMore();
        drawWorld();
        drawLocators(document);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
