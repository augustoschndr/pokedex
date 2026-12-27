import { z } from 'zod';
import { oneLine } from '$lib/one-line';
import type { TaskEdit } from './content';
import { daySchema } from './schema';

const short = z.string().trim().max(40).transform((v) => v || null);
const schema = z.object({
	text: z.string().trim().min(1).max(20000),
	meta: z.string().trim().max(20000).transform((v) => v.replaceAll('\r\n', '\n') || null),
	area: z.enum(['decide', 'create', 'do']),
	brand: short,
	channel: short,
	date: z.union([z.literal('').transform(() => null), daySchema]),
	steps: z
		.string()
		.max(200000)
		.transform((v) => v.split('\n').map(oneLine).filter(Boolean).slice(0, 40))
});

export function readTaskForm(form: FormData): TaskEdit | null {
	const parsed = schema.safeParse(Object.fromEntries(form));
	return parsed.success ? parsed.data : null;
}
