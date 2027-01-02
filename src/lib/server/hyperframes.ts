import { safeEqual, signBody } from './crypto';
import { sessionSecret } from './env';
import { nowMs } from './time';

const signature = (userId: string, pieceId: string, until: number) => signBody(`video:${userId}:${pieceId}:${until}`, sessionSecret());

/** Asks your Mac to export the project and send the video to this one post. The link is its only key, good for a day, so no password lives on the Mac. */
export function sendLink(userId: string, pieceId: string, project: string): string {
	const until = nowMs() + 86_400_000;
	return `pokedex-video://send/${project}?${new URLSearchParams({ piece: pieceId, user: userId, until: String(until), sig: signature(userId, pieceId, until) })}`;
}

export function sendOk(pieceId: string, query: URLSearchParams): boolean {
	const until = Number(query.get('until'));
	return until > nowMs() && safeEqual(query.get('sig') ?? '', signature(query.get('user') ?? '', pieceId, until));
}
