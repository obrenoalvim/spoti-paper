import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSpotifyUrl, generateSpotifyCodeUrl } from '../src/js/utils/spotify-utils.js';
import { generateRandomString, generateCodeChallenge } from '../src/js/utils/crypto-utils.js';

test('reads links with and without the country prefix', () => {
    const track = { type: 'track', id: '4uLU6hMCjMI75M1A2tKUQC' };
    assert.deepEqual(parseSpotifyUrl('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc'), track);
    assert.deepEqual(parseSpotifyUrl('https://open.spotify.com/intl-pt/track/4uLU6hMCjMI75M1A2tKUQC'), track);
    assert.equal(parseSpotifyUrl('https://open.spotify.com/show/4uLU6hMCjMI75M1A2tKUQC'), null);
    assert.match(generateSpotifyCodeUrl('https://open.spotify.com/intl-pt/album/abc'), /spotify%3Aalbum%3Aabc$/);
});

test('reads every link type, with country prefix, query or spotify: URI', () => {
    for (const type of ['track', 'album', 'playlist', 'artist']) {
        const expected = { type, id: 'abc123' };
        assert.deepEqual(parseSpotifyUrl(`https://open.spotify.com/${type}/abc123`), expected);
        assert.deepEqual(parseSpotifyUrl(`https://open.spotify.com/intl-pt/${type}/abc123?si=xyz`), expected);
        assert.deepEqual(parseSpotifyUrl(`spotify:${type}:abc123`), expected);
    }
    assert.equal(parseSpotifyUrl('spotify:show:abc123'), null);
    assert.equal(parseSpotifyUrl('qualquer texto'), null);
    assert.match(generateSpotifyCodeUrl('spotify:playlist:abc123'), /spotify%3Aplaylist%3Aabc123$/);
});

test('login verifier has the right size and alphabet, and the challenge follows RFC 7636', async () => {
    assert.match(generateRandomString(64), /^[A-Za-z0-9\-._~]{64}$/);
    assert.equal(await generateCodeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'), 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});
