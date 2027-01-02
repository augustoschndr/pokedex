# Pokedex ingest contract

Hand this to BALTHA. The app is single-user. In the UI Augusto ticks, edits, adds and puts away tasks, edits posts, answers decisions and writes notes. What Augusto edited wins over a later post (see [Edits win](#edits-win)). All copy the phone shows is English.

Base URL in production: `https://pokedex.folderr.co`

Send `Authorization: Bearer <INGEST_TOKEN>` and `Content-Type: application/json`. The token is compared in constant time and is never logged. A bad token is `401`. A body that fails validation is `400` with `issues[]` of `{ path, message }`. More than 60 ingest calls in 10 minutes from one IP is `429`.

Canonical paths are versioned so a later MCP server can wrap them without a second data model:

- `POST /api/v1/ingest`
- `GET /api/v1/decisions/answers?since=<ISO-8601>`
- `GET /api/v1/todos?since=<ISO-8601>`
- `GET /api/v1/notes`
- `GET /api/v1/journal`, `POST /api/v1/journal`
- `GET /api/v1/posts?since=<YYYY-MM-DD>`
- `PUT /api/v1/media/<name>`

The first three also live at `/api/ingest`, `/api/decisions/answers`, and `/api/todos`.

## When to post

| Kind | `type` | When |
| --- | --- | --- |
| Daily brief | `daily` | Weekdays 08:00 America/Sao_Paulo |
| Weekly plan | `weekly` | Friday 16:00 America/Sao_Paulo |
| Anything else | `ad_hoc` | Whenever |

The app does not run that clock. BALTHA does, and posts the result. Each successful post sends a Web Push to Augusto's phones. The response is `{ "ok": true, "brief_id": "<id>", "pushed": <n>, "kept": { "todos": [], "pieces": [], "board": false, "serve": [] } }`. `kept` lists pieces that are scheduled or going out through the app and items Augusto edited (see [Edits win](#edits-win)). `pushed` counts push-service responses in the 200 range only. A dead subscription (404 or 410) is deleted and is not counted.

## Test a push

`POST /api/v1/push/test` with the same `Authorization: Bearer <INGEST_TOKEN>`. No body. It sends “Test notification” to every saved device and returns the push-service status for each one:

```json
{ "ok": true, "pushed": 1, "results": [{ "id": "<subscription id>", "status": 201 }] }
```

`201` means the push service accepted it. `403` with `reason: "BadJwtToken"` is a bad VAPID subject. `404` and `410` mean that device was dropped and the row is now deleted. `413` is a payload the service refused. The same path from the signed-in Settings screen is the “Send test notification” button. Status codes are logged as `push status=<n>`. Endpoints, keys, and the token are not logged.

## Idempotency

`id` is the stable brief id. Posting the same id again updates that brief.

Omitted sections are left as they are. Sending a section replaces that section.

- `today` inserts a new current lesson and keeps the previous one as history.
- `week.items` replaces the current shot list. An empty array clears it. `week.intro` replaces the intro. An id that comes back keeps its done tick and, unless you send a new `date`, its reschedule override. An included `guide` replaces that item's guide. Omitting `guide` leaves the previous one. Step comments are not part of `guide` and are left in place.
- A to-do's `area` is `decide` (a business decision), `create` (content or marketing to make) or `do` (the default). The Tasks screen groups by it. `brand` and `channel` are short labels shown as chips, such as `Escape Television` and `YouTube`. Finishing a task pays XP: 15 for `decide`, 20 for `create`, 10 for `do`, or the `xp` you send (5 to 100). Answering a decision card pays 15. A label left out of a later post stays as it was; send `null` to clear it.
- `todos.items` upserts by `id`. Text, meta, and an included `guide` update. `done` is kept unless `force_status: true` is sent with a boolean `done`. An omitted `date` keeps the plan date and any reschedule override. An item included in the list is active again. `archived: true` hides one item. An empty `items` array archives every current to-do that Augusto did not write or edit. Omitting `guide` leaves the previous guide, its checklist ticks, and step comments.
- `guide.checklist` upserts by `id` under that task. Text updates. The tick is kept unless that checklist item sends `force_status: true` with a boolean `done`. An id left out of the array is archived. An empty array archives every sub-step. Omitting `checklist` leaves the current sub-steps.
- `plan` replaces the whole plan. Phases and milestones upsert by id inside that replacement, so posting the same plan twice does not duplicate rows. Omitting `plan` leaves the current plan. An empty `phases` array clears it. Phase and milestone ids must be unique across the plan, because `guide.plan_ref` may point at either.
- `study` replaces only the study blocks. `reels_rules` replaces only the Reels rules blocks. They do not clear each other. An empty `blocks` array clears that group.
- `decisions` create or, while still `pending`, update title and detail. An answered decision is left untouched. Post a new `id` for a follow-up. Decisions are never deleted by ingest.

- `pieces` upsert by `id`: finished posts, ready to copy. They show on the Roadmap under `part`, in date order. The oldest one with `post_on` today or earlier leads Today, at most one a day. Each post replaces the whole piece, so send every field. `archived: true` takes one off the Roadmap. A piece Augusto already posted is left untouched. `format` (optional) names the structure it copies from Learn, by id in `src/lib/learn/formats.ts`; it lands on edited and posted pieces too, and stays when left out.
- `board` is the routine, the half of the day that repeats: `{ "items": [{ "id", "text", "at": "05:30" or null, "points": 1 to 3, "auto": null }] }`. The points must add up to 18, or the brief is refused. `auto` counts a line by itself, and each can be used on one line only: `learn` or `journal`, which can't be ticked by hand. The other 9 points are the day's three tasks, which the app picks from `todos` and `pieces` dated today or late, then from tasks without a date. Any task, decision or post finished that day earns the points, up to three. So give each day tasks small enough to finish in it, and a new id to work that repeats: a task finished on an earlier day never counts again. A brief picks again what the app chose and is still open; what Augusto chose stays. The first list starts today, and can be replaced until its first tick. A later one starts tomorrow, and past days keep the list they were played with. `GET /api/v1/todos` returns the newest one as `board`, and today's three as `day_tasks`. Once Augusto has written the list, a brief leaves it alone and answers `kept.board: true`, unless `replace_edit: true`.
- `notes` are Claude's lines in the conversation. A note id is written once; posting it again changes nothing. `about` ties it to a `todo`, a `week` shot or a `piece`.

Ids are strings of letters, numbers, and `.` `_` `:` `-`, up to 200 characters.

## Schema

```json
{
  "id": "brief-2026-11-23",
  "type": "daily",
  "timezone": "America/Sao_Paulo",
  "for_date": "2026-11-23",
  "title": "Monday brief",
  "push": { "title": "Today's lesson is ready", "body": "Short notification body." },
  "today": {
    "date_label": "Monday, Nov 23, 2026",
    "for_date": "2026-11-23",
    "lesson": "What to film",
    "where_it_goes": "Where it publishes",
    "pillar": "Which pillar",
    "body": "Longer notes",
    "hook": "The first line",
    "talking_points": ["Point"],
    "whiteboard": {
      "caption": "Optional",
      "nodes": [{ "id": "a", "label": "Label", "detail": "Optional", "kind": "box" }],
      "edges": [{ "from": "a", "to": "b", "label": "Optional" }]
    },
    "cta": "One close"
  },
  "week": {
    "intro": "Optional",
    "items": [{
      "id": "2026-11-23-origin",
      "lead": "Mon 23",
      "title": "Shot",
      "detail": "Optional",
      "meta": "Optional",
      "status": { "label": "Film", "tone": "warning" },
      "guide": { "summary": "Optional", "plan_ref": "ms-origin-film" }
    }]
  },
  "todos": {
    "intro": "Optional",
    "items": [{
      "id": "cf-cal",
      "text": "Do the thing",
      "meta": "Optional",
      "area": "create",
      "brand": "Optional",
      "channel": "Optional",
      "xp": 20,
      "done": false,
      "force_status": false,
      "archived": false,
      "guide": { "summary": "Optional", "plan_ref": "ms-dns" }
    }]
  },
  "plan": {
    "phases": [{
      "id": "phase-logbook",
      "title": "Phase",
      "detail": "Optional",
      "order": 1,
      "milestones": [{ "id": "ms-origin-film", "title": "Milestone", "detail": "Optional", "due": "2027-01-25" }]
    }]
  },
  "study": { "intro": "Optional", "blocks": [] },
  "reels_rules": { "intro": "Optional", "blocks": [] },
  "decisions": [{ "id": "dec-us-pricing-2026-11", "title": "Decide", "detail": "Optional" }],
  "pieces": [{
    "id": "checkpoint-08",
    "title": "One look for everything",
    "brand": "Optional",
    "channel": "X",
    "part": "The ground",
    "post_on": "2026-12-28",
    "note": "Optional. What to check before posting",
    "posts": [{ "label": "Optional", "text": "The post", "media": ["checkpoint-08.png"] }, { "text": "The reply" }]
  }],
  "notes": [{ "id": "note-2026-12-28", "text": "What changed and why", "about": { "kind": "todo", "id": "cf-cal" } }]
}
```

A piece with several `posts` is a thread. When the parts belong to one post, give each a `label`, such as `Script`, `Caption` or `Slides`. A part whose label starts with `Script` opens in the Teleprompter; give a long film one per chapter, `Script 1: The road`.

Every carousel and photo post, on Instagram or X, should be drawn in Figma and carry `"figma"`: a figma.com link to its first slide or its one picture. Augusto then never has to paste one. Augusto then gets the slides with **Update from Figma**, and that counts as an edit. The link stays when you leave it out. It also lands on a posted piece, and on an edited one that has none, but never replaces one there: Augusto may have changed it.

Every video made in HyperFrames should carry `"hyperframes"`: the name of its project folder on the Mac, such as `how-far` (lowercase letters, digits and dashes). It works in `pieces` and in `cook`, and stays when you leave it out. The post then shows **Open in HyperFrames** and **Update from HyperFrames** on the Mac. Any other device copies the same two links, to paste into the browser on the Mac.

Both are links the launcher on the Mac answers (`skills/talking-videos/tools/hyperframes` in `visual-identity`): `pokedex-video://open/<project>` opens the editor, and `pokedex-video://send/<project>?piece=&user=&until=&sig=` exports the video and sends it with `PUT /api/v1/pieces/<piece>/video`. That takes the same `user`, `until` and `sig`, plus `upload` (a new lowercase UUID), `offset` and `size` (all bytes, 300 MB at most), and the body is a chunk of at most 8 MB with the content type `video/mp4`. The answer's `size` is the next `offset`, and `done` is true when the video is on the post. The link is good for a day and for that one post.

`timezone` defaults to `America/Sao_Paulo`. `type` is `daily`, `weekly`, or `ad_hoc`. `for_date` is `YYYY-MM-DD` when present. Status `tone` is `default`, `warning`, `success`, or `info`.

The phone does not treat `date_label` as the current day. It uses the real date in the server timezone. When `for_date` is still in the future, Today is a prep day and counts down to that date. A week shot's plan date is its `date` field when you send one, otherwise the `YYYY-MM-DD` prefix on its id. After a lost day the phone may show a later day. See [Dates and lost days](#dates-and-lost-days). Days with no item stay empty.

## Pictures and videos

Upload each file before the post that names it: `PUT /api/v1/media/<name>` with the bearer token, the file as the body, and its own content type (`image/png`, `image/jpeg`, `image/webp`, `video/mp4`). A missing content type is refused as a form. Names are lowercase-safe file names ending in png, jpg, jpeg, webp or mp4. The limit is `BODY_SIZE_LIMIT`, 8 MB in the image. The same name replaces the file, except while it is on a scheduled post: then a different file answers 409, so give it a new name. A post takes up to 10 files (Instagram's limit; X takes 4 pictures). Files live in `media/` beside the database and are served to the signed-in phone only.

Lists and the Roadmap card show light pictures instead of the full files. For the first file of a piece, also upload `thumb-<name>.webp` (240 × 200, the object without the headline) and `cover-<name>.webp` (1000 × 563), where `<name>` is the file name without its ending: `checkpoint-08.png` has `thumb-checkpoint-08.webp`. A video gets a frame from near its end. Without them a row shows the channel and the card has no picture. A picture you add in the app gets both by itself.

## Edits win

When Augusto edits a task in the app, later posts of the same id leave its text, meta, labels, day and guide steps alone. Everything else still lands: the tick (`force_status`), `archived: true`, `xp`, and the rest of `guide`. An edited piece is left alone as a whole. The ingest response names what it kept: `"kept": { "todos": ["cf-cal"], "pieces": [] }`. Read the row back first: `edited_at` is set and the words are the current ones. To write over an edit on purpose, because Augusto asked for it, send `replace_edit: true` on that one item. A task put away by hand also stays away until then.

## Pages to type

Augusto writes the journal by hand and photographs the page. `GET /api/v1/journal` with `todos:read` returns only the pages where typing was asked for, never the rest of the journal. The photo links work for an hour:

```json
{ "pages": [{ "id": 31, "day": "2026-12-29", "photos": ["https://pokedex.example/api/v1/media/journal-….jpg?until=…&sig=…"] }] }
```

Send the words back with `POST /api/v1/journal` and `ingest:write`: `{ "id": 31, "text": "What the page says" }`. Type what is written, in its own language, keep the line breaks between thoughts, and write `[?]` for a word that can't be read, up to 20,000 characters for all photos of the entry. A page that no longer waits (Augusto typed it, or took it out) answers 409. No push is sent.

## Notes to Claude

`GET /api/v1/notes` with `todos:read` returns what Augusto wrote, and marks it read, which the phone shows as "Read by Claude":

```json
{ "notes": [{ "id": 12, "from": "you", "about": { "kind": "todo", "id": "cf-cal", "title": "Do the thing" }, "text": "I do this by hand now.", "at": "2026-12-27T17:30:00-03:00", "read": false }] }
```

The answer also has `belt`: the card Baltha has (`rank`, 0 is the first white one), what the next one still asks for (`xp_left`, `posts_left`, `followers_left`), and `avatars`, how many looks are drawn. The next look is made when the next card is close (`posts_left` 3 or fewer and `xp_left` 180 or fewer), so the card and the Avatar are uncovered together. A `rank` of `avatars` or more means the card came first.

When `CLAUDE_WAKE_URL` and `CLAUDE_WAKE_TOKEN` are set, a note, a comment on a step, a journal page to type, a decision answer, the Sunday review or a new card calls that URL about 15 seconds after the last one. The call says only that something is new, never what was written: read `notes`, `todos` and `decisions/answers` for that. The values come from the API trigger of Claude's scheduled task (claude.ai/code/routines). An ingest that carries one note and no tasks or posts opens that note's task or post when the push is tapped.

Read them at the start of every update, change what they ask for, and answer with `notes` in the next ingest.

## What posts brought

`GET /api/v1/posts?since=2026-12-21` with `todos:read` lists everything posted from that day on (without `since`, the last 200), newest first. `brought` is `null` until Augusto logs it in the app, then `{ replies, convos, clients }` (`convos` is what the app calls chats: a real back and forth); it can change later, since clients come late. `counted` is what the app read by itself from the connected accounts (`{ replies, links: [{ platform, id, url, replies, likes, views }] }`, or `null`), and it can be there before `brought` is. `source` is `piece:<id>` for a Roadmap piece, else the Learn quest id.

```json
{ "posts": [{ "id": 41, "source": "piece:x-thread-1", "title": "…", "text": "…", "day": "2026-12-22", "brought": { "replies": 6, "convos": 2, "clients": 0 }, "note": "…", "logged_on": "2026-12-27", "counted": { "replies": 6, "links": [{ "platform": "x", "id": "19…", "url": "https://x.com/…", "replies": 6, "likes": 12, "views": 840 }] } }],
  "published": [{ "platform": "x", "id": "19…", "account": "@name", "url": "https://x.com/…", "text": "…", "kind": "video", "day": "2026-12-22", "replies": 6, "likes": 12, "views": 840, "times_usual": 2.1, "post": 41 }] }
```

`published` is every post on the connected accounts, also the ones made outside Pokedex. `kind` is `text`, `picture`, `video` or `carousel`. `likes` and `views` are `null` when the platform does not say. `times_usual` compares its views with the middle post of the same account, and is `null` below four posts and in a post's first two days. `post` is the `id` in `posts`, when it was logged.

### The Bank

The Bank (`/learn/bank`) is Augusto's own kitchen: raw ideas they just had, written or spoken, that become a post they film themselves. The pieces in a brief are the menu, and the Roadmap is where both are served. An idea goes back and forth, and Claude has two turns in it:

| `stage` | Whose turn | What happens |
| --- | --- | --- |
| `idea` | Claude | Turn it into a script and a caption, with a place and an action to film. With footage already there, only the words are missing |
| `film` | Augusto | They film it when they feel like it. Never push for it |
| `edit` | Claude | Edit the footage in `takes` and send the finished video |
| `ready` | Claude or Augusto | Give it a day on the Roadmap. An X post has only `idea` and `ready` |

The same answer has `bank`: every one that is not out and has no time yet, also with a day (`{ id, title, channel, stage, ready, kept_back, edited, written, post_on, idea: { text, audio }, heard, film, takes: [{ name, url }], posts }`), and `free_day`, the first day without a post. The links in `audio` and `takes` work for an hour. Look at it on every read, also when there are no new notes.

**Turn 1, `idea`.** Listen to `audio` first (transcribe in the language spoken) and send the words back in `heard`. Then send the script:

```json
{ "cook": [{ "id": "dish-…", "title": "Light first", "heard": "What the recording says",
  "posts": [{ "label": "Script", "text": "…" }, { "label": "Caption", "text": "…" }],
  "film": { "place": "By the kitchen window, morning light", "action": "Open the curtain while you say the first line", "camera": "Upright, you on the right third" } }] }
```

- Adapt it freely for marketing and reach: a strong first line, one idea, an end that makes people answer or send it on. Keep what they meant and the language they used. Never add a scene, a number or a quote they did not give, and promise no results.
- `place` and `action` are something they can do today, alone, with a phone. The action helps the idea; it is not decoration.
- A video needs a `Script` and a `Caption` part. An X post is one or more parts without a label.
- Words they changed (`edited: true`) stay theirs: `posts` is refused and the id comes back in `kept.cook`, while `film`, `heard` and `video` still land. `replace_edit: true` only when they asked for it in a note.

**Turn 2, `edit`.** When `written` is false they filmed before the script: send `posts` (and `heard`) with the video, from what they say in it. Download every take and edit it as the `talking-videos` skill says (repository `visual-identity`): the smallest cuts, clean sound, one grade, and the drawings on the open side like a white board. Check the sound and look at the frames before sending. Upload the video under a new name that starts with `cut-`, in chunks when it is over 8 MB: `PUT /api/v1/media/cut-<name>.mp4?offset=0&size=<all bytes>`, up to 8 MB each, where the answer's `size` is the next `offset`. A 409 after the last chunk means it is in. Upload `thumb-cut-<name>.webp` and `cover-cut-<name>.webp` too. 300 MB is the most Instagram takes. Then send it, in the same ingest as its day:

```json
{ "cook": [{ "id": "dish-…", "video": "cut-light-first.mp4", "from": ["raw-….mov"] }], "serve": [{ "id": "dish-…", "post_on": "2027-01-03" }] }
```

`from` names every take you looked at, used or not. Without it the video is refused, because a take that arrived meanwhile would be missed. A new `cut-` takes the place of the last one, also on one that is `ready`, when they ask for a change in a note. When Augusto put a video on the post as it is, that one stays and the id comes back in `kept.cook`. The cut comes from what was really said, so correct the caption when it changed.

**The day, `ready`.**

- `kept_back` means Augusto took it back to the Bank. Leave it there; they serve it themselves.
- Serve the others, one a day. Something about this week goes on `free_day`; anything else goes where it fits the posts around it. Say in a note about the piece why that day.
- Nothing goes out until they send it or give it a time. A post that has a day already keeps it, and a day that is over is refused; both come back in `kept.serve`. Never send one of these in `pieces`: it is refused.

### Claude's reading

The Reach page (`/reach`) shows Claude's reading of all of it: the newest note whose id starts with `reading-`, such as `reading-2026-12-28`. Send one with the Sunday answer, and when something clearly changed, not every day. Keep it to two to four plain sentences: what worked and why, what did not, and the one thing to do next. Name posts by their first words, and only claim what the numbers show.

The Sunday review (`/learn/review`) ends with a note to Claude that starts `Sunday review, next week:`. Answer it by reading the week's posts here, keeping the formats and topics that brought conversations and clients, and sending next week's pieces in the next ingest.

## Dates and lost days

Home opens on the item scheduled for today: a dated to-do or a week shot, with its guide. One tap opens that item's script. If nothing is scheduled today, Home shows the next upcoming item.

If a dated to-do or a week shot is still not done when that day ends in America/Sao_Paulo, the phone slides the remaining undone items onto the next free days, in order, starting today. A free day does not already hold a done item. Done items stay on their dates. `done` and `done_at` are never changed by the slide, and nothing is dropped. The new day is stored per item as an override. The slide runs once per calendar day, and again after an ingest so a newly posted overdue plan still slides. Running it twice does not slide a second time.

### Posting without undoing a slide

Omit `date` on routine posts. That is the safe choice. The plan date and the override both stay, for week shots and for to-dos.

- Week shots still take their plan date from the id prefix when `date` is omitted (`2026-11-23-origin` is 23 Nov 2026). Re-post the same ids. `week.items` replaces the list, so an id you leave out drops off the current list.
- A to-do is on the calendar when you send `date`, or when its id has the same `YYYY-MM-DD` prefix. Omit `date` on later posts. A to-do you leave out of `items` stays as it is. It is not removed.
- Sending `date` equal to the plan date already stored keeps the override. Sending a different `date` is a new plan for that one item: the override is cleared and that date becomes the plan date. Do that only when you mean to place the item on a new day.
- Do not send `null`, and do not change an id to move a day. A new id is a new item. Its tick and override are not copied.
- Do not send `done` unless you also send `force_status: true` and you mean to set the tick. A slide never resets a tick, and a later post must not either. Omit `done` and `force_status`.
- Omit `guide` to leave the guide, checklist ticks, and step comments. Comments are stored by step index (`0` is the first step), not inside the guide JSON.

`GET /api/v1/todos` without `since` is how you read the day the phone is using. `date` on a to-do or week row is that day, or `null` when the item is not scheduled. A slide does not change `done_at`, so a `since` poll will not report it.

`guide` is optional on a to-do or a week item. The phone renders only the fields you send.

| Field | Use |
| --- | --- |
| `summary`, `why` | Short prose on the task |
| `duration` | A label such as `20 min` |
| `steps[]` | `{ title, detail }` |
| `script` | The words he reads or films. The phone gives this a large scrolling view |
| `cut[]` | `{ title, detail }` for the edit: timestamps, b-roll, captions, the cover frame |
| `tools[]` | `{ name, url, note }`. `url` is optional and must be `http` or `https` |
| `links[]` | `{ label, url }`, `http` or `https` |
| `checklist[]` | `{ id, text, done, force_status }`. Sub-steps he can tick. Ticks survive a later post unless `force_status` |
| `plan_ref` | A phase id or a milestone id from `plan` |

`plan.phases[]` is `{ id, title, detail, order, milestones }`. Each milestone is `{ id, title, detail, due }`. `due` is its deadline, `YYYY-MM-DD`; leave it out and the milestone keeps the one it had. A deadline Augusto set in the app wins, and a reached checkpoint stays reached, as long as the milestone keeps its id. `GET /api/v1/todos` returns them all as `checkpoints[]`: `{ id, phase_id, title, due, due_by_you, reached_on }`. `order` is an integer. The phone counts a task toward a milestone when `plan_ref` is that milestone, and also toward the milestone's phase. A `plan_ref` that is a phase id counts toward the phase only. Done means the task's own tick, not its checklist.

Study blocks:

| `kind` | Fields |
| --- | --- |
| `text` | `heading`, `text`, optional `lead` |
| `callout` | same |
| `equation` | `equation`, optional `text` |
| `steps` | `steps[]` of `{ title, detail }` |
| `diagram` | `diagram` with the same `nodes` / `edges` shape as the whiteboard |
| `rows` | `rows[]` of `{ lead, title, detail }` |
| `list` | `items` of strings |

Node `kind` of `terminal` is drawn as a filled box. Anything else is an outline. Unknown JSON fields are ignored.

A full example lives in [example-payload.json](example-payload.json).

`push` is optional. If it is missing, the notification title falls back to `title` or `Pokedex`, and the body to `A new brief is ready`. The notification opens Today when the post includes a decision or a lesson, otherwise Week, Only you, or Study. A pending decision is shown on Today. Decisions have no due date.

## Answers

Augusto answers on the phone. BALTHA reads them back:

```http
GET /api/v1/decisions/answers?since=2026-11-20T00:00:00-03:00
Authorization: Bearer <INGEST_TOKEN>
```

`since` is optional. Results are oldest first, up to `limit` (default 100, max 200).

```json
{
  "answers": [
    {
      "id": "dec-us-pricing-2026-11",
      "title": "Decide US website pricing",
      "action": "approved",
      "option": "Approve",
      "comment": "Keep US$5k–10k and sell Portal as founding-client early access.",
      "answered_at": "2026-11-20T10:15:00-03:00"
    }
  ]
}
```

`action` is `approved`, `rejected`, or `commented`. `option` is the label of that choice: `Approve`, `Reject`, or `Comment`. An answer stays in the list for any `since` before `answered_at`. The first time it is returned, `notified_back_at` is set. That does not hide it.

## To-do readback

The phone is where ticks change. Read them back with the same bearer token:

```http
GET /api/v1/todos?since=2026-11-20T00:00:00-03:00
Authorization: Bearer <INGEST_TOKEN>
```

`since` is optional. Without it, every current to-do, current week shot, and active checklist sub-step is returned, plus tasks Augusto put away, which carry `archived: true` and are not open work. With it, only rows whose tick last changed at or after that instant. A text-only re-post does not count as a change. Results are oldest change first. Add `put_away=1` to also get `put_away[]`, the last 200 tasks and shots no longer on screen: `{ id, kind, text, meta, done, guide, updated_at }`.

```json
{
  "items": [
    {
      "id": "cf-cal",
      "parent_id": null,
      "parent_kind": null,
      "kind": "todo",
      "done": true,
      "done_at": "2026-11-20T10:15:00-03:00",
      "date": null,
      "steps": [
        {
          "index": 1,
          "comment": "Proxy was still on.",
          "updated_at": "2026-11-20T10:16:00-03:00"
        }
      ]
    },
    {
      "id": "2026-11-23-origin",
      "parent_id": null,
      "parent_kind": null,
      "kind": "week",
      "done": false,
      "done_at": null,
      "date": "2026-11-24",
      "steps": []
    },
    {
      "id": "record",
      "parent_id": "cf-cal",
      "parent_kind": "todo",
      "kind": "checklist",
      "done": false,
      "done_at": null
    }
  ]
}
```

`kind` is `todo`, `week`, or `checklist`. `parent_id` and `parent_kind` are set for checklist rows and null otherwise. `parent_kind` is `todo` or `week`. `done_at` is an ISO-8601 timestamp in the server zone when the row is done, and null when it is not. Ticking sets it. Unticking clears it. A bad `since` is `400` with `invalid_since`. The token needs the `todos:read` scope, which the primary ingest token has.

To-do and week rows always include `date` and `steps`. Checklist rows do not. To-do rows also carry `text`, `meta`, `area`, `brand`, `channel`, `edited_at` (null until Augusto edits it) and `archived`.

| Field | Meaning |
| --- | --- |
| `date` | The day the phone is using, `YYYY-MM-DD`, after any slide. `null` when the item is not on the calendar. |
| `steps` | Comments Augusto typed on guide steps. Empty when he has not written one. |
| `steps[].index` | Zero-based index into that item's `guide.steps`. |
| `steps[].comment` | The comment text. |
| `steps[].updated_at` | When he last saved it, ISO-8601 in the server zone. |

A `since` that falls before a comment's `updated_at` includes that parent even if the tick did not change, with the current `done` and the current `steps`. Clearing a comment removes that step from the array.

If `DECISIONS_WEBHOOK_URL` is set, each answer is also POSTed as that same object (not wrapped in `answers`). Header:

```http
X-Pokedex-Signature: sha256=<hex HMAC-SHA256 of the raw body>
```

The HMAC key is `DECISIONS_WEBHOOK_SECRET`, or `INGEST_TOKEN` when the secret is unset. Failures retry three times and never block the phone. The GET endpoint remains the source of truth. `DECISION_WEBHOOK_URL` is accepted as an alias of the URL.

## Phase 2

Every row is scoped by `user_id`. API tokens live in `api_token` as scrypt hashes, with a prefix and scopes `ingest:write`, `decisions:read`, and `todos:read`. The env token is the primary token for Augusto. A later public version can mint more users and tokens and wrap `/api/v1` with an MCP server. v1 does not expose that UI.
