
import { getPaletteSync } from 'colorthief';


export async function extractPalette(imgUrl) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.referrerPolicy = 'no-referrer';
        
        img.onload = () => {
            try {
                const palette = getPaletteSync(img, { colorCount: 5, colorSpace: 'rgb' }).map(color => color.hex());

                resolve({
                    dominant: palette[0],
                    palette
                });
            } catch (error) {
                reject(error);
            }
        };
        
        img.onerror = () => reject(new Error('Erro ao carregar imagem para extração de cores'));
        img.src = imgUrl;
    });
}