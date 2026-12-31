import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/js/services/spotify-api.js', import.meta.url), 'utf8')
    .replace(/^import .*$/m, "const SPOTIFY_CONFIG = { API_BASE_URL: 'https://api.test' };");
const { SpotifyAPI } = await import('data:text/javascript,' + encodeURIComponent(source));

const track = {
    id: 'abc',
    name: 'Faixa',
    duration_ms: 1000,
    artists: [{ name: 'Artista' }],
    album: { images: [{ url: 'https://img.test/cover.jpg' }] },
    external_urls: { spotify: 'https://open.spotify.com/track/abc' }
};

const album = {
    id: 'alb',
    name: 'Disco',
    artists: [{ name: 'Artista' }],
    images: [{ url: 'https://img.test/cover.jpg' }],
    external_urls: { spotify: 'https://open.spotify.com/album/alb' },
    tracks: { items: [{ duration_ms: 1000 }], next: 'https://api.test/albums/alb/tracks?offset=1' }
};

const json = (body) => new Response(JSON.stringify(body), { status: 200 });
const status = (code, headers = {}) => new Response('', { status: code, headers });

function apiWith(t, responses) {
    let signedOut = 0;
    const requested = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        requested.push(url);
        return responses.shift();
    });
    const api = new SpotifyAPI({ isAuthenticated: () => true, getAccessToken: () => 'x', logout: () => signedOut++ });
    return { api, requested, signedOut: () => signedOut };
}

test('an account the Spotify app does not accept is signed out', async (t) => {
    const { api, signedOut } = apiWith(t, [status(403)]);
    await assert.rejects(api.getTrackData('abc'), /sem login/);
    assert.equal(signedOut(), 1);
});

test('a 429 with a short Retry-After is retried once and then succeeds', async (t) => {
    const { api, requested } = apiWith(t, [status(429, { 'Retry-After': '0' }), json(track)]);
    const data = await api.getTrackData('abc');
    assert.equal(data.trackTitle, 'Faixa');
    assert.equal(requested.length, 2);
});

test('two 429 in a row fail after two calls', async (t) => {
    const { api, requested } = apiWith(t, [status(429, { 'Retry-After': '0' }), status(429, { 'Retry-After': '0' })]);
    await assert.rejects(api.getTrackData('abc'), /Muitas requisições/);
    assert.equal(requested.length, 2);
});

test('a Retry-After above 10 seconds fails at once', async (t) => {
    const { api, requested } = apiWith(t, [status(429, { 'Retry-After': '60' })]);
    await assert.rejects(api.getTrackData('abc'), /Muitas requisições/);
    assert.equal(requested.length, 1);
});

test('a 403 on an album page after the first is signed out', async (t) => {
    const { api, requested, signedOut } = apiWith(t, [json(album), status(403)]);
    await assert.rejects(api.getAlbumData('alb'), /sem login/);
    assert.equal(requested.length, 2);
    assert.equal(signedOut(), 1);
});

const link = 'https://open.spotify.com/track/abc';
const parsedLink = { type: 'track', id: 'abc' };
const oembed = { title: 'Faixa', thumbnail_url: 'https://img.test/cover.jpg' };

for (const [code, notice] of [[401, /login no Spotify venceu/], [403, /não liberou esta conta/]]) {
    test(`a ${code} falls back to oEmbed and signs out`, async (t) => {
        const { api, requested, signedOut } = apiWith(t, [status(code), json(oembed)]);
        const result = await api.getLinkData(link, parsedLink);
        assert.deepEqual(result.trackData, {
            type: 'track',
            id: 'abc',
            trackTitle: 'Faixa',
            subtitleText: '',
            durationMs: 0,
            albumCover: 'https://img.test/cover.jpg',
            spotifyUrl: link
        });
        assert.match(result.notice, notice);
        assert.match(requested[1], /\/oembed\?url=/);
        assert.equal(signedOut(), 1);
    });
}

test('a 500 does not fall back to oEmbed', async (t) => {
    const { api, requested, signedOut } = apiWith(t, [status(500)]);
    await assert.rejects(api.getLinkData(link, parsedLink), /Erro da API: 500/);
    assert.equal(requested.length, 1);
    assert.equal(signedOut(), 0);
});
