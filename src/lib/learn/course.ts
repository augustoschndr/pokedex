/**
 * Pokedex v2 course. Every lesson is a quest that ends with one real post of Baltha's,
 * built step by step on the move of a big creator (Brazil and US), told through Baltha's own
 * story and business. Sections follow the 12-week calendar to the March 2027 checkpoint.
 * Research sources are in docs/LEARN.md. Lesson ids and slot names are stored, so keep them stable.
 */

export type Tone = 'study' | 'lab' | 'pkg' | 'story';

export type Step =
	| { kind: 'learn'; title: string; body: string; points?: string[] }
	| { kind: 'choice'; prompt: string; options: string[]; answer: number; why: string }
	| { kind: 'match'; prompt: string; pairs: [string, string][] }
	| { kind: 'order'; prompt: string; items: string[] }
	| { kind: 'write'; slot: string; prompt: string; hint: string; example: string }
	| { kind: 'ship'; template: string }
	| { kind: 'mission'; title: string; body: string };

/** model = the creator this quest copies; format = what you walk away with. */
/** One real piece to watch before you write: what it is, who made it, and the one move to steal. */
export type Watch = { title: string; by: string; url: string; steal: string; /** The owner only lets it play on youtube.com. */ noEmbed?: true };
export type Lesson = { id: string; title: string; model: string; format: string; where: string; watch: Watch[]; steps: Step[] };
export type Unit = { id: string; title: string; goal: string; tone: Tone; lessons: Lesson[] };
/** ends = the phase deadline (ISO day); decisions = the calls to make before it. */
export type Section = { id: string; title: string; subtitle: string; ends?: string; decisions?: string[]; units: Unit[] };

