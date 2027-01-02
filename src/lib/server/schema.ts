import { readFigmaLink } from '../figma.ts';
import { boardProblem, MAX_ITEM_POINTS, MAX_ITEMS } from '../learn/board.ts';
import { z } from 'zod';

/** A flat file name with a known type: no slashes, so it can never leave the media folder. */
export const MEDIA_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(png|jpe?g|webp|mp4|mov)$/;
/** The folder of a HyperFrames project on your Mac. */
export const PROJECT = /^[a-z0-9][a-z0-9-]{0,63}$/;

const id = z
	.string()
	.min(1)
	.max(200)
	.regex(/^[A-Za-z0-9._:-]+$/, 'ids use letters, numbers, and . _ : -');

const text = z.string().max(20000);

export const diagramSchema = z.object({
	caption: text.optional(),
	nodes: z
		.array(
			z.object({
				id: id,
				label: text,
				detail: text.optional(),
				kind: z.string().max(40).optional()
			})
		)
		.max(40)
		.default([]),
	edges: z
		.array(
			z.object({
				from: z.string().max(200),
				to: z.string().max(200),
				label: text.optional()
			})
		)
		.max(40)
		.default([])
});

export const studyBlockSchema = z.object({
	id: id,
	heading: text.optional(),
	kind: z.enum(['text', 'callout', 'equation', 'steps', 'diagram', 'rows', 'list']),
	text: text.optional(),
	lead: text.optional(),
	equation: text.optional(),
	steps: z
		.array(
			z.object({
				title: text,
				detail: text.optional()
			})
		)
		.max(40)
		.optional(),
	diagram: diagramSchema.optional(),
	rows: z
		.array(
			z.object({
				lead: text.optional(),
				title: text,
				detail: text.optional()
			})
		)
		.max(40)
		.optional(),
	items: z.array(text).max(40).optional()
});

const blockGroupSchema = z.object({
	intro: text.optional(),
	blocks: z.array(studyBlockSchema).max(80)
});

export const daySchema = z
	.string()
	.regex(/^\d{4}-\d{2}-\d{2}$/)
	.refine((value) => {
		const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
		if (!match) return false;
		const y = Number(match[1]);
		const m = Number(match[2]);
		const d = Number(match[3]);
		const date = new Date(Date.UTC(y, m - 1, d));
		return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
	}, 'use a real YYYY-MM-DD date');

const httpUrl = z
	.string()
	.max(2000)
	.refine((value) => {
		try {
			const url = new URL(value);
			return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password;
		} catch {
			return false;
		}
	}, 'use an http or https url');

const stepSchema = z.object({
	title: text,
	detail: text.optional()
});

export const guideSchema = z.object({
	summary: text.optional(),
	why: text.optional(),
	duration: z.string().max(80).optional(),
	steps: z.array(stepSchema).max(40).optional(),
	script: text.optional(),
	cut: z.array(stepSchema).max(40).optional(),
	tools: z
		.array(
			z.object({
				name: z.string().min(1).max(200),
				url: httpUrl.optional(),
				note: text.optional()
			})
		)
		.max(20)
		.optional(),
	links: z
		.array(
			z.object({
				label: z.string().min(1).max(200),
				url: httpUrl
			})
		)
		.max(20)
		.optional(),
	checklist: z
		.array(
			z.object({
				id: id,
				text: text,
				done: z.boolean().optional(),
				force_status: z.boolean().optional()
			})
		)
		.max(40)
		.optional(),
	plan_ref: id.optional()
});

const milestoneSchema = z.object({
	id: id,
	title: text,
	due: daySchema.optional(),
	detail: text.optional()
});

const phaseSchema = z.object({
	id: id,
	title: text,
	detail: text.optional(),
	order: z.number().int().min(0).max(10000),
	milestones: z.array(milestoneSchema).max(40).default([])
});

export const planSchema = z.object({
	phases: z.array(phaseSchema).max(40)
});

