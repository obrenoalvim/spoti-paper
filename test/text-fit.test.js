import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { fitText, textRoom } from '../src/js/utils/text-fit.js';

globalThis.window = { location: { origin: 'https://app.test' } };
const configSource = readFileSync(new URL('../src/js/config.js', import.meta.url), 'utf8')
    .replaceAll('import.meta.env', '({})');
const { ORIENTATION_LAYOUTS, PORTRAIT_SIZE, LANDSCAPE_SIZE } = await import('data:text/javascript,' + encodeURIComponent(configSource));

const measure = (text, weight, size) => text.length * size * 0.62;
const LONG_TITLE = 'The Long and Winding Road Back to the House by the Lake (feat. The Night Orchestra) - 2011 Remastered Version';
const SUBTITLE = 'Marina Duarte, The Night Orchestra, Coro da Cidade';
const SUBTITLE_LINE = 32;
const TITLE_GAP = 10;

function configOf(orientation, style) {
    const size = orientation === 'portrait' ? PORTRAIT_SIZE : LANDSCAPE_SIZE;
    return { ...ORIENTATION_LAYOUTS[orientation][style], WIDTH: size.WIDTH, HEIGHT: size.HEIGHT };
}

function fitFor(cfg, settings, title, subtitle) {
    return fitText({
        measure,
        title,
        subtitle,
        size: settings.titleFontSize,
        lineRatio: (cfg.TITLE.LINE_HEIGHT || 55) / (cfg.TITLE.SIZE || 48),
        maxWidth: cfg.TEXT_MAX_WIDTH,
        maxHeight: textRoom(cfg, settings)
    });
}

function blockHeight(fit) {
    return fit.titleLines.length * fit.lineHeight + (fit.subtitleLines.length ? TITLE_GAP + fit.subtitleLines.length * SUBTITLE_LINE : 0);
}

for (const orientation of ['portrait', 'landscape']) {
    for (const style of Object.keys(ORIENTATION_LAYOUTS[orientation])) {
        for (const titleFontSize of [24, 48, 96]) {
            test(`${orientation} ${style} keeps a long title and subtitle inside its room at ${titleFontSize}px`, () => {
                const cfg = configOf(orientation, style);
                const settings = { titleFontSize };
                const fit = fitFor(cfg, settings, LONG_TITLE, SUBTITLE);
                assert.ok(blockHeight(fit) <= textRoom(cfg, settings), `${orientation} ${style} ${titleFontSize}`);
                for (const line of fit.titleLines) assert.ok(measure(line, 'bold', fit.size) <= cfg.TEXT_MAX_WIDTH);
                for (const line of fit.subtitleLines) assert.ok(measure(line, 'normal', 28) <= cfg.TEXT_MAX_WIDTH);
            });
        }
    }
}

test('textRoom ignores the palette and Spotify Code when they are hidden', () => {
    const cfg = configOf('landscape', 'editorial');
    assert.equal(textRoom(cfg, {}), 430 - 16 - 200);
    assert.equal(textRoom(cfg, { showPalette: false, showSpotifyCode: false }), 1040 - 16 - 200);
});

test('textRoom stops at a cover that crosses the title column below the title', () => {
    const cfg = {
        WIDTH: 1080, HEIGHT: 1920,
        TITLE: { X: 120, Y: 200, ALIGN: 'left' },
        TEXT_MAX_WIDTH: 840,
        COVER: { SIZE: 840, X: 120, Y: 500 },
        PALETTE: { START_X: 900, START_Y: 120, COLOR_WIDTH: 48, COLOR_HEIGHT: 18, COLOR_GAP: 7 },
        SPOTIFY_CODE: { WIDTH: 10, HEIGHT: 10, X: 0, Y: 1900 },
        DURATION: { X: 1000, Y: 50, ALIGN: 'right' }
    };
    assert.equal(textRoom(cfg, {}), 500 - 16 - 200);
});

test('a short title keeps its wanted size and line height', () => {
    const fit = fitText({ measure, title: 'Faixa', subtitle: 'Artista', size: 48, lineRatio: 55 / 48, maxWidth: 840, maxHeight: 1000 });
    assert.equal(fit.size, 48);
    assert.equal(fit.lineHeight, 55);
    assert.deepEqual(fit.titleLines, ['FAIXA']);
    assert.deepEqual(fit.subtitleLines, ['ARTISTA']);
});

test('at the minimum size a title that still does not fit ends with an ellipsis', () => {
    const fit = fitText({ measure, title: LONG_TITLE, subtitle: '', size: 48, lineRatio: 55 / 48, maxWidth: 840, maxHeight: 30 });
    assert.equal(fit.size, 24);
    assert.equal(fit.titleLines.length, 1);
    assert.ok(fit.titleLines[0].endsWith('…'));
    assert.ok(measure(fit.titleLines[0], 'bold', 24) <= 840);
});

test('a hidden subtitle takes no room', () => {
    const fit = fitText({ measure, title: 'Faixa', subtitle: '', size: 48, lineRatio: 55 / 48, maxWidth: 840, maxHeight: 1000 });
    assert.deepEqual(fit.subtitleLines, []);
});

test('a 200 letter word is cut with an ellipsis at the minimum size', () => {
    const fit = fitText({ measure, title: 'A'.repeat(200), subtitle: '', size: 48, lineRatio: 55 / 48, maxWidth: 840, maxHeight: 1000 });
    assert.equal(fit.size, 24);
    assert.equal(fit.titleLines.length, 1);
    assert.ok(fit.titleLines[0].endsWith('…'));
    assert.ok(measure(fit.titleLines[0], 'bold', 24) <= 840);
});

test('an empty title does not throw', () => {
    const fit = fitText({ measure, title: '', subtitle: '', size: 48, lineRatio: 55 / 48, maxWidth: 840, maxHeight: 1000 });
    assert.deepEqual(fit.titleLines, []);
});
