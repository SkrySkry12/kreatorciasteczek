import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Słodki Nadruk — jadalny nadruk na ciasteczkach',
    short_name: 'Słodki Nadruk',
    description: 'Ciasteczka i pierniki z jadalnym nadrukiem Twojego projektu — na wesela, urodziny, eventy i promocję marki.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FBF7F0',
    theme_color: '#8B6914',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    ],
  }
}