export const ingestSchema = z.object({
	id: id,
	type: z.enum(['daily', 'weekly', 'ad_hoc']),
	timezone: z.string().min(1).max(80).default('America/Sao_Paulo'),
	for_date: z
		.string()
		.regex(/^\d{4}-\d{2}-\d{2}$/)
		.optional(),
	title: text.optional(),
	push: z
		.object({
			title: z.string().min(1).max(120),
			body: z.string().min(1).max(240)
		})
		.optional(),
	today: z
		.object({
			date_label: text.optional(),
			for_date: z
				.string()
				.regex(/^\d{4}-\d{2}-\d{2}$/)
				.optional(),
			lesson: text.optional(),
			where_it_goes: text.optional(),
			pillar: text.optional(),
			body: text.optional(),
			hook: text.optional(),
			talking_points: z.array(text).max(40).optional(),
			whiteboard: diagramSchema.optional(),
			cta: text.optional()
		})
		.optional(),
	week: z
		.object({
			intro: text.optional(),
			items: z
				.array(
					z.object({
						id: id,
						date: daySchema.optional(),
						lead: text.optional(),
						title: text,
						detail: text.optional(),
						meta: text.optional(),
						status: z
							.object({
								label: z.string().min(1).max(80),
								tone: z.enum(['default', 'warning', 'success', 'info']).optional()
							})
							.optional(),
						guide: guideSchema.optional()
					})
				)
				.max(100)
		})
		.optional(),
	todos: z
		.object({
			intro: text.optional(),
			items: z
				.array(
					z.object({
						id: id,
						date: daySchema.optional(),
						text: text,
						meta: text.optional(),
						area: z.enum(['decide', 'create', 'do']).nullable().optional(),
						brand: z.string().min(1).max(40).nullable().optional(),
						channel: z.string().min(1).max(40).nullable().optional(),
						xp: z.number().int().min(5).max(100).nullable().optional(),
						done: z.boolean().optional(),
						force_status: z.boolean().optional(),
						archived: z.boolean().optional(),
						replace_edit: z.boolean().optional(),
						guide: guideSchema.optional()
					})
				)
				.max(200)
		})
		.optional(),
	board: z
		.object({
			items: z
				.array(
					z.object({
						id: id,
						text: z.string().trim().min(1).max(80),
						at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().default(null),
						points: z.number().int().min(1).max(MAX_ITEM_POINTS),
						auto: z.enum(['task', 'post', 'learn', 'journal']).nullable().default(null)
					})
				)
				.max(MAX_ITEMS)
				.superRefine((items, ctx) => {
					const problem = boardProblem(items);
					if (problem) ctx.addIssue({ code: 'custom', message: problem });
				}),
			replace_edit: z.boolean().optional()
		})
		.optional(),
	pieces: z
		.array(
			z.object({
				id: id,
				title: z.string().min(1).max(200),
				brand: z.string().min(1).max(40).optional(),
				channel: z.string().min(1).max(40).optional(),
				part: z.string().min(1).max(80).optional(),
				post_on: daySchema.optional(),
				note: text.optional(),
				format: id.optional(),
				figma: z.string().max(500).refine((link) => readFigmaLink(link), 'use a figma.com link to a slide').optional(),
				hyperframes: z.string().regex(PROJECT).optional(),
				posts: z
					.array(z.object({ label: z.string().trim().min(1).max(40).optional(), text: z.string().min(1).max(4000), media: z.array(z.string().regex(MEDIA_NAME)).max(10).default([]) }))
					.min(1)
					.max(25),
				archived: z.boolean().optional(),
				replace_edit: z.boolean().optional()
			})
		)
		.max(200)
		.optional(),
	cook: z
		.array(
			z.object({
				id: id,
				title: z.string().trim().min(1).max(200).optional(),
				posts: z.array(z.object({ label: z.string().trim().min(1).max(40).optional(), text: z.string().trim().min(1).max(25_000) })).min(1).max(12).optional(),
				film: z.object({ place: z.string().trim().min(1).max(400), action: z.string().trim().min(1).max(600), camera: z.string().trim().min(1).max(400).optional() }).optional(),
				heard: z.string().trim().min(1).max(20_000).optional(),
				hyperframes: z.string().regex(PROJECT).optional(),
				video: z.string().regex(/^cut-[\w-]+\.(mp4|mov)$/).optional(),
				from: z.array(z.string().regex(/^raw-[\w-]+\.(mp4|mov)$/)).max(20).optional(),
				replace_edit: z.boolean().optional()
			})
		)
		.max(20)
		.optional(),
	serve: z.array(z.object({ id: id, post_on: daySchema })).max(20).optional(),
	notes: z
		.array(
			z.object({
				id: id,
				text: z.string().trim().min(1).max(4000),
				about: z.object({ kind: z.enum(['todo', 'week', 'piece']), id: id }).optional()
			})
		)
		.max(50)
		.optional(),
	plan: planSchema.optional(),
	study: blockGroupSchema.optional(),
	reels_rules: blockGroupSchema.optional(),
	decisions: z
		.array(
			z.object({
				id: id,
				title: text,
				detail: text.optional()
			})
		)
		.max(50)
		.optional()
}).superRefine((payload, ctx) => {
	if (!payload.plan) return;
	const seen = new Set<string>();
	payload.plan.phases.forEach((phase, phaseIndex) => {
		if (seen.has(phase.id)) {
			ctx.addIssue({
				code: z.ZodIssueCode.custom,
				path: ['plan', 'phases', phaseIndex, 'id'],
				message: 'plan ids must be unique across phases and milestones'
			});
		}
		seen.add(phase.id);
		phase.milestones.forEach((milestone, milestoneIndex) => {
			if (seen.has(milestone.id)) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					path: ['plan', 'phases', phaseIndex, 'milestones', milestoneIndex, 'id'],
					message: 'plan ids must be unique across phases and milestones'
				});
			}
			seen.add(milestone.id);
		});
	});
});

export type IngestPayload = z.infer<typeof ingestSchema>;
export type Diagram = z.infer<typeof diagramSchema>;
export type StudyBlock = z.infer<typeof studyBlockSchema>;

export const answerSchema = z.object({
	action: z.enum(['approved', 'rejected', 'commented']),
	comment: z.string().max(4000).optional()
});

export const deleteSchema = z.object({
	confirm: z.literal('DELETE MY POKEDEX DATA'),
	keep_passkey: z.boolean()
});

export const pushSubSchema = z.object({
	endpoint: z.string().url().max(2000),
	keys: z.object({
		p256dh: z.string().min(1).max(400),
		auth: z.string().min(1).max(400)
	})
});
