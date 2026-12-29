import type { Platform } from '../social';
import { LESSONS, type Watch } from './course';

/** A structure worth copying. A Roadmap piece names the one it follows in `format`, so the page lists your own stories under it. */
export type Format = { id: string; name: string; when: string; parts: [name: string, what: string][]; /** Only a piece that really shows this shape. */ watch?: Watch };
export type Channel = { platform: Platform; name: string; signal: string; source: { name: string; url: string }; formats: Format[] };

// The real pieces already picked for the quests. Naming one that is gone fails loudly.
const from = (quest: string, i = 0): Watch => {
	const w = LESSONS.find((l) => l.id === quest)?.watch[i];
	if (!w) throw new Error(`No piece to watch in ${quest}`);
	return w;
};

export const CHANNELS: Channel[] = [
	{
		platform: 'x',
		name: 'X',
		signal: 'Among 15 builders who post in public, the two biggest hits were personal stories. Lists worth saving did well most often.',
		source: { name: 'Study of 1,209 posts', url: 'https://ligosocial.com/research/x-build-in-public-outliers' },
		formats: [
			{
				id: 'x-story',
				name: 'The story post',
				when: 'Something went wrong, surprised you or changed your mind.',
				parts: [
					['Line one', 'What happened, as you would tell a friend. No product name.'],
					['Middle', 'What it cost you, or why it mattered.'],
					['Turn', 'What you did about it, in one sentence.'],
					['Reply', 'How it works now, then one real question.']
				],
				watch: from('q-models')
			},
			{
				id: 'x-list',
				name: 'The list worth saving',
				when: 'You use a set of things that other people could use too.',
				parts: [
					['Line one', 'The exact number, and who it is for.'],
					['Items', 'One per line: the name, then what it does for you.'],
					['Reply', 'The link, and a question about what is missing.']
				],
				watch: from('q-raiox', 1)
			},
			{
				id: 'x-map',
				name: 'One picture of everything',
				when: 'You need to show how the pieces fit together.',
				parts: [
					['Line one', 'What it looked like from outside, before the picture.'],
					['Picture', 'Every part on one map, readable on a phone.'],
					['Reply', 'One line per part, then ask where people would start.']
				]
			},
			{
				id: 'x-number',
				name: 'The number in public',
				when: 'You can count the result, good or bad.',
				parts: [
					['Line one', 'What you did, with the number inside the sentence.'],
					['Proof', 'The real screen, as a picture or a short recording.'],
					['Truth', 'What broke on the way.'],
					['Reply', 'What you would do differently, or what comes next.']
				],
				watch: from('q-checkpoint', 1)
			}
		]
	},
	{
		platform: 'instagram',
		name: 'Instagram',
		signal: 'To reach people who don’t follow you, Instagram counts sends more than likes.',
		source: { name: 'Instagram’s head, January 2025', url: 'https://www.socialsamosa.com/news-2/instagram-reveals-key-factors-for-boosting-reach-8646916' },
		formats: [
			{
				id: 'ig-reel',
				name: 'The story Reel',
				when: 'One scene you can tell to the camera in under a minute.',
				parts: [
					['0 to 3 seconds', 'The strangest true sentence, said and written on screen.'],
					['Scene', 'Where you were and what you saw. One place only.'],
					['Turn', 'The moment it changed.'],
					['End', 'What you believe now, and who should get this video.']
				]
			},
			{
				id: 'ig-carousel',
				name: 'The carousel to keep',
				when: 'An idea with steps, or a set of objects people want to look at again.',
				parts: [
					['Slide 1', 'The promise, readable as a thumbnail.'],
					['Slide 2', 'Why it matters to the person swiping.'],
					['Slides 3 to 6', 'One idea or one object on each.'],
					['Last slide', 'One thing to do this week, and a reason to save it.']
				],
				watch: from('q-thesis')
			}
		]
	},
	{
		platform: 'youtube',
		name: 'YouTube',
		signal: 'Titles of 30 to 50 characters did best in almost every niche.',
		source: { name: 'Study of 18,080 channels', url: 'https://air.io/en/audience-growth/how-to-write-a-youtube-title-that-gets-clicked-research-across-11-niches' },
		formats: [
			{
				id: 'yt-origin',
				name: 'The origin film',
				when: 'People need to know who you are before they care what you build.',
				parts: [
					['First 30 seconds', 'The ending, and the question the film answers.'],
					['Low point', 'One concrete scene. Place, weather, what broke.'],
					['Chapters', 'Each one ends with a reason to stay for the next.'],
					['Close', 'What you are building now, and one place to follow it.']
				],
				watch: from('q-origin')
			},
			{
				id: 'yt-build',
				name: 'The build film',
				when: 'You made something real and recorded your screen.',
				parts: [
					['First 30 seconds', 'The finished thing working.'],
					['Problem', 'The old way, in ten seconds.'],
					['Build', 'Three decisions, with the screen. Keep the mistake in.'],
					['Payoff', 'Someone using it, and the number.']
				],
				watch: from('q-buildlog')
			}
		]
	}
];
