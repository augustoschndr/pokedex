import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({ out: 'build' }),
		csrf: {
			trustedOrigins: []
		},
		csp: {
			mode: 'auto',
			directives: {
				'default-src': ['self'],
				'script-src': ['self', 'sha256-wvzzTxhmardDbKd8CPlkIzpBKRKEYEOXOO6qoRkOijM='],
				'style-src': ['self', 'unsafe-inline'],
				'img-src': ['self', 'data:'],
				'media-src': ['self', 'blob:', 'mediastream:', 'https://*.fbcdn.net', 'https://*.cdninstagram.com'],
				'font-src': ['self'],
				'connect-src': ['self'],
				'frame-src': ['https://www.youtube-nocookie.com'],
				'manifest-src': ['self'],
				'worker-src': ['self'],
				'base-uri': ['self'],
				'form-action': ['self'],
				'frame-ancestors': ['none']
			}
		}
	}
};

export default config;
