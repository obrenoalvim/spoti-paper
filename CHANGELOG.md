# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- Playlist and artist links are accepted, and so are `spotify:` URIs, like `spotify:track:...`.

### Changed

- Vite upgraded to 8 and ColorThief to 3, and the project now targets Node 24.
- A Spotify rate limit (HTTP 429) is retried once after the wait Spotify asks for, instead of failing right away.
- An expired or refused Spotify login no longer stops the wallpaper: you are signed out, it is made without login (no artist or duration) and a short notice says why.

### Fixed

- Without login, the wallpaper no longer prints "ARTISTA DESCONHECIDO": Spotify stopped sending the artist, so the line stays empty until you type it in the Subtitle field.
- An account that the Spotify app does not accept is signed out with an explanation, instead of getting "Erro da API: 403" on every attempt with no way to sign out.
- Links with a country prefix, like `open.spotify.com/intl-pt/track/...`, are accepted.
- The example wallpaper no longer replaces the one you asked for while it was still loading.
- File names keep accents and non-Latin letters.
- Drawings started one after another no longer mix together when you change options quickly.
- The color palette in the portrait Poster style is centered.
- A refused or failed login no longer shows its error again on every reload, and refusing access is explained in plain words.
- Long titles and subtitles are shrunk or cut with an ellipsis, so they no longer run over the Spotify Code, the cover or the palette, and their lines no longer overlap at large sizes.

### Security

- The login verifier comes from the browser's secure random generator.
- The login checks the OAuth `state` parameter before asking for a token.
- Development and build tools updated, which closes published security flaws.
