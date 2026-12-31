export const TAB_HREFS = ['/today', '/week', '/you', '/roadmap', '/learn'] as const;

export type TabHref = (typeof TAB_HREFS)[number];

/** Tabs with more than one view of the same work. Each view keeps its own address, and the switch under the title moves between them. */
export const SECTIONS: Partial<Record<TabHref, { href: string; label: string }[]>> = {
	'/you': [
		{ href: '/you', label: 'To do' },
		{ href: '/decisions', label: 'Decide' },
		{ href: '/plan', label: 'Missions' }
	],
	'/roadmap': [
		{ href: '/roadmap', label: 'Roadmap' },
		{ href: '/learn/bank', label: 'Bank' },
		{ href: '/published', label: 'Posted' },
		{ href: '/reach', label: 'Reach' }
	],
	'/learn': [
		{ href: '/learn', label: 'Quests' },
		{ href: '/learn/formats', label: 'Formats' }
	]
};

/** You: your belt, your notebook, Claude and the settings. Opened from the top of every tab, so it is not a tab itself. */
export const YOU = '/more';
const YOU_ROOTS = ['/settings', '/briefs', '/study', '/talk', '/belt', '/learn/journal'] as const;

const NAMES: [string, string][] = [
	['/today/', 'Your day'],
	['/today', 'Today'],
	['/week/', 'Task'],
	['/week', 'Week'],
	['/you/', 'Task'],
	['/you', 'Tasks'],
	['/decisions', 'Decide'],
	['/plan/', 'Mission'],
	['/plan', 'Missions'],
	['/roadmap/', 'Post'],
	['/roadmap', 'Roadmap'],
	['/learn/bank', 'Bank'],
	['/learn/review', 'Review'],
	['/learn/journal', 'Journal'],
	['/learn/formats', 'Formats'],
	['/learn/', 'Quest'],
	['/learn', 'Learn'],
	['/published/', 'Post'],
	['/published', 'Posted'],
	['/reach', 'Reach'],
	['/talk', 'Claude'],
	['/belt', 'Belt'],
	['/study', 'Study'],
	['/briefs', 'Briefs'],
	['/settings/', 'Accounts'],
	['/settings', 'Settings'],
	[YOU, 'You']
];

/** What Back calls a page. */
export function placeName(path: string): string | null {
	return NAMES.find(([root]) => (root.endsWith('/') ? path.startsWith(root) : path === root))?.[1] ?? null;
}

export function isTab(path: string): path is TabHref {
	return (TAB_HREFS as readonly string[]).includes(path);
}

function owns(path: string, root: string): boolean {
	return path === root || path.startsWith(`${root}/`);
}

/** The tab whose switch holds this page, for a tab and its views. Pages opened from them have none. */
export function sectionTab(path: string): TabHref | null {
	if (isTab(path)) return path;
	return TAB_HREFS.find((tab) => SECTIONS[tab]?.some((view) => view.href === path)) ?? null;
}

/** The tab, or You, that a page belongs to when nothing says where it was opened from. */
export function tabRoot(path: string): TabHref | typeof YOU | null {
	const section = sectionTab(path);
	if (section) return section;
	if (owns(path, YOU) || YOU_ROOTS.some((root) => owns(path, root))) return YOU;
	if (path === '/week/plan' || owns(path, '/plan')) return '/you';
	if (path === '/learn/review' || owns(path, '/published')) return '/roadmap';
	// A quest is full screen, without the menu.
	return TAB_HREFS.find((tab) => tab !== '/learn' && owns(path, tab)) ?? null;
}

export function tabIndex(path: string): number {
	const root = tabRoot(path);
	return (TAB_HREFS as readonly (string | null)[]).indexOf(root);
}

export function showsTabs(path: string): boolean {
	return tabRoot(path) !== null;
}

/** direction 1 is the next tab (finger moved left). */
export function neighbor(path: string, direction: -1 | 1): TabHref | null {
	const index = (TAB_HREFS as readonly string[]).indexOf(path);
	if (index < 0) return null;
	return TAB_HREFS[index + direction] ?? null;
}

/** How far the page follows a finger. Past the first or last tab, it resists. */
export function follow(dx: number, width: number, atStart: boolean, atEnd: boolean): number {
	if (atStart && dx > 0) return Math.min(dx * 0.3, width * 0.35);
	if (atEnd && dx < 0) return Math.max(dx * 0.3, -width * 0.35);
	return Math.max(-width, Math.min(width, dx));
}

/**
 * 1 commits toward the next tab, -1 toward the previous, 0 snaps back.
 * Velocity is px/ms; a short flick counts as well as a long drag.
 */
export function commitDirection(dx: number, width: number, velocity: number): -1 | 0 | 1 {
	const dist = Math.max(48, width * 0.22);
	const score = dx + velocity * 140;
	if (score <= -dist) return 1;
	if (score >= dist) return -1;
	return 0;
}

/**
 * One step of an underdamped spring. Offset is in px, velocity in px/s, dt in seconds.
 * The settle keeps the release speed when it points at the target and drops it when it does not.
 */
export function aimedVelocity(offset: number, target: number, velocityPxPerMs: number): number {
	const perSecond = velocityPxPerMs * 1000;
	if ((target - offset) * perSecond < 0) return 0;
	return perSecond;
}

export function stepSpring(
	offset: number,
	target: number,
	velocity: number,
	dt: number
): { offset: number; velocity: number; settled: boolean } {
	const step = Math.min(Math.max(dt, 0), 0.032);
	const stiffness = 420;
	const damping = 32;
	const nextVelocity = velocity + (-stiffness * (offset - target) - damping * velocity) * step;
	const next = offset + nextVelocity * step;
	const settled = Math.abs(next - target) < 0.5 && Math.abs(nextVelocity) < 40;
	return settled
		? { offset: target, velocity: 0, settled: true }
		: { offset: next, velocity: nextVelocity, settled: false };
}