export const COURSE: Section[] = [
	{
		id: 's0',
		title: 'Pick your models',
		subtitle: 'Five minutes on who to copy. After this, every lesson is a post of yours.',
		units: [
			{
				id: 'u-models',
				title: 'Who you copy',
				goal: 'Choose the creators whose moves fit your two brands.',
				tone: 'study',
				lessons: [
					{
						id: 'q-models',
						title: 'Your two mixes',
						model: 'The greats, Brazil and US',
						format: 'Your promise, one line',
						where: 'Private, just for you',
						watch: [
							{ title: "I failed 27 startups… and made $1M as a solo developer (my story)", by: "Marc Lou", url: "https://www.youtube.com/watch?v=eqgUjOByexc", steal: "He opens on the failures, not the win. Yours is 15 countries with a laptop, going from hostel to hostel without knowing the next step." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'Five shapes of creator',
								body: 'Every big creator fits a shape. You steal moves from a few, you don’t copy one person.',
								points: [
									'Spectacle. US: MrBeast. BR: Carlinhos Maia, Virginia.',
									'Operators, a company behind the content. US: Hormozi, Steven Bartlett, Codie Sanchez. BR: Joel Jota, Primo Rico, Nath Finanças.',
									'Creative educators. US: Chris Do. BR: Leandro Ladeira, Ícaro de Carvalho.',
									'Storytellers. US: Mark Rober. BR: Mari Krüger, Bookster.',
									'Builders in public. US: Pieter Levels, Marc Lou. BR: nobody big yet. That gap is yours.'
								]
							},
							{
								kind: 'match',
								prompt: 'Match each part of your work to the move it copies.',
								pairs: [
									['Lab (Escape Television)', 'Builder in public + story'],
									['Package (untitledfolderr.co)', 'Operator + proof'],
									['Your daily Stories', 'Carlinhos Maia’s series']
								]
							},
							{
								kind: 'choice',
								prompt: 'Forbes 2026: Codie Sanchez (~10M followers) earned more than Charli D’Amelio (~210M). What do you take from that?',
								options: [
									'Post for the buyer (agency owners), not for reach',
									'Grow followers first, sell later',
									'Entertainment pays best'
								],
								answer: 0,
								why: 'You need about six Core clients, not six million followers. Every quest here is built for a buyer.'
							},
							{
								kind: 'write',
								slot: 'promise',
								prompt: 'In one line, what do you promise the people who follow you?',
								hint: 'Who you help, and what changes for them.',
								example: 'I build the app, brand and site for small businesses, in public, so you can watch how it’s done.'
							},
							{
								kind: 'ship',
								template:
									'My promise: {promise}\n\nLab, in English on X and IG Checkpoints: building in public + my story.\nuntitledfolderr.co: the studio that builds Folders.\nEach Folder speaks its market’s language. Folder 01, Reate, in Portuguese on Instagram and WhatsApp: operator moves + proof for agency owners.'
							}
						]
					},
					{
						id: 'q-letter',
						title: 'The weekly Letter',
						model: 'Dan Koe',
						format: 'Letter on augustoschneider.com',
						where: 'English · augustoschneider.com and the newsletter',
						watch: [
							{ title: "My entire content ecosystem (turn one newsletter into 1 week of content)", by: "Dan Koe", url: "https://www.youtube.com/watch?v=lX6wChsxEjA", steal: "One long piece a week is the source. Every post that week is cut from it." },
							{ title: "I made $800,000 in one year writing 2 hours a day", by: "Dan Koe", url: "https://www.youtube.com/watch?v=-oy55UWlbdw", steal: "He writes from what he is living and reading that week, not from a topic list." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: one Letter feeds the week',
								body: 'The Letter is where what you live becomes what you teach. The journal feeds the Letter, and the Letter feeds the posts.',
								points: [
									'Every day: a few lines in the Journal. The good ones go out as Mindcrumbs.',
									'Once a week: one Letter, built from the journal lines that kept coming back.',
									'Then three posts cut from the Letter, each in a format from this trail.'
								]
							},
							{
								kind: 'order',
								prompt: 'Put your week in order.',
								items: ['Journal what you are living', 'Pick the idea that kept coming back', 'Write the Letter', 'Cut three posts from it']
							},
							{
								kind: 'write',
								slot: 'living',
								prompt: 'What happened this week that you keep thinking about?',
								hint: 'A scene, not a topic. Pull it from your Journal.',
								example: 'A client asked me to make their Instagram look expensive. I spent the day on their pricing page.'
							},
							{
								kind: 'write',
								slot: 'idea',
								prompt: 'What is the one idea inside it?',
								hint: 'One sentence a stranger could repeat.',
								example: 'People do not buy the look. They buy being sure what happens next.'
							},
							{
								kind: 'write',
								slot: 'use',
								prompt: 'What can the reader do with it this week?',
								hint: 'One step, small enough for a Tuesday.',
								example: 'Write the three things that happen after someone pays you, and put them above the price.'
							},
							{
								kind: 'ship',
								template: 'LETTER\n\nThis week: {living}\n\nThe idea: {idea}\n\nTry it: {use}\n\nThree posts to cut from this: the scene as a Reel, the idea as a carousel, the step as an X thread.'
							},
							{
								kind: 'mission',
								title: 'Take it to the Living Room',
								body: 'Bring this outline to NEEO, write the Letter, publish it on augustoschneider.com, then mark it posted here. One Letter a week.'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's1',
		ends: '2027-01-04',
		decisions: ['Which two days you shoot the origin film and the Abrasom reveal', 'What Abrasom lets you show: numbers, faces, the R$ 20M listing'],
		title: 'Week 0 · Bank it',
		subtitle: 'Dec 21 – Jan 4. Two shoots that feed all of January.',
		units: [
			{
				id: 'u-bank',
				title: 'The two big films',
				goal: 'Script your origin film and the Abrasom case before the holidays end.',
				tone: 'story',
				lessons: [
					{
						id: 'q-origin',
						title: 'Origin film',
						model: 'Steven Bartlett + MrBeast',
						format: 'YouTube long-form, 10–12 min',
						where: 'English, Portuguese subtitles · your YouTube channel',
						watch: [
							{ title: "Meet Steven Bartlett: the college dropout who built a podcast empire", by: "Forbes", url: "https://www.youtube.com/watch?v=gCS0-1YhmPw", steal: "How he tells the low point with one concrete scene, then turns it into why he builds." },
							{ title: "$1 vs $1,000,000 Hotel Room!", by: "MrBeast", url: "https://www.youtube.com/watch?v=iogcY_4xGjo", steal: "Only the first 30 seconds: the whole promise is said before anything else happens." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: payoff first, then the story',
								body: 'MrBeast never warms up: the first seconds show the stakes. Bartlett’s clips open on the most surprising line of the talk. You do both: open on your strongest line, then tell the road.',
								points: [
									'Open on a line that makes people ask “how?”.',
									'Tell it in chapters: the road, the stop, the folder.',
									'End on something you draw, and hold it.'
								]
							},
							{
								kind: 'choice',
								prompt: 'Which opening do you film?',
								options: [
									'“Hi everyone, today I want to tell you a bit about me…”',
									'“I ran my business from hostels across 15 countries. Then I stopped, and the journey didn’t end.”',
									'“Welcome to Escape Television, my new channel.”'
								],
								answer: 1,
								why: 'Stakes and a question in two sentences. The other two spend the only seconds you have.'
							},
							{
								kind: 'write',
								slot: 'hook',
								prompt: 'Write your opening line the way you would say it.',
								hint: 'Under 20 words. A number and a turn.',
								example: 'I ran my business from hostels across 15 countries. Then I stopped, and the journey didn’t end.'
							},
							{
								kind: 'order',
								prompt: 'Put your film in order.',
								items: [
									'Hook: 15 countries, then a stop',
									'The road: hostel to hostel',
									'The stop: why Brasília',
									'The folder of folders',
									'Draw it and hold it',
									'One CTA'
								]
							},
							{
								kind: 'write',
								slot: 'road',
								prompt: 'Chapter 1, the road. One scene people can see.',
								hint: 'A place, an object, a moment. Only what really happened.',
								example: 'Hostel to hostel, without knowing the next step. I still woke up before everyone, made coffee and worked until the end of the morning.'
							},
							{
								kind: 'write',
								slot: 'fire',
								prompt: 'Chapter 2, the stop. Why you are in Brasília now.',
								hint: 'Say what you felt, not what you did.',
								example: 'I’m back in Brasília, and the journey goes on. Now it has a place to start from.'
							},
							{
								kind: 'write',
								slot: 'folder',
								prompt: 'Chapter 3, the folder. What you build now, in one breath.',
								hint: 'Name the thing and who it is for.',
								example: 'untitledfolderr.co is not an agency anymore. It’s a folder of folders, and each one unfolds into an app, a brand and a site for one kind of business.'
							},
							{
								kind: 'write',
								slot: 'cta',
								prompt: 'One call to action.',
								hint: 'Send them somewhere you own.',
								example: 'If you want to watch the build, the letter goes out every week. Link below.'
							},
							{
								kind: 'ship',
								template: '{hook}\n\n{road}\n\n{fire}\n\n{folder}\n\n[Draw it: road → home → folder → Folder 01. Hold it for 4 seconds.]\n\n{cta}'
							},
							{
								kind: 'mission',
								title: 'Film it before Jan 4',
								body: 'One take, desk framed, window light. Read it from the Teleprompter. Your January reels get cut from this film, not shot again.'
							}
						]
					},
					{
						id: 'q-abrasom',
						title: 'Abrasom reveal',
						model: 'Mark Rober',
						format: 'Instagram reel, 45–60 s',
						where: 'Portuguese · Reate Instagram',
						watch: [
							{ title: "Glitter Bomb 1.0 vs Porch Pirates", by: "Mark Rober", url: "https://www.youtube.com/watch?v=xoxhDk-hwuo", steal: "Problem, build, payoff. He shows the problem in ten seconds and keeps the reveal for the end." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: problem, build, payoff',
								body: 'Mark Rober’s glitter bomb works because it is a story: a villain, a build you watch, and a payoff you wait for. A client project has the same shape. The villain is the old way, the build is your work, the payoff is the number.',
								points: ['Problem in the first 3 seconds.', 'Show the build: screens, before and after.', 'The payoff is a real number.']
							},
							{
								kind: 'choice',
								prompt: 'Qual gancho você grava?',
								options: [
									'“Hoje vou mostrar um projeto que fizemos para uma imobiliária.”',
									'“De 600 seguidores a vender imóveis de R$16 milhões. Mesma imobiliária, outro Instagram.”',
									'“Conheça nosso case de sucesso!”'
								],
								answer: 1,
								why: 'Two numbers and a contrast. A broker feels R$16 milhões in the stomach.'
							},
							{
								kind: 'write',
								slot: 'hook',
								prompt: 'Escreva o seu gancho.',
								hint: 'Os dois números: seguidores e valor do imóvel.',
								example: 'De 600 seguidores a vender imóveis de R$16 milhões. Mesma imobiliária, outro Instagram.'
							},
							{
								kind: 'write',
								slot: 'problem',
								prompt: 'O vilão: como era antes?',
								hint: 'Uma frase que todo corretor reconhece.',
								example: 'A Abrasom estava cansada da burocracia fria do mercado imobiliário: foto de anúncio, legenda de classificado, e ninguém lembrava o nome deles.'
							},
							{
								kind: 'write',
								slot: 'build',
								prompt: 'A construção: o que vocês mudaram? Três coisas.',
								hint: 'Coisas que dá para mostrar na tela.',
								example: 'Primeiro, um site que parece revista de arquitetura. Depois, um Instagram com cara de marca, não de classificado. Por último, conteúdo que mostra pessoas, não só imóveis.'
							},
							{
								kind: 'write',
								slot: 'payoff',
								prompt: 'O resultado, com número.',
								hint: 'Só os números que a Abrasom autorizar.',
								example: 'De 600 para 2 mil seguidores, leads qualificados, e imóveis de R$16 a 20 milhões chegando pelo Instagram.'
							},
							{
								kind: 'write',
								slot: 'cta',
								prompt: 'Um CTA só.',
								hint: 'Palavra-chave nos comentários.',
								example: 'Comente PASTA que eu te mando o que mudamos, passo a passo.'
							},
							{
								kind: 'ship',
								template: '{hook}\n\n{problem}\n\n{build}\n\n{payoff}\n\n{cta}\n\n[Legenda no vídeo. Antes e depois na tela. Termine no feed novo por 3 segundos.]'
							},
							{
								kind: 'mission',
								title: 'Get the green light',
								body: 'Send the script to Abrasom. Ask for permission, the two numbers, and one sentence of testimonial. Then film it over the screens.'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's2',
		ends: '2027-01-25',
		decisions: ['Your three posting days and the hour you post', 'The one sentence that says why folders'],
		title: 'Weeks 1–3 · Origin',
		subtitle: 'Jan 5 – 25. The Lab says who you are and why folders.',
		units: [
			{
				id: 'u-origin',
				title: 'Lab: who you are',
				goal: 'Cut the film, start the Checkpoint show, name your thesis.',
				tone: 'lab',
				lessons: [
					{
						id: 'q-cut',
						title: 'The road cut',
						model: 'Primo Rico and Joel Jota cortes',
						format: 'Reel, 30 s, cut from the origin film',
						where: 'English · Instagram @augustoschndr and YouTube Shorts',
						watch: [
							{ title: "How to build a startup in one month", by: "Lex Clips, Pieter Levels", url: "https://www.youtube.com/watch?v=4Y2OgnHCt6Y", steal: "A two-minute cut from a four-hour talk. One idea, a title that is the idea, no intro." },
							{ title: "Cortes do Flow with Primo Rico", by: "Cortes do Flow", url: "https://www.youtube.com/watch?v=Qs0PlX-23MI", steal: "How Brazilian cortes title the clip with the tension, not the topic." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: cortes',
								body: 'In Brazil, long talks live as short cuts. Primocast and Joel Jota’s podcast travel as dozens of 30-second cortes, each opening on its best line. One film, a month of reels.',
								points: ['One idea per corte.', 'Start mid-sentence on the strongest line.', 'Captions burned in, always.']
							},
							{
								kind: 'choice',
								prompt: 'Your film has four strong moments. Which one becomes the first corte?',
								options: ['The CTA', 'The mornings in the hostels', 'The title card'],
								answer: 1,
								why: 'A place people can picture beats an idea. Save the folder line for the second corte.'
							},
							{
								kind: 'write',
								slot: 'line',
								prompt: 'The first line on screen. It is also the text overlay.',
								hint: 'Mid-story, no setup.',
								example: 'Hostel to hostel. The same morning in all of them.'
							},
							{
								kind: 'write',
								slot: 'caption',
								prompt: 'The post caption, three lines max.',
								hint: 'Say what the full film is and where to find it.',
								example: 'That was my office for 15 countries. The full story is on YouTube.\nEscape Television, episode 1.'
							},
							{
								kind: 'ship',
								template: 'ON SCREEN: {line}\n\nCUT: from the road scene to the end of chapter 1 (about 30 s).\n\nCAPTION:\n{caption}'
							},
							{
								kind: 'mission',
								title: 'Cut three more',
								body: 'The stop, the folder, and the drawing. Same rules. That is every Tuesday reel in January.'
							}
						]
					},
					{
						id: 'q-checkpoint',
						title: 'Checkpoint #1',
						model: 'Pieter Levels and Marc Lou',
						format: 'X thread, 5 posts, Signal Blue',
						where: 'English · X @augustoschndr',
						watch: [
							{ title: "12 startups in 12 months", by: "Pieter Levels", url: "https://levels.io/12-startups-12-months/", steal: "A public promise with a deadline. Every checkpoint after it is a chapter people wait for." },
							{ title: "I made an app in 24 hours and $20,378 the next day", by: "Marc Lou", url: "https://www.youtube.com/watch?v=m268_-MiUYM", steal: "Numbers in the title, screen recordings as proof, and he says what failed." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: numbers in public',
								body: 'Levels and Marc Lou post what they built, what it cost and what it made, as it happens. People come back to see what happens next. It is a reality show about a business.',
								points: ['A result in the first post.', 'A screenshot in every post.', 'One honest number.']
							},
							{
								kind: 'order',
								prompt: 'Order the thread.',
								items: [
									'Cover: the result + the 3D ✱',
									'The problem I had',
									'What I built, with a screenshot',
									'The number',
									'What’s next + save for later'
								]
							},
							{
								kind: 'write',
								slot: 'cover',
								prompt: 'Post 1, the cover line.',
								hint: 'Uppercase works on your Signal Blue cover.',
								example: 'I TURNED 30 CREATORS INTO A GAME THAT WRITES MY CONTENT.'
							},
							{
								kind: 'write',
								slot: 'problem',
								prompt: 'Post 2, the problem.',
								hint: 'The thing that annoyed you.',
								example: 'My content felt fragmented. Every post looked different and I never knew what to film next.'
							},
							{
								kind: 'write',
								slot: 'built',
								prompt: 'Post 3, what you built.',
								hint: 'Name it and show it.',
								example: 'Pokedex v2: a Duolingo for my own brand. Each lesson copies one creator’s move and ends with a script I can film.'
							},
							{
								kind: 'write',
								slot: 'number',
								prompt: 'Post 4, the number.',
								hint: 'Time, cost, or a result.',
								example: 'Built in one evening with Claude. 13 quests, 12 weeks of content, R$0 in new tools.'
							},
							{
								kind: 'write',
								slot: 'next',
								prompt: 'Post 5, what’s next.',
								hint: 'A reason to follow.',
								example: 'Next week I film quest #1 and post the result here. Save this to see if it works.'
							},
							{
								kind: 'ship',
								template: '1/ {cover}\n\n2/ {problem}\n\n3/ {built}\n\n4/ {number}\n\n5/ {next}'
							},
							{
								kind: 'mission',
								title: 'Design it and post on Friday',
								body: 'Signal Blue cover with the 3D ✱, one disruption max, footer “save for later” with the drawn arrow.'
							}
						]
					},
					{
						id: 'q-thesis',
						title: 'Rented vs owned',
						model: 'Chris Do',
						format: 'IG carousel, 7 slides, ID package',
						where: 'English · Instagram @augustoschndr, repost on untitledfolderr.co',
						watch: [
							{ title: "Why your Instagram carousels are being ignored: use AIDA", by: "The Futur", url: "https://www.youtube.com/watch?v=t-7kpMQsRCA", steal: "One job per slide: attention, interest, desire, action. Count the words on his slides." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: one named framework',
								body: 'Chris Do teaches one idea per piece, gives it a name, and draws it. Your thesis is ready: rented ground vs owned ground. If you can’t export it, you don’t own it.'
							},
							{
								kind: 'match',
								prompt: 'Match each thing to what it really is.',
								pairs: [
									['Instagram followers', 'Rented: the platform decides'],
									['Your email list', 'Owned: you can export it'],
									['Your domain', 'Your address forever'],
									['A TikTok trend', 'Borrowed attention']
								]
							},
							{
								kind: 'write',
								slot: 'title',
								prompt: 'Slide 1, the title, with one italic word.',
								hint: 'Lato 400. Mark the italic word with *stars*.',
								example: 'Your followers are *rented*.'
							},
							{
								kind: 'write',
								slot: 'body',
								prompt: 'Slides 2–6, one line each, on new lines.',
								hint: 'The problem, the rule, three examples.',
								example: 'One change in the algorithm and your reach is gone.\nIf you can’t export it, you don’t own it.\nRented: followers, feeds, pixels.\nOwned: a list, a domain, a database.\nUse the first to build the second.'
							},
							{
								kind: 'write',
								slot: 'cta',
								prompt: 'Slide 7, the CTA.',
								hint: 'A comment keyword.',
								example: 'Comment GROUND and I’ll send you the checklist I use with clients.'
							},
							{
								kind: 'ship',
								template: 'SLIDE 1: {title}\n\n{body}\n\nLAST SLIDE: {cta}'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's3',
		ends: '2027-02-22',
		decisions: ['Which proof you lead with for agency owners', 'What goes out scheduled during Carnival, Feb 6–10'],
		title: 'Weeks 4–7 · Proof',
		subtitle: 'Jan 26 – Feb 22. The Package shows the work. Carnival (Feb 6–10) runs on scheduled posts.',
		units: [
			{
				id: 'u-proof',
				title: 'Package: show the work',
				goal: 'Posts in Portuguese that start conversations with agency owners.',
				tone: 'pkg',
				lessons: [
					{
						id: 'q-raiox',
						title: 'Raio-X',
						model: 'Chris Do + Codie Sanchez',
						format: 'IG carousel, 5 slides',
						where: 'Portuguese · Reate Instagram',
						watch: [
							{ title: "Improve your Instagram design: critiques, tips and advice, part 1", by: "The Futur, Chris Do", url: "https://www.youtube.com/watch?v=qjZospdjnS0", steal: "He audits real accounts in public. That is your raio-x: name the mistake, show the fix." },
							{ title: "7 businesses that almost never fail (backed by data)", by: "Codie Sanchez", url: "https://www.youtube.com/watch?v=o0uJCMBh11c", steal: "A list with a number and proof in the title. She talks to the buyer, not to fans." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: a free teardown',
								body: 'Chris Do critiques real work on camera. Codie Sanchez puts real numbers on boring businesses. Your Raio-X does both: one real agency’s Instagram, three fixes, and what each one costs them. Ask the agency first, tag them after.'
							},
							{
								kind: 'choice',
								prompt: 'Which agency do you pick?',
								options: [
									'The biggest one in Brasília',
									'One from your broker list that would be a good Core client and agrees to be shown',
									'A random one, without asking'
								],
								answer: 1,
								why: 'The teardown is also your first conversation with them. Consent first, always.'
							},
							{
								kind: 'write',
								slot: 'hook',
								prompt: 'A capa do carrossel.',
								hint: 'Fale com o corretor.',
								example: 'Raio-X: 3 coisas que fazem uma imobiliária perder cliente no Instagram.'
							},
							{
								kind: 'write',
								slot: 'fixes',
								prompt: 'Os três ajustes, um por linha.',
								hint: 'O que está errado → o que fazer.',
								example: 'Bio sem cidade e sem bairro → diga onde você vende.\nFoto de anúncio no feed → mostre a rua, a luz, a vida do imóvel.\nNenhum rosto → o cliente compra de gente, não de logo.'
							},
							{
								kind: 'write',
								slot: 'cta',
								prompt: 'O CTA final.',
								hint: 'Ofereça o próximo Raio-X.',
								example: 'Quer um Raio-X do seu perfil? Comente RAIO-X e o próximo é o seu.'
							},
							{
								kind: 'ship',
								template: 'CAPA: {hook}\n\n{fixes}\n\nÚLTIMO SLIDE: {cta}'
							},
							{
								kind: 'mission',
								title: 'Send it to them first',
								body: 'DM the agency the carousel before it goes live. Half the value is that message.'
							}
						]
					},
					{
						id: 'q-dica',
						title: 'Corretor, faça isso',
						model: 'Nath Finanças',
						format: 'Reel, 20–30 s',
						where: 'Portuguese · Reate Instagram',
						watch: [
							{ title: "2 formas de diminuir a fatura do cartão de crédito", by: "Nath Finanças", url: "https://www.youtube.com/watch?v=IP4eWCIgm6s", steal: "Plain words, one problem her viewer has today, the answer in the title." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: one useful tip, for one person',
								body: 'Nath Finanças grew by talking to one specific person with tips they can use today, kindly. You talk to the broker, with one thing they can do before lunch.'
							},
							{
								kind: 'choice',
								prompt: 'Which tip fits the format?',
								options: [
									'“Marketing digital é importante para imobiliárias.”',
									'“Antes de postar um imóvel, fotografe a rua às 17h. É a luz que vende.”',
									'“Contrate uma agência.”'
								],
								answer: 1,
								why: 'Specific, doable today, and it shows you know the craft.'
							},
							{
								kind: 'write',
								slot: 'tip',
								prompt: 'A dica da semana, em uma frase.',
								hint: 'Comece com “Corretor,”.',
								example: 'Corretor, antes de postar um imóvel, fotografe a rua às 17h. É a luz que vende.'
							},
							{
								kind: 'write',
								slot: 'why',
								prompt: 'Por que funciona, em uma frase.',
								hint: 'O motivo do cliente.',
								example: 'Quem compra uma casa compra o bairro primeiro, e a luz do fim da tarde mostra o bairro no melhor momento.'
							},
							{
								kind: 'ship',
								template: '{tip}\n\n{why}\n\nToda semana, uma dica. Salva esse vídeo.'
							}
						]
					},
					{
						id: 'q-stories',
						title: 'A day in Stories',
						model: 'Carlinhos Maia',
						format: 'Instagram Stories, 5 frames',
						where: 'Portuguese · Reate Instagram',
						watch: [
							{ title: "Carlinhos Maia leva a turma da vila para passear", by: "Carlinhos Maia Stories", url: "https://www.youtube.com/watch?v=hAT-YZA1C6E", steal: "Same cast, same place, every day. People come back for the series, not for one post." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: a daily series',
								body: 'Carlinhos Maia runs his day like a soap opera in Stories, with recurring characters and a reason to come back tomorrow. Your cast: you, your bots (Rakazo, SKILO), and the client of the day.'
							},
							{
								kind: 'order',
								prompt: 'Order a studio day.',
								items: ['Manhã: o que vou construir hoje', 'O problema do dia', 'O bot trabalhando, na tela', 'O resultado', 'Amanhã: o que vem']
							},
							{
								kind: 'write',
								slot: 'frames',
								prompt: 'Os 5 textos dos Stories, um por linha.',
								hint: 'Curtos. Uma enquete no segundo.',
								example: 'Hoje: um app de pedidos para uma confeitaria.\nO problema: 40 pedidos por WhatsApp, tudo no caderno. [enquete: você já viu isso?]\nO Rakazo montando o banco de dados.\nPronto: o primeiro pedido entrou sozinho.\nAmanhã: a cara do app.'
							},
							{
								kind: 'ship',
								template: '{frames}'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's4',
		ends: '2027-03-15',
		decisions: ['The two frameworks you will be known for', 'Whether a newsletter signup goes on every post'],
		title: 'Weeks 8–10 · Teach',
		subtitle: 'Feb 23 – Mar 15. Frameworks, drawn, for both brands.',
		units: [
			{
				id: 'u-teach',
				title: 'Teach what you know',
				goal: 'One framework clip for brokers, one build log for the Lab.',
				tone: 'pkg',
				lessons: [
					{
						id: 'q-equation',
						title: 'The value equation',
						model: 'Alex Hormozi',
						format: 'Reel, 45 s, whiteboard',
						where: 'Portuguese · Reate Instagram',
						watch: [
							{ title: "This ONE equation will make you rich", by: "Alex Hormozi", url: "https://www.youtube.com/watch?v=5MHQr-Z17Hc", noEmbed: true, steal: "He draws four words on a board and fills them with examples. Watch the first five minutes." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: one framework, dense',
								body: 'Hormozi’s clips are one named framework, plainly shot, with heavy captions and a useful idea every few seconds. Take his value equation and apply it to a property listing.',
								points: ['Valor = (Sonho × Chance) / (Tempo × Esforço).', 'Push the top up, the bottom down.']
							},
							{
								kind: 'match',
								prompt: 'Match the listing move to the part of the equation.',
								pairs: [
									['Vídeo do pôr do sol na varanda', 'Sonho'],
									['Depoimento de quem comprou', 'Chance'],
									['Visita agendada em 1 clique', 'Menos tempo'],
									['Documentação já pronta', 'Menos esforço']
								]
							},
							{
								kind: 'write',
								slot: 'hook',
								prompt: 'O gancho.',
								hint: 'Uma promessa com a conta.',
								example: 'Por que alguns imóveis vendem em uma semana e outros ficam um ano parados: uma conta.'
							},
							{
								kind: 'write',
								slot: 'body',
								prompt: 'As quatro partes, uma por linha, com um exemplo cada.',
								hint: 'Você desenha enquanto fala.',
								example: 'Sonho: mostre a vida, não a planta.\nChance: mostre quem já comprou.\nTempo: visita em um clique.\nEsforço: documentação pronta antes da pergunta.'
							},
							{
								kind: 'ship',
								template: '{hook}\n\n[No quadro: Valor = (Sonho × Chance) / (Tempo × Esforço)]\n\n{body}\n\n[Segure o quadro 4 segundos.] Comente VALOR e eu te mando o checklist.'
							}
						]
					},
					{
						id: 'q-buildlog',
						title: 'Build log: SKILO',
						model: 'Marc Lou',
						format: 'X thread + 15 s screen clip',
						where: 'English · X @augustoschndr, repost on untitledfolderr.co',
						watch: [
							{ title: "I built a startup in 31 hours", by: "Marc Lou", url: "https://www.youtube.com/watch?v=1CDBbEVBtBU", steal: "The build is the content: a clock, the screen, and what he cut to ship." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: ship, show, give the number',
								body: 'Marc Lou posts every launch with the screen, the price and the result. Your SKILO bot reads the new AI skills every week and emails you the few that matter. That is a build log.'
							},
							{
								kind: 'write',
								slot: 'hook',
								prompt: 'First post.',
								hint: 'What it does, with a number.',
								example: 'I built a bot that reads every new Claude skill each week and emails me the 5 worth installing.'
							},
							{
								kind: 'write',
								slot: 'how',
								prompt: 'How it works, three short lines.',
								hint: 'Scan, rank, choose, inbox.',
								example: 'Monday it scans GitHub.\nIt ranks what fits my stack.\nI pick, and the newsletter goes out with my picks on top.'
							},
							{
								kind: 'write',
								slot: 'cta',
								prompt: 'The ask.',
								hint: 'Point to the list.',
								example: 'The list is free: augustoschneider.com/skilo'
							},
							{
								kind: 'ship',
								template: '1/ {hook}\n\n2/ {how}\n\n3/ [15 s screen clip of the Monday email]\n\n4/ {cta}'
							}
						]
					}
				]
			}
		]
	},
	{
		id: 's5',
		ends: '2027-03-29',
		decisions: ['Price and number of spots you say in public', 'What happens at the March checkpoint: stay in Brasília or move'],
		title: 'Weeks 11–12 · Offer',
		subtitle: 'Mar 16 – 29. Name the price after ten weeks of proof. Then the March checkpoint.',
		units: [
			{
				id: 'u-offer',
				title: 'Ask for the sale',
				goal: 'The Core offer in public, and the DM that closes it.',
				tone: 'story',
				lessons: [
					{
						id: 'q-offer',
						title: 'Core, 5 vagas',
						model: 'Hormozi’s Grand Slam Offer',
						format: 'Reel, 60 s',
						where: 'Portuguese · Reate Instagram',
						watch: [
							{ title: "How to craft a $100M offer in 6 minutes", by: "My First Million, Alex Hormozi", url: "https://www.youtube.com/watch?v=9htyfIZ9iPk", steal: "Dream result, proof, time, effort. Listen for how he removes each doubt in one line." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: an offer hard to refuse',
								body: 'A named core, stacked extras, a guarantee and real scarcity. Yours: Core, R$4.5k per month, 5 spots, early access to Reate.'
							},
							{
								kind: 'order',
								prompt: 'Order the offer reel.',
								items: ['A prova: Abrasom em um número', 'O que é o Core', 'O que vem junto', 'Por que só 5 vagas', 'Como entrar']
							},
							{
								kind: 'write',
								slot: 'proof',
								prompt: 'A abertura, com a prova.',
								hint: 'O número da Abrasom.',
								example: 'A Abrasom saiu de 600 seguidores para imóveis de R$16 milhões. Agora abro 5 vagas para fazer o mesmo.'
							},
							{
								kind: 'write',
								slot: 'what',
								prompt: 'O que é o Core, em duas frases.',
								hint: 'O resultado, não o processo.',
								example: 'O Core é o seu Instagram e os seus anúncios rodando todo mês, com cara de marca e lead qualificado no WhatsApp. R$4.500 por mês.'
							},
							{
								kind: 'write',
								slot: 'scarcity',
								prompt: 'Por que só 5 vagas.',
								hint: 'O motivo real.',
								example: 'Eu cuido pessoalmente de cada cliente. Cinco é o que eu faço bem.'
							},
							{
								kind: 'ship',
								template: '{proof}\n\n{what}\n\n{scarcity}\n\nComente CORE e eu te mando a proposta.'
							}
						]
					},
					{
						id: 'q-dm',
						title: 'The DM that closes',
						model: 'Hormozi’s CLOSER',
						format: 'WhatsApp reply script',
						where: 'Portuguese · WhatsApp',
						watch: [
							{ title: "3 simple steps to close any sale", by: "Alex Hormozi", url: "https://www.youtube.com/watch?v=CojS0DwflXc", noEmbed: true, steal: "He asks before he pitches. Copy the questions, not the tone." }
						],
						steps: [
							{
								kind: 'learn',
								title: 'The move: speed to lead',
								body: 'The post did its job when someone comments. The sale happens in the DM, the same day, personally. Open with a question (the C in CLOSER is Clarify), not a pitch. 10–15 DMs a day is your safe pace on WhatsApp.'
							},
							{
								kind: 'choice',
								prompt: 'Someone comments CORE. Your first DM?',
								options: [
									'The full proposal PDF',
									'“Oi, [nome]! Vi seu comentário. O que te fez se interessar agora?”',
									'A price table'
								],
								answer: 1,
								why: 'Clarify why they raised their hand. The proposal comes after the call.'
							},
							{
								kind: 'write',
								slot: 'open',
								prompt: 'Sua primeira mensagem.',
								hint: 'Uma pergunta.',
								example: 'Oi, [nome]! Vi seu comentário. O que te fez se interessar agora?'
							},
							{
								kind: 'write',
								slot: 'call',
								prompt: 'O convite para a call.',
								hint: '30 minutos, um link.',
								example: 'Faz sentido a gente conversar 30 minutos? Eu te mostro o que faria no seu perfil. Escolhe um horário aqui: [link]'
							},
							{
								kind: 'ship',
								template: '1. {open}\n\n2. (depois da resposta) {call}\n\n3. Depois da call: proposta.folderr.co'
							},
							{
								kind: 'mission',
								title: 'The March checkpoint',
								body: 'Count three numbers: conversations started, calls booked, proposals sent. Bring them to the next plan.'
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

/** Publishing the piece for real pays five times a quest: the game rewards doing, not studying. */
export const POST_XP = 50;

/** Posts a week the calendar asks for (Tuesday reel, Thursday carousel, Friday thread). */
export const WEEKLY_POSTS = 3;
export const WEEKLY_LETTERS = 1;
export const WEEKLY_JOURNAL = 5;
export const JOURNAL_XP = 10;
/** Letters in one journal entry, room for six handwritten pages. */
export const JOURNAL_MAX = 20_000;
/** Quests finished in the week, the Letter's own aside. */
export const WEEKLY_QUESTS = 3;
/** Trees in the week. One day of seven may fail. */
export const WEEKLY_TREES = 6;
/** A checkpoint is a result, such as a client signed, so it pays the most. */
export const CHECKPOINT_XP = 100;
/** A finished task pays by what it asks of you. A brief can set its own number. */
export const TASK_XP = { decide: 15, create: 20, do: 10 } as const;
export type TaskArea = keyof typeof TASK_XP;
export const taskXp = (area: string | null, xp: number | null) => xp ?? TASK_XP[(area ?? 'do') as TaskArea] ?? TASK_XP.do;
/** Answering a decision card. */
export const DECISION_XP = 15;
export const CRUMB_XP = 20;
export const LETTER_ID = 'q-letter';
/** The 12 weeks to the March checkpoint start here. After it the weekly rhythm simply goes on. */
export const START_DAY = '2026-12-21';
const WEEK_ONE = '2027-01-05';

export type Kind = 'film' | 'reel' | 'stories' | 'carousel' | 'thread' | 'letter' | 'text';

export function kindOf(lesson: Lesson): Kind {
	const f = lesson.format;
	if (/letter/i.test(f)) return 'letter';
	if (/youtube/i.test(f)) return 'film';
	if (/reel/i.test(f)) return 'reel';
	if (/stories/i.test(f)) return 'stories';
	if (/carousel/i.test(f)) return 'carousel';
	if (/thread/i.test(f)) return 'thread';
	return 'text';
}

/** Only pieces you say out loud go to the Teleprompter. */
export const SPOKEN: Kind[] = ['film', 'reel', 'stories'];

/** What stands between the draft and the post, per format. */
export const NEXT_STEPS: Record<Kind, string[]> = {
	film: ['Turn each part into a scene and a shot list', 'Shoot it in one session, A-roll first', 'Edit in Resolve, then title and thumbnail', 'Publish, then cut two Reels from it'],
	reel: ['Read it once on the Teleprompter', 'Shoot three takes, keep the fastest', 'Captions on, first line as the cover', 'Post, then share it to Stories'],
	stories: ['Shoot the five frames across one day', 'Text on every frame, sound optional', 'Last frame carries the question or link'],
	carousel: ['One line per slide, cover first', 'Design it in the ID package', 'Export, post, pin the best comment'],
	thread: ['Split it into posts, one idea each', 'Make the cover and proof images in Signal Blue', 'Post, then reply with the link'],
	letter: ['Take the outline to NEEO and write it', 'Publish on augustoschneider.com', 'Cut three posts from it this week'],
	text: ['Paste it where it goes', 'Send or pin it today']
};

/** Where you are on the calendar: the phase in play, its deadline, and the week number. */
export function phaseOn(today: string): { week: number; section: Section | null; daysLeft: number } {
	const days = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
	const section = COURSE.find((s) => s.ends && s.ends >= today) ?? null;
	// Week 0 is the two bank weeks before Jan 5, as the trail labels them.
	const week = today < WEEK_ONE ? 0 : Math.floor(days(WEEK_ONE, today) / 7) + 1;
	return { week, section, daysLeft: section?.ends ? days(today, section.ends) : 0 };
}

/** XP a lesson pays: 10 to finish, plus 2 for each checked step answered right first time. */
export function lessonXp(lesson: Lesson, firstTryRight: number): number {
	return 10 + 2 * Math.min(firstTryRight, lesson.steps.filter(graded).length);
}

export function graded(step: Step): boolean {
	return step.kind === 'choice' || step.kind === 'match' || step.kind === 'order';
}

export function slotsOf(lesson: Lesson): string[] {
	return lesson.steps.flatMap((s) => (s.kind === 'write' ? [s.slot] : []));
}

/** The finished piece: the ship template filled with what you wrote. An empty slot falls back to the example. */
export function assemble(lesson: Lesson, written: Record<string, string>): string {
	const ship = lesson.steps.find((s) => s.kind === 'ship');
	if (!ship || ship.kind !== 'ship') return '';
	const examples: Record<string, string> = Object.fromEntries(
		lesson.steps.flatMap((s) => (s.kind === 'write' ? [[s.slot, s.example]] : []))
	);
	return ship.template.replace(/\{(\w+)\}/g, (_, slot: string) => written[slot]?.trim() || examples[slot] || '');
}

/** Days in a row with something done, ending today or yesterday. A day off is stepped over: it breaks nothing and adds nothing. Dates are YYYY-MM-DD in the app TZ. */
export function streak(days: string[], today: string, off: readonly string[] = []): number {
	const set = new Set(days);
	const step = (d: string) => {
		const t = new Date(`${d}T12:00:00Z`);
		t.setUTCDate(t.getUTCDate() - 1);
		return t.toISOString().slice(0, 10);
	};
	let cursor = set.has(today) ? today : step(today);
	let n = 0;
	while (set.has(cursor) || off.includes(cursor)) {
		if (set.has(cursor)) n++;
		cursor = step(cursor);
	}
	return n;
}
