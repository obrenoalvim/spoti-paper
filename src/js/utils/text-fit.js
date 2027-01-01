import { wrapText } from './format-utils.js';

export const SUBTITLE_LINE_HEIGHT = 32;
export const TITLE_GAP = 10;

const SUBTITLE_SIZE = 28;
const SUBTITLE_MAX_LINES = 2;
const TEXT_GAP = 16;
const BOTTOM_MARGIN = 40;
const MIN_SIZE = 24;
const ELLIPSIS = '…';

function column({ X, ALIGN }, width) {
    if (ALIGN === 'center') return [X - width / 2, X + width / 2];
    if (ALIGN === 'right') return [X - width, X];
    return [X, X + width];
}

function coverBox({ X, Y, SIZE, FRAME, VINYL }, scale) {
    const size = SIZE * scale;
    if (VINYL) {
        const radius = size / 2 + (VINYL.RING_COUNT || 4) * (VINYL.RING_GAP || 26);
        const cx = X + size / 2;
        const cy = Y + size / 2;
        return { left: cx - radius, right: cx + radius, top: cy - radius, bottom: cy + radius };
    }
    if (FRAME) {
        const border = FRAME.BORDER || 24;
        return { left: X - border, right: X + size + border, top: Y - border, bottom: Y + size + border + (FRAME.CAPTION_HEIGHT || 90) };
    }
    return { left: X, right: X + size, top: Y, bottom: Y + size };
}

function obstacles(cfg, settings) {
    const boxes = [coverBox(cfg.COVER, settings.coverScale || 1)];

    if (settings.showSpotifyCode !== false) {
        const { X, Y, WIDTH, HEIGHT } = cfg.SPOTIFY_CODE;
        const scale = settings.spotifyCodeScale || 1;
        boxes.push({ left: X, right: X + WIDTH * scale, top: Y, bottom: Y + HEIGHT * scale });
    }

    if (settings.showPalette !== false) {
        const { START_X, START_Y, COLOR_WIDTH, COLOR_HEIGHT, COLOR_GAP } = cfg.PALETTE;
        const count = settings.paletteCount || 5;
        boxes.push({
            left: START_X,
            right: START_X + count * COLOR_WIDTH + (count - 1) * COLOR_GAP,
            top: START_Y,
            bottom: START_Y + COLOR_HEIGHT
        });
    }

    if (cfg.PERFORATION) {
        boxes.push({ left: 0, right: cfg.WIDTH, top: cfg.PERFORATION.Y, bottom: cfg.PERFORATION.Y });
    }

    boxes.push({ left: 0, right: cfg.WIDTH, top: cfg.DURATION.Y, bottom: cfg.DURATION.Y });

    return boxes;
}

export function textRoom(cfg, settings = {}) {
    const { TITLE, TEXT_MAX_WIDTH } = cfg;
    const [left, right] = column(TITLE, TEXT_MAX_WIDTH);
    let limit = cfg.HEIGHT - BOTTOM_MARGIN;

    for (const box of obstacles(cfg, settings)) {
        const crossesColumn = box.left < right && box.right > left;
        if (crossesColumn && box.top > TITLE.Y && box.top < limit) limit = box.top;
    }

    return limit - TITLE.Y - TEXT_GAP;
}

function wrap(measure, text, weight, size, maxWidth) {
    const ctx = { measureText: (line) => ({ width: measure(line, weight, size) }) };
    return wrapText(ctx, text, maxWidth);
}

function clip(text, weight, size, maxWidth, measure) {
    if (measure(text, weight, size) <= maxWidth) return text;
    let cut = text;
    while (cut.length > 1 && measure(cut.trimEnd() + ELLIPSIS, weight, size) > maxWidth) cut = cut.slice(0, -1);
    return cut.trimEnd() + ELLIPSIS;
}

export function fitText({ measure, title, subtitle, size, lineRatio, maxWidth, maxHeight }) {
    const titleText = (title || '').toUpperCase();
    const subtitleWrapped = wrap(measure, (subtitle || '').toUpperCase(), 'normal', SUBTITLE_SIZE, maxWidth);
    const subtitleLines = (subtitleWrapped.length > SUBTITLE_MAX_LINES
        ? [subtitleWrapped[0], subtitleWrapped.slice(1).join(' ')]
        : subtitleWrapped
    ).map((line) => clip(line, 'normal', SUBTITLE_SIZE, maxWidth, measure));
    const subtitleHeight = subtitleLines.length ? TITLE_GAP + subtitleLines.length * SUBTITLE_LINE_HEIGHT : 0;

    const fits = (lines, s) => lines.every((line) => measure(line, 'bold', s) <= maxWidth)
        && lines.length * s * lineRatio + subtitleHeight <= maxHeight;

    let s = size;
    let lines = wrap(measure, titleText, 'bold', s, maxWidth);
    while (!fits(lines, s) && s > MIN_SIZE) {
        s = Math.max(MIN_SIZE, s - 2);
        lines = wrap(measure, titleText, 'bold', s, maxWidth);
    }

    if (!fits(lines, s)) {
        const count = Math.max(1, Math.floor((maxHeight - subtitleHeight) / (s * lineRatio)));
        if (count < lines.length) lines = [...lines.slice(0, count - 1), lines.slice(count - 1).join(' ')];
        lines = lines.map((line) => clip(line, 'bold', s, maxWidth, measure));
    }

    return { size: s, lineHeight: s * lineRatio, titleLines: lines, subtitleLines };
}
