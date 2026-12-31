# Learn (Pokedex v2)

Pokedex v2 adds a Duolingo-style game as the first tab. It is not a course about other creators: every lesson is a quest that ends with **one real post of yours**, built step by step on the move of a big creator from Brazil or the US, told through your own story and business.

- **Lab · Be Yourself**: Escape Television and @augustoschndr, in English (Signal Blue cobalt).
- **Package · Build Your Business**: untitledfolderr.co, in Portuguese for agency owners (purple).

The quests live in `src/lib/learn/course.ts`, in parts that follow the 12-week calendar to the March 2027 checkpoint:

| Part | Dates | Quests (model → what you walk away with) |
| --- | --- | --- |
| Pick your models | now | The greats → your promise in one line |
| Week 0 · Bank it | Dec 21 – Jan 4 | Bartlett + MrBeast → origin film script · Mark Rober → Abrasom reveal reel (PT) |
| Weeks 1–3 · Origin | Jan 5 – 25 | Primo Rico / Joel Jota cortes → Road cut · Levels + Marc Lou → Checkpoint #1 X thread · Chris Do → Rented vs owned carousel |
| Weeks 4–7 · Proof | Jan 26 – Feb 22 | Chris Do + Codie Sanchez → Raio-X carousel (PT) · Nath Finanças → Corretor, faça isso reel (PT) · Carlinhos Maia → a day in Stories (PT) |
| Weeks 8–10 · Teach | Feb 23 – Mar 15 | Hormozi → value equation whiteboard reel (PT) · Marc Lou → SKILO build log |
| Weeks 11–12 · Offer | Mar 16 – 29 | Hormozi Grand Slam Offer → Core, 5 vagas reel (PT) · CLOSER → the DM that closes |

Each quest: the move (one card), quick checks on *your* version (choice, match, order), then you write each part of the post (`write` steps with a slot name; "Start from an example" fills a draft in your voice), and the `ship` step assembles it from a template. The finished piece opens in the Teleprompter or copies, and lands in the **Content bank** (`/learn/bank`). Missions are the real-world step (film it, send it to Abrasom).

**Doing beats studying.** v1 told you what to film but did not get you to film it. In v2 a finished quest pays 10–20 XP, but marking a piece as published in the Content bank pays **+50 XP** (once per piece), and the Learn tab tracks a weekly goal of 3 posts (Tuesday reel, Thursday carousel, Friday thread). Posting days count toward the streak.

What you write is saved in `lesson_draft` each time you tap Save and prefilled when you replay. XP is 10 per quest plus 2 per check right first time, computed on the server. `lesson_done` keeps one row per quest per day, so the streak counts real days. Posts are in `post_log`. Export and delete-all include all three tables. Lesson ids and slot names are stored, so keep them stable. `scripts/learn.test.ts` checks that every template uses every slot.

## Design

The look follows the app (cream, Bricolage + Instrument Sans) with Duolingo mechanics taken from the Refero Styles Duolingo DESIGN.md: pressable buttons with a solid darker bottom edge instead of shadows, one radius, flat colour. Tones come from the brand kits: study = ink, Lab = cobalt `#2443c9`, Package = purple `#7931ff`, story = Signal Blue navy (`--story`).

## Sources (December 2026)

