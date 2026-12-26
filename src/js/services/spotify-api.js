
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

        if (response.status === 401) {
                        this.auth.logout();
            throw new Error('Token expirado. Faça login novamente.');
        }

        if (response.status === 403) {
            this.auth.logout();
            throw new Error('O Spotify não liberou esta conta para o app. Você saiu da conta: clique em Gerar de novo para usar sem login.');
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