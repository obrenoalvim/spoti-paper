

export function parseSpotifyUrl(url) {
    const match = url.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|artist)\/([a-zA-Z0-9]+)/)
        || url.match(/^spotify:(track|album|playlist|artist):([a-zA-Z0-9]+)$/);

    if (match) {
        return {
            type: match[1],
            id: match[2]
        };
    }
    return null;
}


export function toSpotifyUri(input) {
    if (!input) return null;
    const parsed = parseSpotifyUrl(input);
    if (!parsed) return null;
    return `spotify:${parsed.type}:${parsed.id}`;
}


export function generateSpotifyCodeUrl(spotifyInput) {
    const spotifyUri = toSpotifyUri(spotifyInput);
    if (!spotifyUri) return '';
    const bgHex = '000000';
    const barColor = 'white';
    const size = 640;
    const encodedUri = encodeURIComponent(spotifyUri);
    return `https://scannables.scdn.co/uri/plain/png/${bgHex}/${barColor}/${size}/${encodedUri}`;
}