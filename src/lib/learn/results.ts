/** What one post brought back. Replies are counted but pay nothing: chats (real conversations) and clients are the value. */
export type Brought = { replies: number; convos: number; clients: number };

/** Logging pays even when a post brought nothing, so an honest zero is never the worse choice. */
export const LOG_XP = 10;
export const CONVO_XP = 10;
export const CLIENT_XP = 50;
export const LIMITS: Brought = { replies: 999, convos: 99, clients: 20 };

export const resultXp = (b: Brought) => LOG_XP + b.convos * CONVO_XP + b.clients * CLIENT_XP;

/** One client outweighs any number of conversations, one conversation any number of replies. */
export const score = (b: Brought) => b.clients * 1e6 + b.convos * 1e3 + b.replies;

/** The week's posts split into what to repeat, what to drop, and what still needs its numbers. */
export function weekReview<T extends { brought: Brought | null }>(posts: T[]) {
	const logged = posts.filter((p): p is T & { brought: Brought } => p.brought !== null);
	const ranked = [...logged].sort((a, b) => score(b.brought) - score(a.brought));
	// Only chats and clients count as working: replies alone pay nothing, so they don't make the top.
	const worked = (b: Brought) => b.convos > 0 || b.clients > 0;
	const top = ranked.filter((p) => worked(p.brought)).slice(0, 3);
	// Bottom only once there is more than a top to compare with, and only posts that brought no chat or client.
	const bottom = ranked.length > 3 ? ranked.filter((p) => !worked(p.brought)).slice(-3).reverse() : [];
	const totals = logged.reduce((sum, p) => ({ replies: sum.replies + p.brought.replies, convos: sum.convos + p.brought.convos, clients: sum.clients + p.brought.clients }), { replies: 0, convos: 0, clients: 0 });
	return { top, bottom, open: posts.filter((p) => p.brought === null), totals, logged: logged.length };
}

/** "1 client · 2 chats", or "Nothing yet" for an honest zero. Replies only when nothing bigger came. */
export function broughtLine(b: Brought): string {
	const parts = [
		b.clients ? `${b.clients} client${b.clients === 1 ? '' : 's'}` : '',
		b.convos ? `${b.convos} chat${b.convos === 1 ? '' : 's'}` : '',
		!b.clients && !b.convos && b.replies ? `${b.replies} repl${b.replies === 1 ? 'y' : 'ies'}` : ''
	].filter(Boolean);
	return parts.join(' · ') || 'Nothing yet';
}
