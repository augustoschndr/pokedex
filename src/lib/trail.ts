import { sectionTab, tabRoot, YOU } from './tabs.ts';

/**
 * What each step of this window's history showed, by the number SvelteKit gives the step.
 * It lets Back name the page it returns to, and keeps the menu on the tab you came from.
 * shortcut: `sveltekit:history` is a private key of SvelteKit. Without it every Back falls back to the page's own parent.
 */
const KEY = 'trail';
const KEEP = 60;
/** A finished form is not a place to go back to. */
const SKIP = ['/you/new', '/login', '/setup', '/onboarding'];
let trail: Record<string, string> | null = null;

function read(): Record<string, string> {
	if (trail) return trail;
	try {
		trail = JSON.parse(sessionStorage.getItem(KEY) || '{}') as Record<string, string>;
	} catch {
		trail = {};
	}
	return trail;
}

const step = () => Number(history.state?.['sveltekit:history'] ?? NaN);

export function record(path: string): void {
	const at = step();
	if (Number.isNaN(at)) return;
	// A new step drops the ones that were ahead of it, as the browser does.
	const kept = Object.entries(read()).filter(([key]) => Number(key) < at).slice(-KEEP);
	trail = Object.fromEntries([...kept, [String(at), path]]);
	try {
		sessionStorage.setItem(KEY, JSON.stringify(trail));
	} catch {
		// Private windows may refuse: Back still works until a reload.
	}
}

/** The page one step back, when it was in the app and is worth returning to. */
export function cameFrom(): string | null {
	const from = read()[String(step() - 1)];
	return from && !SKIP.some((path) => from.startsWith(path)) ? from : null;
}

/** The tab to mark on the menu: the one a page was opened from, else the one it belongs to. */
export function markedTab(path: string): string | null {
	// Claude has its own row in the menu.
	if (path === '/talk') return path;
	if (sectionTab(path) || path === YOU) return tabRoot(path);
	const known = read();
	for (let at = step() - 1; known[String(at)]; at--) {
		const place = known[String(at)];
		if (sectionTab(place) || place === YOU) return tabRoot(place);
	}
	return tabRoot(path);
}
