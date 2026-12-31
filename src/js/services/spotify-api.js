
import { SPOTIFY_CONFIG } from '../config.js';

export class SpotifyAPI {
    constructor(auth) {
        this.auth = auth;
    }

        async apiCall(endpoint, retried = false) {
        if (!this.auth.isAuthenticated()) {
            throw new Error('Token de acesso não disponível');
        }

        const url = endpoint.startsWith('https://') ? endpoint : `${SPOTIFY_CONFIG.API_BASE_URL}${endpoint}`;
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${this.auth.getAccessToken()}`,
            },
        });

        if (response.status === 401 || response.status === 403) {
            this.auth.logout();
            const error = new Error(response.status === 401
                ? 'Seu login no Spotify venceu. Geramos sem ele, então artista e duração não aparecem.'
                : 'O Spotify não liberou esta conta para o app. Geramos sem login, então artista e duração não aparecem.');
            error.name = 'SpotifyAuthError';
            throw error;
        }

        if (response.status === 429) {
            const waitSeconds = Number(response.headers.get('Retry-After') ?? 1);
            if (!retried && waitSeconds <= 10) {
                await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
                return this.apiCall(endpoint, true);
            }
            throw new Error('Muitas requisições ao Spotify. Aguarde alguns instantes e tente novamente.');
        }

        if (!response.ok) {
            throw new Error(`Erro da API: ${response.status}`);
        }

        return response.json();
    }

    async getLinkData(url, parsed) {
        let notice;
        if (this.auth.isAuthenticated() && (parsed.type === 'track' || parsed.type === 'album')) {
            try {
                const trackData = parsed.type === 'track'
                    ? await this.getTrackData(parsed.id)
                    : await this.getAlbumData(parsed.id);
                return { trackData };
            } catch (error) {
                if (error.name !== 'SpotifyAuthError') throw error;
                notice = error.message;
            }
        }

        const oembedUrl = url.startsWith('spotify:') ? `https://open.spotify.com/${parsed.type}/${parsed.id}` : url;
        const oembedData = await this.getOEmbedData(oembedUrl);
        const trackData = {
            type: parsed.type,
            id: parsed.id,
            trackTitle: oembedData.title || 'Título Desconhecido',
            subtitleText: (oembedData.author_name || '').replace(/^by\s+/i, ''),
            durationMs: 0,
            albumCover: oembedData.thumbnail_url,
            spotifyUrl: oembedUrl
        };
        return { trackData, notice };
    }

        async getTrackData(trackId) {
        const data = await this.apiCall(`/tracks/${trackId}`);

        return {
            type: 'track',
            id: data.id,
            trackTitle: data.name,
            subtitleText: data.artists.map(artist => artist.name).join(', '),
            durationMs: data.duration_ms,
            albumCover: data.album.images[0]?.url,
            spotifyUrl: data.external_urls.spotify
        };
    }

        async getAlbumData(albumId) {
        const albumData = await this.apiCall(`/albums/${albumId}`);
        
                let totalDurationMs = 0;
        let tracks = albumData.tracks.items;
        let nextUrl = albumData.tracks.next;
        
                tracks.forEach(track => {
            totalDurationMs += track.duration_ms;
        });
        
                while (nextUrl) {
            const pageData = await this.apiCall(nextUrl);

            pageData.items.forEach(track => {
                totalDurationMs += track.duration_ms;
            });
            
            nextUrl = pageData.next;
        }

        return {
            type: 'album',
            id: albumData.id,
            trackTitle: albumData.name,
            subtitleText: albumData.artists.map(artist => artist.name).join(', '),
            durationMs: totalDurationMs,
            albumCover: albumData.images[0]?.url,
            spotifyUrl: albumData.external_urls.spotify
        };
    }

        async getOEmbedData(spotifyUrl) {
        const oembedUrl = `https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`;
        const response = await fetch(oembedUrl);
        
        if (!response.ok) {
            throw new Error('Erro ao obter dados via oEmbed');
        }
        
        return response.json();
    }
}