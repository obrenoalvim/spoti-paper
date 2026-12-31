import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const file = new URL('../src/js/services/spotify-auth.js', import.meta.url);
const source = readFileSync(file, 'utf8')
    .replace(/^import .*config\.js';$/m, "const SPOTIFY_CONFIG = { CLIENT_ID: 'id', REDIRECT_URI: 'https://app.test', TOKEN_URL: 'https://token.test', AUTH_URL: 'https://auth.test', SCOPES: 's' };")
    .replace(/from '(\.\.\/[^']+)'/g, (_, path) => `from '${new URL(path, file)}'`);
const { SpotifyAuth } = await import('data:text/javascript,' + encodeURIComponent(source));

function browser(t, search, stored = {}) {
    const storage = new Map(Object.entries(stored));
    const errorEl = { textContent: '', classList: { add() {} } };
    const page = { url: '/' + search };
    globalThis.sessionStorage = {
        getItem: (key) => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value),
        removeItem: (key) => storage.delete(key)
    };
    globalThis.document = { title: '', getElementById: (id) => (id === 'errorMessage' ? errorEl : null) };
    globalThis.window = {
        location: { search, pathname: '/' },
        history: { replaceState: (_, __, url) => (page.url = url) }
    };
    const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('{"access_token":"tok"}'));
    return { storage, errorEl, page, fetch };
}

const pending = { code_verifier: 'v', oauth_state: 's1' };

test('a refused login cleans the url and explains itself', async (t) => {
    const { storage, errorEl, page, fetch } = browser(t, '?error=access_denied&state=s1', pending);
    await new SpotifyAuth().handleAuthCallback();
    assert.equal(page.url, '/');
    assert.equal(storage.has('code_verifier'), false);
    assert.equal(errorEl.textContent, 'Você não autorizou o acesso. Dá para usar sem login.');
    assert.equal(fetch.mock.callCount(), 0);
});

for (const search of ['?code=c&state=other', '?code=c']) {
    test(`a return with ${search} is rejected without asking for a token`, async (t) => {
        const { storage, errorEl, page, fetch } = browser(t, search, pending);
        await new SpotifyAuth().handleAuthCallback();
        assert.equal(fetch.mock.callCount(), 0);
        assert.equal(errorEl.textContent, 'Não foi possível confirmar o login. Tente conectar de novo.');
        assert.equal(page.url, '/');
        assert.equal(storage.has('code_verifier'), false);
    });
}

test('a matching state stores the token and cleans up', async (t) => {
    const { storage, page } = browser(t, '?code=c&state=s1', pending);
    await new SpotifyAuth().handleAuthCallback();
    assert.equal(storage.get('spotify_access_token'), 'tok');
    assert.equal(storage.has('code_verifier'), false);
    assert.equal(page.url, '/');
});

test('a used code still cleans the url and the verifier', async (t) => {
    const { storage, page } = browser(t, '?code=c&state=s1', pending);
    t.mock.method(globalThis, 'fetch', async () => new Response('{"error":"invalid_grant"}', { status: 400 }));
    await new SpotifyAuth().handleAuthCallback();
    assert.equal(page.url, '/');
    assert.equal(storage.has('code_verifier'), false);
});

test('authenticate sends the state it stored', async (t) => {
    const { storage } = browser(t, '');
    await new SpotifyAuth().authenticate();
    const state = window.location.searchParams.get('state');
    assert.ok(state);
    assert.equal(state, storage.get('oauth_state'));
});
