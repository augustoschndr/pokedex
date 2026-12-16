/**
 * Pokedex v2 course: what the biggest creators in Brazil and the US do, rebuilt for
 * Escape Television (the Lab, personal brand) and untitledfolderr.co (the Package, business brand).
 * Research sources are listed in docs/LEARN.md. Edit lessons here; ids are stored as progress, so keep them stable.
 */

export type Tone = 'study' | 'lab' | 'pkg' | 'story';

export type Step =
	| { kind: 'learn'; title: string; body: string; points?: string[] }
	| { kind: 'choice'; prompt: string; options: string[]; answer: number; why: string }
	| { kind: 'match'; prompt: string; pairs: [string, string][] }
	| { kind: 'order'; prompt: string; items: string[] }
	| { kind: 'write'; prompt: string; hint: string; example: string }
	| { kind: 'mission'; title: string; body: string };

export type Lesson = { id: string; title: string; steps: Step[] };
export type Unit = { id: string; title: string; goal: string; tone: Tone; lessons: Lesson[] };
export type Section = { id: string; title: string; subtitle: string; units: Unit[] };

export const COURSE: Section[] = [
	{
		id: 's1',
		title: 'Study the greats',
		subtitle: 'Who wins on the internet, in Brazil and the US, and why.',
		units: [
			{
				id: 'u-creators',
				title: 'Meet the creators',
				goal: 'Know the five kinds of creator and one name per country in each.',
				tone: 'study',
				lessons: [
					{
						id: 'l-categories',
						title: 'Five kinds of creator',
						steps: [
							{
								kind: 'learn',
								title: 'Fame comes in five shapes',
								body: 'Almost every big creator fits one of five shapes. You will borrow from two of them, not all five.',
								points: [
									'Spectacle: big stunts, big stakes. US: MrBeast, Khaby Lame. BR: Enaldinho, Carlinhos Maia, Virginia.',
									'Operators: business and money, with a company behind the content. US: Alex Hormozi, Steven Bartlett, Codie Sanchez. BR: Joel Jota, Flávio Augusto, Primo Rico, Nath Finanças.',
									'Creative educators: teach a craft and sell to the people learning it. US: Chris Do, Ali Abdaal. BR: Leandro Ladeira, Ícaro de Carvalho, Isabela Matte.',
									'Storytellers and explainers: science, stories, curiosities. US: Mark Rober, Dhar Mann. BR: Mari Krüger, Giuliana Mafra, Bookster.',
									'Builders in public: ship products and post the numbers. US: Pieter Levels, Marc Lou, Greg Isenberg. BR: no big name yet.'
								]
							},
							{
								kind: 'match',
								prompt: 'Match the creator to their shape.',
								pairs: [
									['MrBeast', 'Spectacle'],
									['Alex Hormozi', 'Operator'],
									['Chris Do', 'Creative educator'],
									['Mark Rober', 'Storyteller'],
									['Pieter Levels', 'Builder in public']
								]
							},
							{
								kind: 'match',
								prompt: 'Now the Brazilian side.',
								pairs: [
									['Carlinhos Maia', 'Spectacle'],
									['Joel Jota', 'Operator'],
									['Leandro Ladeira', 'Creative educator'],
									['Mari Krüger', 'Storyteller']
								]
							},
							{
								kind: 'choice',
								prompt: 'Which shape has no big Brazilian name yet in this research?',
								options: ['Spectacle', 'Operators', 'Builders in public', 'Storytellers'],
								answer: 2,
								why: 'Building in public is crowded in English and nearly empty in Portuguese. That gap is your opening.'
							}
						]
					},
					{
						id: 'l-money',
						title: 'Who actually earns',
						steps: [
							{
								kind: 'learn',
								title: 'Audience intent beats audience size',
								body: 'Forbes Top Creators 2026: MrBeast earned about US$300M, Dhar Mann US$65M, Steven Bartlett US$52M, Codie Sanchez about US$31M with roughly 10M followers. Eight of the top ten run real companies with several product lines.',
								points: [
									'Business and finance creators out-earn entertainers with far bigger audiences.',
									'Owned IP (shows, books, formats) keeps paying. A personality post pays once.',
									'Creators tied to one platform slide. Operators earn across channels.'
								]
							},
							{
								kind: 'choice',
								prompt: 'Codie Sanchez has about 10M followers. Charli D’Amelio has about 210M. Who earned more?',
								options: ['Charli D’Amelio', 'Codie Sanchez', 'About the same'],
								answer: 1,
								why: 'Codie talks to buyers of businesses. Intent is worth more than reach.'
							},
							{
								kind: 'learn',
								title: 'Brazil says the same thing',
								body: 'Forbes Brasil picked its 2026 Top Creators for content that is entertaining and useful, a close relationship with the audience, and turning influence into a brand. Mari Saad turned makeup content into Mascavo. Toguro took roles at Cimed and Rappi. Bookster turned reading into a book club with 7,000 subscribers.'
							},
							{
								kind: 'choice',
								prompt: 'What does that mean for untitledfolderr.co?',
								options: [
									'Chase follower count first, sell later',
									'Talk to people who buy (agencies, small business owners), even if the audience is small',
									'Post entertainment to grow, then switch to business'
								],
								answer: 1,
								why: 'You need about six Core clients, not six million followers. Post for the buyer.'
							}
						]
					},
					{
						id: 'l-cortes',
						title: 'How Brazil spreads content',
						steps: [
							{
								kind: 'learn',
								title: 'Cortes, Stories and funk audios',
								body: 'Three things are louder in Brazil than in the US.',
								points: [
									'Cortes: clip channels cut long podcasts into short pieces. Primocast, Joel Jota and Flow live on cortes. One long talk becomes 30 shorts.',
									'Stories as a series: Carlinhos Maia and Virginia run their day like a soap opera, every day, in Stories.',
									'Sound: Brazilian funk ruled YouTube Shorts audio in 2026 (YouTube Recap). Local sound reaches local feeds.'
								]
							},
							{
								kind: 'choice',
								prompt: 'You film one 40-minute talk. What is the Brazilian way to use it?',
								options: [
									'Post it once on YouTube',
									'Cut it into many short cortes with the strongest line as the opening',
									'Turn it into a blog post only'
								],
								answer: 1,
								why: 'One long recording feeds a week of short posts. Pokedex v1 already planned this: the Tuesday reel is a cut, not a new shoot.'
							}
						]
					}
				]
			},
			{
				id: 'u-common',
				title: 'What they all share',
				goal: 'The seven habits every big creator has, whatever the shape.',
				tone: 'study',
				lessons: [
					{
						id: 'l-seven',
						title: 'The seven habits',
						steps: [
							{
								kind: 'learn',
								title: 'Seven habits',
								body: 'Different niches, same habits.',
								points: [
									'1. One clear promise per piece. One idea, one person, one result.',
									'2. Payoff first. The first one to three seconds show the end or the stakes.',
									'3. A format you can repeat: a show, a series, a fixed structure.',
									'4. Volume and testing. They post a lot and keep what works.',
									'5. A business behind the content: a product, a service, a book.',
									'6. Owned ground: a list, a site, a community. Not only followers.',
									'7. A face and a look you recognize in one frame.'
								]
							},
							{
								kind: 'order',
								prompt: 'Put the first four habits in order.',
								items: ['One clear promise', 'Payoff first', 'A repeatable format', 'Volume and testing']
							},
							{
								kind: 'choice',
								prompt: 'Diary of a CEO, Good Mythical Morning and MrBeast challenges have what in common?',
								options: ['Celebrity guests', 'A format that repeats every episode', 'Long intros'],
								answer: 1,
								why: 'A repeatable format means the audience knows what they will get, and the team can make it every week.'
							},
							{
								kind: 'choice',
								prompt: 'Which habit are you strongest at already?',
								options: ['A business behind the content', 'Volume', 'A recognizable face on video'],
								answer: 0,
								why: 'You already sell Core and apps. Most creators spend years building what you have. Your gap is volume and face time.'
							}
						]
					},
					{
						id: 'l-give',
						title: 'Give the best away',
						steps: [
							{
								kind: 'learn',
								title: 'Free in public, paid in private',
								body: 'Hormozi gives his books away as free audiobooks on YouTube. Chris Do teaches pricing to designers for free. Primo Rico gives the method and sells the community. The free piece has to be good enough that people think: if this is free, the paid one must be great.'
							},
							{
								kind: 'choice',
								prompt: 'What should a broker get for free from untitledfolderr.co?',
								options: [
									'Nothing until they pay',
									'A real teardown of their Instagram with three fixes they can do today',
									'A discount code'
								],
								answer: 1,
								why: 'A teardown is your Grand Slam Offer in miniature. It shows the work, and the fix list sells the Core retainer.'
							},
							{
								kind: 'write',
								prompt: 'Write one thing you know that you would usually charge for, and could give away in a post.',
								hint: 'Think of what clients thank you for most.',
								example: 'The 5 photos every property listing needs before it goes on Instagram.'
							}
						]
					}
				]
			},
			{
				id: 'u-viral',
				title: 'How they go viral',
				goal: 'Hooks, retention, packaging and the share trigger.',
				tone: 'study',
				lessons: [
					{
						id: 'l-hooks',
						title: 'Hooks',
						steps: [
							{
								kind: 'learn',
								title: 'The first three seconds',
								body: 'People decide in a breath. Every hook does one of these.',
								points: [
									'Stakes: money, time or risk in a number. "I gave R$10.000 to...".',
									'Payoff first: show the end result, then how.',
									'Contrarian: say the opposite of what the niche says. Codie Sanchez: boring businesses make millionaires.',
									'Curiosity gap: a question the viewer must see answered.',
									'Call-out: name the viewer. "Corretor, if your Instagram looks like this..."'
								]
							},
							{
								kind: 'match',
								prompt: 'Match the hook to its type.',
								pairs: [
									['Corretor, your bio is losing you clients', 'Call-out'],
									['This site took 3 days. Here is how.', 'Payoff first'],
									['Stop posting every day', 'Contrarian'],
									['A R$16M property, sold from Instagram', 'Stakes']
								]
							},
							{
								kind: 'choice',
								prompt: 'Which opening is weakest?',
								options: [
									'"Hi everyone, welcome back, today I want to talk about..."',
									'"I built a business across 15 countries."',
									'"Your website is rented land."'
								],
								answer: 0,
								why: 'A warm-up spends the three seconds you have. Your v1 reels rules already say it: lead with the payoff.'
							},
							{
								kind: 'write',
								prompt: 'Write a stakes hook for the Abrasom case.',
								hint: 'Use a number the viewer feels.',
								example: 'From 600 followers to selling R$16M houses. Same agency, new Instagram.'
							}
						]
					},
					{
						id: 'l-retention',
						title: 'Retention',
						steps: [
							{
								kind: 'learn',
								title: 'Keep them to the end',
								body: 'MrBeast’s leaked production guide is mostly about one thing: never give the viewer a reason to leave.',
								points: [
									'Open loops: promise something that only comes at the end.',
									'Change something every few seconds: angle, caption, object, location.',
									'Cut every warm-up and every repeated sentence.',
									'Escalate: each part bigger than the one before.',
									'End on the diagram or the result, hold it 3 to 5 seconds, then one call to action.'
								]
							},
							{
								kind: 'order',
								prompt: 'Order a 45-second reel the way your v1 rules say.',
								items: [
									'0–2 s: the payoff',
									'2–10 s: why it matters',
									'Body: the framework, three steps max',
									'End: the diagram, 3–5 s',
									'One CTA'
								]
							},
							{
								kind: 'choice',
								prompt: 'Mark Rober’s glitter bomb video keeps people watching mainly because of...',
								options: [
									'Fast cuts',
									'A villain, a build, and revenge: a story with an ending you want to see',
									'Background music'
								],
								answer: 1,
								why: 'Story structure is retention. Engineering is the wrapper.'
							}
						]
					},
					{
						id: 'l-packaging',
						title: 'Packaging and sharing',
						steps: [
							{
								kind: 'learn',
								title: 'Title, cover and the share trigger',
								body: 'Packaging decides whether anyone presses play. Sharing decides whether it travels.',
								points: [
									'One cover, one idea: a face, an object, three words max. Your Signal Blue cover rule fits.',
									'People share what makes them look smart, kind or funny to their friends.',
									'Save triggers: checklists, steps, numbers. Carousels get saved, reels get shared.',
									'Comment keyword: "Comment PASTA and I’ll send the checklist" turns views into DMs.',
									'Collabs borrow an audience: Steven Bartlett and Joel Jota grow through guests.'
								]
							},
							{
								kind: 'match',
								prompt: 'Match the goal to the format.',
								pairs: [
									['Saves', 'Carousel checklist'],
									['Shares', 'A reel with a strong opinion'],
									['DMs and leads', 'Comment-keyword CTA'],
									['New audience', 'A collab with a guest']
								]
							},
							{
								kind: 'choice',
								prompt: 'How many calls to action should a post have?',
								options: ['One', 'Two', 'As many as fit'],
								answer: 0,
								why: 'Two asks split attention and both lose.'
							}
						]
					}
				]
			},
			{
				id: 'u-audits',
				title: 'Best content, audited',
				goal: 'Take apart the pieces that worked, so you can rebuild their parts.',
				tone: 'study',
				lessons: [
					{
						id: 'l-audit-spectacle',
						title: 'MrBeast and Mark Rober',
						steps: [
							{
								kind: 'learn',
								title: 'MrBeast: “$456,000 Squid Game In Real Life!” (2021)',
								body: 'One of the most watched videos in YouTube history.',
								points: [
									'Timing: released weeks after the Netflix show became a global topic.',
									'Stakes in the title: an exact money number.',
									'Structure: elimination rounds. You stay to see who wins.',
									'Craft: the sets were rebuilt for real, so it looks like the show.',
									'Your part to borrow: ride a topic people already talk about, with a real number in the title.'
								]
							},
							{
								kind: 'learn',
								title: 'Mark Rober: “Glitter Bomb vs Package Thieves” (2018)',
								body: 'A personal annoyance turned into an engineering revenge story, with sequels.',
								points: [
									'A villain everyone hates.',
									'A build you watch come to life.',
									'A payoff you wait for: the thief opens the box.',
									'A series: it came back with better versions in later years.',
									'Your part to borrow: show the build. People love watching something made, then used.'
								]
							},
							{
								kind: 'choice',
								prompt: 'Which part of these two can you use with no budget?',
								options: ['Rebuilding a set', 'Story structure: problem, build, payoff', 'Giving away money'],
								answer: 1,
								why: 'Every client project is a problem, a build and a payoff. That is your Folder reveal format.'
							}
						]
					},
					{
						id: 'l-audit-operators',
						title: 'Hormozi, Bartlett, Codie',
						steps: [
							{
								kind: 'learn',
								title: 'Alex Hormozi: free books and dense clips',
								body: '$100M Offers is sold at cost and given away as a free audiobook. His short clips are one framework each, with heavy captions, shot plainly.',
								points: [
									'Value density: one useful idea every few seconds.',
									'Frameworks with names: the Value Equation, Grand Slam Offer (already in your Study tab).',
									'Volume: many clips from one long recording.',
									'The business behind it: Acquisition.com buys stakes in companies.'
								]
							},
							{
								kind: 'learn',
								title: 'Steven Bartlett: The Diary of a CEO',
								body: 'Clips open on the guest’s most surprising line. Thumbnails are the guest’s face and a short claim. The format never changes.',
								points: ['Borrowed audiences through guests.', 'One strong line as the hook of each clip.', 'A media company behind it.']
							},
							{
								kind: 'learn',
								title: 'Codie Sanchez: boring businesses',
								body: 'Laundromats, car washes, vending machines. A contrarian take on wealth, with real numbers from real deals, and a community that buys.'
							},
							{
								kind: 'match',
								prompt: 'Match the move to the creator.',
								pairs: [
									['Free book as the funnel', 'Hormozi'],
									['Guest’s best line as the hook', 'Bartlett'],
									['Contrarian niche with real numbers', 'Codie Sanchez']
								]
							}
						]
					},
					{
						id: 'l-audit-creative',
						title: 'Chris Do and the builders',
						steps: [
							{
								kind: 'learn',
								title: 'Chris Do / The Futur: pricing on camera',
								body: 'Role plays and real conversations about how to price design work. Designers watch because it is the conversation they fear. It is your exact audience if you sell to studios and freelancers later.',
								points: ['Tension: a real negotiation.', 'Utility: words you can copy.', 'A paid course behind it.']
							},
							{
								kind: 'learn',
								title: 'Pieter Levels and Marc Lou: numbers in public',
								body: 'Revenue screenshots, launches, failures, all posted on X as they happen. Followers come back to see what happens next. It is a reality show about a business.'
							},
							{
								kind: 'choice',
								prompt: 'Which of these is the most “you”?',
								options: [
									'Posting your Rakazo bots, SKILO and Pokedex as you build them, with results',
									'Prank videos',
									'Daily motivation quotes'
								],
								answer: 0,
								why: 'You already build in public on X in Signal Blue. Now add numbers and a regular rhythm.'
							}
						]
					},
					{
						id: 'l-audit-brazil',
						title: 'The Brazilian playbook',
						steps: [
							{
								kind: 'learn',
								title: 'Five Brazilian moves',
								body: 'What works here that a US playbook misses.',
								points: [
									'Carlinhos Maia: daily Stories as a soap opera, with recurring characters.',
									'Primo Rico: aspiration (“do mil ao milhão”), a book, a podcast, and many cortes.',
									'Nath Finanças: practical money tips for people with little money. Specific and kind.',
									'Leandro Ladeira: marketing taught with humor, from Brasília, like you.',
									'Mari Krüger: science as short funny sketches.'
								]
							},
							{
								kind: 'match',
								prompt: 'Match the move to the creator.',
								pairs: [
									['Daily Stories soap opera', 'Carlinhos Maia'],
									['Podcast and cortes', 'Primo Rico'],
									['Practical tips for a specific audience', 'Nath Finanças'],
									['Marketing with humor', 'Leandro Ladeira']
								]
							},
							{
								kind: 'choice',
								prompt: 'Your 450-broker list speaks Portuguese. Where do they meet you first?',
								options: ['X threads in English', 'Instagram reels and Stories in Portuguese', 'LinkedIn articles'],
								answer: 1,
								why: 'Brokers live on Instagram and WhatsApp. Keep English X for the Lab, Portuguese Instagram for the Package.'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's2',
		title: 'Lab · Be Yourself',
		subtitle: 'Escape Television and @augustoschndr. The personal brand.',
		units: [
			{
				id: 'u-lab-position',
				title: 'Your shape',
				goal: 'Pick your mix: builder in public plus creative educator, told as a story.',
				tone: 'lab',
				lessons: [
					{
						id: 'l-lab-mix',
						title: 'Your creator mix',
						steps: [
							{
								kind: 'learn',
								title: 'Builder + educator + story',
								body: 'The Lab is where things are tested before they become a Folder. Its content is the making, not the polish.',
								points: [
									'70% builder in public (Levels, Marc Lou): bots, apps, sites as you build them, with numbers.',
									'20% creative educator (Chris Do, Ladeira): the frameworks you use, named and drawn.',
									'10% story (your logbook): 15 countries, Brasília, the folder of folders.'
								]
							},
							{
								kind: 'choice',
								prompt: 'Where does the Lab post first?',
								options: ['X in English, then Instagram Checkpoints', 'TikTok dances', 'LinkedIn only'],
								answer: 0,
								why: 'X threads in Signal Blue are the Lab’s home. IG Checkpoints repeat the best ones as carousels.'
							},
							{
								kind: 'learn',
								title: 'Your look is already decided',
								body: 'Signal Blue for X: cobalt #2443c9, red #d9382a only as a detail, cream paper, crayon and tape disruptions, uppercase type on the baseline. ID package for carousels: Lato 400, one italic serif word, the 3D ✱. Do not invent a new look per post.'
							}
						]
					},
					{
						id: 'l-lab-pillars',
						title: 'Four pillars',
						steps: [
							{
								kind: 'learn',
								title: 'What the Lab talks about',
								body: 'Four pillars, from your v1 plan, sharpened.',
								points: [
									'Logbook: the road, the move home, what you are building now.',
									'Build log: Rakazo bots, SKILO, Pokedex, Reate. What you built this week, what broke, what it cost.',
									'Design craft: teardowns, the brand kit, the ID package, before and after.',
									'Sovereignty: rented vs owned ground. If you can’t export it, you don’t own it.'
								]
							},
							{
								kind: 'match',
								prompt: 'Match the post to its pillar.',
								pairs: [
									['SKILO found 12 new skills this week', 'Build log'],
									['Why I left the road and came home', 'Logbook'],
									['I redesigned a cafe’s Instagram in one hour', 'Design craft'],
									['Your followers are not yours', 'Sovereignty']
								]
							},
							{
								kind: 'write',
								prompt: 'Write one Build log hook about something you built this month.',
								hint: 'Stakes or payoff first. A number helps.',
								example: 'I built a bot that reads 400 new AI skills a week and emails me the 5 that matter.'
							}
						]
					},
					{
						id: 'l-lab-formats',
						title: 'Formats that repeat',
						steps: [
							{
								kind: 'learn',
								title: 'Three Lab shows',
								body: 'Name them so they become a series people wait for.',
								points: [
									'Checkpoint (weekly): what I built, what it cost, what’s next. X thread + IG carousel.',
									'Teardown (weekly): one real site or profile, three fixes, drawn on screen.',
									'Logbook (monthly): one long-form story film, cut into cortes for the month.'
								]
							},
							{
								kind: 'order',
								prompt: 'Order one Checkpoint thread.',
								items: [
									'Cover: the result in three words + 3D object',
									'The problem I had',
									'What I built (with a screenshot)',
									'The number: time, cost or result',
									'What’s next + save for later'
								]
							},
							{
								kind: 'mission',
								title: 'Post Checkpoint #1',
								body: 'Use Pokedex v2 itself as the subject: “I turned 30 creators into a Duolingo for my own brand.” Signal Blue cover, 5 posts, one CTA.'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's3',
		title: 'Package · Build Your Business',
		subtitle: 'untitledfolderr.co. The business brand that sells Folders and Core.',
		units: [
			{
				id: 'u-pkg-position',
				title: 'Talk to the buyer',
				goal: 'Content for real estate agencies and small business owners, in Portuguese.',
				tone: 'pkg',
				lessons: [
					{
						id: 'l-pkg-mix',
						title: 'Your business mix',
						steps: [
							{
								kind: 'learn',
								title: 'Operator + proof',
								body: 'The Package sells. It borrows from the operators (Hormozi, Codie, Joel Jota) and shows proof every week.',
								points: [
									'Audience: real estate agencies first (Folder 01), then small businesses that need an app.',
									'Language: Portuguese on Instagram and WhatsApp.',
									'Look: ID package in the Package colours, cream #f4ede2 with the purple gradient as a detail.',
									'Goal: about six Core retainers, not a big following.'
								]
							},
							{
								kind: 'choice',
								prompt: 'Who is the Package’s main viewer?',
								options: ['Other designers', 'The owner of a real estate agency', 'Students'],
								answer: 1,
								why: 'Designers are the Lab’s audience. The Package talks to the person who signs the R$4.5k retainer.'
							}
						]
					},
					{
						id: 'l-pkg-proof',
						title: 'Proof formats',
						steps: [
							{
								kind: 'learn',
								title: 'Three Package shows',
								body: 'Proof beats promises.',
								points: [
									'Folder reveal: a client project as problem, build, payoff (the Mark Rober structure). Abrasom first.',
									'Raio-X: a teardown of a real agency’s Instagram, with three fixes. Ask first, tag them after.',
									'Corretor, faça isso: one practical tip a week, Nath Finanças style. Specific, kind, usable today.'
								]
							},
							{
								kind: 'match',
								prompt: 'Match the show to the job it does.',
								pairs: [
									['Folder reveal', 'Proves you deliver'],
									['Raio-X', 'Starts a conversation with a prospect'],
									['Corretor, faça isso', 'Builds trust every week']
								]
							},
							{
								kind: 'write',
								prompt: 'Write the Folder reveal hook for Abrasom, in Portuguese.',
								hint: 'Stakes: the follower number and the property value.',
								example: 'De 600 seguidores a vender imóveis de R$16 milhões. O que mudamos no Instagram da Abrasom.'
							}
						]
					},
					{
						id: 'l-pkg-funnel',
						title: 'From post to proposal',
						steps: [
							{
								kind: 'learn',
								title: 'Every post sends people somewhere you own',
								body: 'Rented ground (Instagram) feeds owned ground (WhatsApp, the list, proposta.folderr.co).',
								points: [
									'CTA on reels: “Comente PASTA e eu te mando o checklist.”',
									'The DM sends the free teardown or the field guide.',
									'The teardown ends with a 30-minute call.',
									'The call ends with proposta.folderr.co: 5 spots, R$4.5k per month.'
								]
							},
							{
								kind: 'order',
								prompt: 'Put the path in order.',
								items: ['Reel or carousel', 'Comment keyword', 'WhatsApp DM with the free piece', '30-minute call', 'Proposal page']
							},
							{
								kind: 'choice',
								prompt: 'You post a great Raio-X and get 40 comments with the keyword. What matters most next?',
								options: [
									'Reply to every DM the same day, personally',
									'Post again to keep the momentum',
									'Count the likes'
								],
								answer: 0,
								why: 'Speed to lead. The post did its job; now the sale happens in the DMs (10–15 a day is your safe pace on WhatsApp).'
							},
							{
								kind: 'mission',
								title: 'Ask Abrasom for the case',
								body: 'Get permission, two numbers you can say on camera, and one sentence of testimonial. Everything in this section depends on it.'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's4',
		title: 'Your story and 12 weeks',
		subtitle: 'The story you tell, and when you post it. Checkpoint at the end of March 2027.',
		units: [
			{
				id: 'u-story',
				title: 'Your story',
				goal: 'Six chapters you can tell in any length.',
				tone: 'story',
				lessons: [
					{
						id: 'l-story-arc',
						title: 'Six chapters',
						steps: [
							{
								kind: 'learn',
								title: 'The arc',
								body: 'Every big creator tells the same story again and again in small pieces. This is yours.',
								points: [
									'1. The road: a business built across 15 countries. A hostel in Turkey, a laptop, a client site going live.',
									'2. The fire: you came home to Brasília because that is where the fire still burns.',
									'3. The folder of folders: untitledfolderr.co stops being an agency.',
									'4. The first folder: Abrasom, from 600 to 2k followers and much bigger properties.',
									'5. The machine: Claude, Rakazo bots, SKILO. A studio run by one person and a harness.',
									'6. The bet: 200 projects and 5 Core clients in 2027, in public.'
								]
							},
							{
								kind: 'order',
								prompt: 'Put your chapters in order.',
								items: ['The road', 'The fire', 'The folder of folders', 'The first folder', 'The machine', 'The bet']
							},
							{
								kind: 'write',
								prompt: 'Tell chapter 2 in one sentence, out loud, then write it.',
								hint: 'Short. No warm-up.',
								example: 'I didn’t come back to Brazil to slow down. I came back because this is where my fire still burns.'
							},
							{
								kind: 'choice',
								prompt: 'Which chapter is your strongest hook for brokers?',
								options: ['The road', 'The first folder', 'The machine'],
								answer: 1,
								why: 'Brokers buy results in their own market. The Abrasom chapter is their story too.'
							}
						]
					}
				]
			},
			{
				id: 'u-timeline',
				title: 'The 12-week calendar',
				goal: 'What to post each week, from now to the end of March 2027.',
				tone: 'story',
				lessons: [
					{
						id: 'l-week-rhythm',
						title: 'Your weekly rhythm',
						steps: [
							{
								kind: 'learn',
								title: 'One shoot, a whole week',
								body: 'Your v1 rhythm, kept: film once, cut many.',
								points: [
									'Monday: film the long piece (Logbook or Folder reveal), 10–12 min.',
									'Tuesday: reel cut from it (Package, Portuguese).',
									'Wednesday: 20-minute approval batch, nothing publishes without your OK.',
									'Thursday: Raio-X or Teardown carousel.',
									'Friday: Checkpoint thread on X (Lab) + proof reel (Package).',
									'Every day: Stories, one behind-the-scenes clip.'
								]
							},
							{
								kind: 'match',
								prompt: 'Match the day to the job.',
								pairs: [
									['Monday', 'Film the long piece'],
									['Wednesday', 'Approve the batch'],
									['Thursday', 'Teardown carousel'],
									['Friday', 'Checkpoint thread']
								]
							}
						]
					},
					{
						id: 'l-quarter',
						title: 'Four phases to March',
						steps: [
							{
								kind: 'learn',
								title: 'Dec 21 to Mar 29',
								body: 'Four phases, each with one job.',
								points: [
									'Week 0 (Dec 21–Jan 4): bank it. Film the origin Logbook and the Abrasom reveal before the holidays end. Post lightly.',
									'Weeks 1–3 (Jan 5–25): Origin. Chapters 1–3. Who you are and why folders.',
									'Weeks 4–7 (Jan 26–Feb 22): Proof. Abrasom, the CRM, Pokedex, SKILO. One reveal a week. Carnival (Feb 6–10) runs on posts scheduled ahead.',
									'Weeks 8–10 (Feb 23–Mar 15): Teach. Raio-X every week, frameworks drawn on the whiteboard.',
									'Weeks 11–12 (Mar 16–29): Offer. Core, 5 spots, proposta.folderr.co. Easter is Mar 28. Then the March checkpoint.'
								]
							},
							{
								kind: 'order',
								prompt: 'Order the phases.',
								items: ['Bank it', 'Origin', 'Proof', 'Teach', 'Offer']
							},
							{
								kind: 'choice',
								prompt: 'Why does the offer come last?',
								options: [
									'Because people need ten weeks of proof and trust before a R$4.5k ask feels safe',
									'Because January is slow',
									'It doesn’t matter'
								],
								answer: 0,
								why: 'Value equation: you raise perceived likelihood with proof before you name the price.'
							},
							{
								kind: 'mission',
								title: 'Bank week 0',
								body: 'Before Jan 4: film the origin Logbook (the script is in the Nov 23 brief, under Briefs) and the Abrasom reveal. Two shoots, a month of cuts.'
							}
						]
					},
					{
						id: 'l-measure',
						title: 'Measure what matters',
						steps: [
							{
								kind: 'learn',
								title: 'Three numbers a week',
								body: 'Followers are the wrong scoreboard for the Package.',
								points: [
									'Conversations started (DMs from a keyword or a post). Aim for 10 a week.',
									'Calls booked.',
									'Proposals sent. Your rule: no new tools until 3 proposals are out.'
								]
							},
							{
								kind: 'choice',
								prompt: 'A reel gets 50k views and zero DMs. Another gets 2k views and 6 DMs from agencies. Which one do you make again?',
								options: ['The 50k reel', 'The 2k reel with 6 DMs', 'Neither'],
								answer: 1,
								why: 'Intent over size. Same lesson as Codie Sanchez vs Charli D’Amelio.'
							}
						]
					}
				]
			}
		]
	}
];

export const LESSONS: Lesson[] = COURSE.flatMap((s) => s.units.flatMap((u) => u.lessons));

export function findLesson(id: string): { lesson: Lesson; unit: Unit; section: Section } | null {
	for (const section of COURSE)
		for (const unit of section.units)
			for (const lesson of unit.lessons) if (lesson.id === id) return { lesson, unit, section };
	return null;
}

/** XP a lesson pays: 10 to finish, plus 2 for each checked step answered right first time. */
export function lessonXp(lesson: Lesson, firstTryRight: number): number {
	return 10 + 2 * Math.min(firstTryRight, lesson.steps.filter(graded).length);
}

export function graded(step: Step): boolean {
	return step.kind === 'choice' || step.kind === 'match' || step.kind === 'order';
}

/** Days in a row with at least one lesson, ending today or yesterday. Dates are YYYY-MM-DD in the app TZ. */
export function streak(days: string[], today: string): number {
	const set = new Set(days);
	const step = (d: string) => {
		const t = new Date(`${d}T12:00:00Z`);
		t.setUTCDate(t.getUTCDate() - 1);
		return t.toISOString().slice(0, 10);
	};
	let cursor = set.has(today) ? today : step(today);
	let n = 0;
	while (set.has(cursor)) {
		n++;
		cursor = step(cursor);
	}
	return n;
}
