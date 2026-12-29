import { claudeWake } from './env';

const QUIET = process.env.CLAUDE_WAKE_QUIET_MS ? Number(process.env.CLAUDE_WAKE_QUIET_MS) : 15_000;
const AGAIN = [30_000, 300_000];
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Calls Claude's scheduled task after you write something, once you have been quiet for a moment.
 * Your words are not sent: Claude reads them from the API. shortcut: the timer lives in memory, a restart
 * inside the quiet time loses the call and the weekday update picks the note up.
 */
export function wakeClaude(): void {
	if (!claudeWake()) return;
	later(QUIET, 0);
}

function later(ms: number, attempt: number): void {
	clearTimeout(timer);
	timer = setTimeout(() => void call(attempt), ms);
	timer.unref();
}

async function call(attempt: number): Promise<void> {
	const wake = claudeWake();
	if (!wake) return;
	timer = undefined;
	let status = 0;
	try {
		const response = await fetch(wake.url, {
			method: 'POST',
			headers: { authorization: `Bearer ${wake.token}`, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
			body: JSON.stringify({ text: 'New in Pokedex.' }),
			redirect: 'error',
			signal: AbortSignal.timeout(20_000)
		});
		status = response.status;
	} catch {
		/* status 0: no answer */
	}
	if (status >= 200 && status < 300) return;
	console.error(`claude wake status=${status}`);
	// A newer note already set its own timer.
	if (!timer && AGAIN[attempt] && (status === 0 || status === 429 || status >= 500)) later(AGAIN[attempt], attempt + 1);
}