- Forbes Top Creators 2026 (US), via [Forbes Middle East](https://forbesmiddleeast.com/consumer/social-media-influencers/forbes-top-creators-2026) and [The Creator Economy analysis](https://thecreatoreconomy.com/post/forbes-top-creators-2026-list-analysis)
- [Forbes Brasil Top Creators 2026](https://forbes.com.br/listas/2026/03/forbes-top-creators-quem-sao-os-10-escolhidos-de-2026/)
- [Klint: 33 maiores influenciadores do Brasil (out. 2026)](https://tryklint.ai/pt/influencers/no/brasil)
- [Favikon: top business influencers in Brazil](https://www.favikon.com/pt/blog/top-business-influencers-brazil)
- [YouTube Recap 2026, Brazil](https://www.jwave.com.br/2026/12/youtube-recap-2026-confira-os-criadores-musicas-e-assuntos-que-marcaram-o-ano-no-brasil/)
- [Refero Styles: Duolingo](https://styles.refero.design/style/95b472c5-fc07-46a8-a11f-c5432e290fcd)

The creator moves are summarized from public knowledge of their work, not from view-count data. Example answers use Baltha's own facts (15 countries, hostel to hostel, Brasília, Abrasom 600 → 2k followers and R$16–20M properties, Core R$4.5k, 5 spots); check the Abrasom numbers with them before posting.

## Look (second pass, Dec 2026)

Learn mixes three sources. Pokedex gives the paper ground, the fonts and the pressable trail nodes. proposta.folderr.co gives the components: uppercase `.tag` labels, light 400 titles with one Instrument Serif italic word, the black `.pill-btn` with its arrow circle, the hairline `.lstats` row with big light numbers, and the grid behind the header. Signal Blue gives the accent: cobalt `--accent` for progress and wins, and for a live streak. Red is used only for wrong answers and errors. Brand colours stay details (a dot per part, the nodes).

Motion here is not gated on Reduce Motion, on purpose: Baltha keeps that setting on and wants these to play. The one big moment is "Posted for real" in the Content bank.

## Steal this

Every quest carries `watch`: one or two real pieces to watch before writing, each with the one move to steal. They show under the first step and YouTube ones play right there after a tap (`noEmbed` marks the ones whose owner only allows youtube.com; those open YouTube). Links were checked against YouTube on 2026-12-15; `scripts/learn.test.ts` only checks their shape, not that they still exist. Spacing in Learn follows 8, 12, 16, 24, 32, 48.

## The weekly system (third pass)

The quests are formats, not a course that ends. Each one can be run again: finishing it puts a piece in the Content bank, "I posted it" moves the piece to `post_log` and clears its drafts, and the format is open for the next piece.

- Rhythm, every week: 3 posts, 1 Letter (`q-letter`, modeled on Dan Koe), 5 journal days. Counted from Monday.
- Journal (`/learn/journal`, table `journal`): +10 XP for the first entry of a day, +20 XP when an entry goes out as a Mindcrumb on augustoschneider.com. Journal days count for the streak. Write steps can pull the last entries in.
- The journal is a notebook: a page a day, with a contents page. Baltha writes by hand on paper, so nothing gets written twice: a photo of the paper page is the entry and counts at once (journal day, XP, the day's line). With the box ticked, Claude types the words out for copying, finding and posting (INGEST.md, "Pages to type"). Claude can fetch only pages it was asked to type, and what Baltha types always wins. A page torn out deletes its photos and takes back the XP it earned. Pages turn with Reduce Motion on too, as Baltha asked for motion here.
- Formats (`kindOf`): only film, reel and stories offer the Teleprompter. Every piece lists its own steps from draft to posted (`NEXT_STEPS`).
- Deadlines and decisions: each phase has `ends` and `decisions`. The trail shows the days left and the calls to make. Tapping one opens the journal with "Decision: …", and a saved line ticks it off. After March 29 the card only keeps the rhythm.

A quest's piece is never published by the app; Roadmap pieces can be (see [SOCIAL.md](SOCIAL.md)). "Posted" and "Mindcrumb" are taps you make after publishing.

## Coach and the five tabs

Tabs are Today, Week, Tasks, Posts and Learn (`src/lib/tabs.ts`). Three of them hold several views of the same work, with one switch under the top line:

- **Tasks**: To do (`/you`, by day, with a brand filter in the address), Decide (`/decisions`, one question at a time) and Missions (`/plan`).
- **Posts**: Roadmap (`/roadmap`), Bank (`/learn/bank`, raw ideas, written or spoken, that go from idea to film to edit to ready, and what Learn left ready; a day puts it on the Roadmap), Posted (`/published`) with the Sunday review behind it, and Reach (`/reach`, all channels together).
- **Learn**: Quests (`/learn`) and Formats (`/learn/formats`).

Claude (`/talk`) and You (`/more`: belt, journal, study, briefs, settings) open from the top of every tab on a phone, and from the foot of the menu on wider screens. Addresses never changed, as pushes and Claude's own links use them.

Every page opened from another one has the same `Back`: it returns to where you were and says its name (`src/lib/trail.ts`). Opened from a notification, it goes to the page's own parent. The menu keeps the mark on the tab you came from. Finishing a task, a post or the last decision offers what is next (`NextUp.svelte`). Pages slide in with Reduce Motion on too, because Baltha asked for motion.

Today opens on one thing to do, picked by `morningNote` in `src/lib/learn/coach.ts`: the Roadmap post due today, else the brief's task for today, else a piece waiting in the bank, else the next quest. The same note goes out as the morning push (8 to 11) with how to prepare; an evening push (20 to 22) asks for the journal if it is still empty. `src/lib/server/coach.ts` runs one timer and records each send in `coach_sent`, so a slot is sent once a day.

## Belts, trees, dragons and achievements

XP leads somewhere now. All of it is counted from what is already stored (`src/lib/learn/belt.ts`), so nothing can drift, and none of it is ever taken back.

- **Belts**: the long loop (trees are days, dragons weeks). A belt needs XP *and* posts out, so study alone never earns one. One step is 9 posts and 540 XP (`STEP`); belt 1 is one step, belt 2 two more, and so on to black (28 steps). A new belt gets one full-screen moment, once (`belt_seen`, `NewCard.svelte`): the card lies face down and turns over, then Baltha opens the lock and the Avatar is there with the new belt. Claude hears about it through `belt` in `GET /api/v1/notes`. The highest one shown is a floor, so changing the ladder never takes one back.
- **Martial arts and badges**: nobody earns the same black belt twice, so each big goal is a new art climbed from white to black (`ARTS`: 9k, 18k, 45k, 99k, 198k, 450k, 999k followers over all accounts). Only the black belt asks for followers, because only the work is in your hands, and it wins the art's badge. The count is typed by hand on `/belt`, one a day; the best one stands, unless "That was a slip" drops it.
- **Cards**: every belt is a card, 7 animals by 8 stages, and the character grows with the belt. `/belt` shows the one you wear; tap a belt or an art you own to look at another. Pictures are `static/cards/<art><belt>-bg|char|frame.webp` (18 is the first black belt), stage names are in `stages.json`. The XP, posts and followers are printed on the frames, so a change to `STEP`, `BELTS` or `ARTS` means drawing the frames again.
- **3D**: `src/lib/cards3d.ts` and `src/lib/avatar3d.ts` are the only files that use three.js. The cards load after the page is up, on `/belt` and in the new belt moment only. The still card is there first and stays if WebGL is missing. Nothing is drawn out of sight. It moves with Reduce Motion on too, because Baltha asked for that.
- **Avatar** (`/more`, `Avatar.svelte`): the person who travels through the worlds, while the cards are what he learns. He is one painted picture brought to life in short clips, in front of a painted world, and the belt runs around the window. He is never still: a move plays after every 3 seconds. Tap for a move, drag to turn him, swipe the row to look at another degree. Only the Avatars already won are shown. A belt not won yet is a closed window with a lock and what it asks for: how he will look is a surprise, and its files must never enter this public repo before the card is won. `turkey-still.webp` is the picture shown first and without WebGL. The face in the circle that opens You is `face-<look>.webp`. The files of a look: `turkey-stand.webp` (standing), `turkey-idle.mp4` and one clip a move, each starting and ending on that same standing picture (the idle one is a single breath of 3 seconds, so a move always starts from there; when a clip changes, raise its `?v=` in `avatar3d.ts`), and `turkey-turn-1..4.webp` (48 views for the turn). A clip is H.264, 24 frames a second: the colour in its left half, his outline in grey in the right half, because Safari and Chrome share no video format with transparency. The white cloth of his belt is tinted in the shader. Each clip is fetched whole and played from memory, because Safari refuses a clip when the server answers a range request with the whole file, which the live one sometimes does. A phone in Low Power Mode refuses to play clips by itself, so there he stands still until he is touched.
- **Insignias**: a tree and a dragon, with how many you earned.
- **The day** (`src/lib/learn/board.ts`): always 27 points, in two halves. The **routine** (`/today/board`) is what Baltha does every day to grow: 18 points, 1 to 3 a line, ticked by hand, except the quest and the journal, which the app counts by itself. **Business and content** is three finished pieces of work, 3 points each (`src/lib/server/day-tasks.ts`): any task, decision or post finished that day counts, up to three. The three shown on Today are a suggestion, picked each day: the post whose day has come, then tasks planned for today or late, then tasks without a day. Work planned for a later day is never pulled forward. Baltha can choose others at `/today/tasks`, and a brief leaves that choice alone. A task finished on an earlier day never counts again, so work that repeats needs a new id each time. Lists from before the two halves (27 points on their own) still count the way they were played. XP never buys a tree: it only climbs belts.
- **Trees**: one for each day with 25 of the 27 points (90%), so two points may slip and a 3 may not: all three tasks are always needed, and so is most of the routine. Neither half grows a tree alone. A tree is written down (`tree_days`) at the first page or change after its day, and is never taken back. Days before the first board keep the old rule, 27 XP, and so does its first day when the tree was already grown. **Dragons**: one for each week with 6 trees, 3 posts, the Letter, 5 journal days and 3 different quests. The week the first board arrives in still asks only for the posts, the Letter and the journal, as its first days are gone. At 9, 18 and 27 dragons Baltha writes a real reward for themselves.
- **Days off** (`src/lib/learn/rest.ts`, `/today/off`): each week gives one, and the ones not used add up. It is a choice, never a duty. Baltha can take one today or on any day of the next four weeks, never on a day that is over, and give it back until then. A day off keeps the streak without adding to it, sends no push, and lowers what the dragon asks for: one day off replaces the day that could fail, and more of them lower the trees and journal days, down to three of each. A tree grown on a day off gives that day back once the day is over, and never costs a dragon.
- **The growing tree** (`GrowingTree.svelte`, `src/lib/learn/tree.ts`): the day's tree on Today grows with every point, from bare earth to the whole tree at 25, when the medal turns gold and leaves fly. Three pictures cut from the 3D model (`tree-base|trunk|crown.webp`) that only move and scale. It starts from what this device showed last, and waits until it is on screen. It moves with Reduce Motion on too, because Baltha asked for that.
- **Achievements**: nine, three levels each, like GitHub's. They count things done, never time in the app.

## The week's goal and checkpoints

- **Week goal**: the dragon, Monday to Sunday. Six trees of seven, so one day may fail, plus the week's challenges. The daily slack of two points could hide the quest or the journal every single day; the week's counts are what ask for them.
- **Checkpoints**: every milestone of the plan is a result with a deadline, such as a client signed. A deadline never slides by itself, unlike a task's day: it moves only when Baltha or a new plan changes it, and Baltha's date wins. Baltha sets it, and "We did it" pays 100 XP, the most in the app. Table `checkpoint` holds only what Baltha did, so a new plan cannot undo it.
- The next one shows on Today with the days left, and in the morning push during its last week.

## Roadmap, Claude and tasks

- **Roadmap** (`/roadmap`, table `piece`): posts Claude wrote from finished work, with picture or video, copy and save buttons. They can go out through the app, now or at a set time, to several platforms ([SOCIAL.md](SOCIAL.md)). Posting pays +50 XP once a piece, however many platforms it goes to, counts in the week and lands in Posted. A video piece carries its parts by name (script, what to film, caption), and a script opens in the Teleprompter.
- **Claude** (`/talk`, table `note`): notes both ways, on their own or attached to a task or a post. With `CLAUDE_WAKE_URL` and `CLAUDE_WAKE_TOKEN` set, writing calls Claude and an open page shows the answer by itself. Without them Claude reads on its next update.
- **Tasks** can be edited, added and put away ("No longer true"). Milestones in the plan show as **Missions** with their progress.

## What posts brought and the Sunday review

- Every post in Posted (`/published`) can log what it brought: replies, chats (real conversations), clients and a note (columns on `post_log`). It stays editable, as clients come late.
- XP rewards value, not activity (`src/lib/learn/results.ts`): logging pays 10 even for an honest zero, each chat 10, each client 50. Replies pay nothing. The XP lands on the day the post was first logged.
- `/learn/review` ranks the last 7 days: top 3 "Do more of this", bottom 3 "Change or drop", and older posts still waiting for numbers. It ends with a note to Claude about next week; Claude reads `GET /api/v1/posts` and writes the Roadmap. On Sundays with posts, the morning note opens the review.

- Replies fill in by themselves once an account is connected (table `post_link`, [SOCIAL.md](SOCIAL.md)). Logging stays a tap, as it pays XP.

## Default UI

Every page uses the same furniture, defined at the end of `src/app.css`: labels in the system mono (`.kicker`, `.tag`, `.back-btn`, section `h2`), a `.page-head` index row on tabs, a two-tone `h1` whose grey `.soft` line carries the count or deadline, `.rows` with optional blue `.row-n` numbers, and `.hero-card` for the one action on Today. New pages start from these, not from new styles.

Progress has one place per loop. `WeekStrip` is the day loop, a tree on each day that earned one, on Today and Week. The black card on Week is the week loop: the dragon stays in stone until the trees, the posts, the Letter, the journal days and the quests are done. `WornCard` on Today is the month loop, the card you wear. Today does not repeat the week's counts in words, so `coachNote` leaves out the tail that the morning push keeps.

Three shapes, one set of pages. Under 744px it is the phone. From 744px the menu moves to the side, as a rail of icons up to 1099px and with labels, brands and the week from 1100px. From 820px pages use two columns: `main.cols` for a set of `.section` cards, `.dash` for a lead column beside a longer one, `.card-grid` for a run of `.card`s. On Today the hero, the card you wear, the XP and the week fit the first screen of an iPad on its side. The Bank, the Journal and the review keep the whole phone screen, without the bar, and sit beside the menu from 744px. Nothing scrolls sideways from 320px up.
