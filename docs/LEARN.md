# Learn (Pokedex v2)

Pokedex v2 adds a Duolingo-style course as the first tab. It teaches what the biggest creators in Brazil and the US do, then rebuilds it for the two brands:

- **Lab · Be Yourself**: Escape Television and @augustoschndr (Signal Blue cobalt).
- **Package · Build Your Business**: untitledfolderr.co (purple).

The course lives in `src/lib/learn/course.ts`: 4 sections, 9 units, 22 lessons. Lesson ids are stored as progress, so keep them stable when you edit. `scripts/learn.test.ts` checks the content shape.

| Section | What it teaches |
| --- | --- |
| Study the greats | Five kinds of creator (spectacle, operators, creative educators, storytellers, builders in public), who earns, Brazilian cortes and Stories, the seven shared habits, hooks, retention, packaging, and audits of named pieces |
| Lab | Your mix (builder in public + educator + story), four pillars, three repeating shows |
| Package | Talk to the buyer, proof formats (Folder reveal, Raio-X, Corretor faça isso), post → DM → call → proposal |
| Your story and 12 weeks | Six story chapters, the weekly rhythm, four phases from Dec 21 2026 to the March 2027 checkpoint, three numbers to track |

Step kinds: `learn`, `choice`, `match`, `order`, `write` (shows a model answer, not graded) and `mission` (a real task).

XP is 10 per lesson plus 2 per graded step right first time. The server computes it from the count the phone sends, capped by the lesson. Progress is the `lesson_done` table, one row per lesson per day, so the streak counts real days. Export and delete-all include it.

## Design

The look follows the app (cream, Bricolage + Instrument Sans) with Duolingo mechanics taken from the Refero Styles Duolingo DESIGN.md: pressable buttons with a solid darker bottom edge instead of shadows, one radius, flat colour. Tones come from the brand kits: study = ink, Lab = cobalt `#2443c9`, Package = purple `#7931ff`, story = Signal red `#d9382a`.

## Sources (December 2026)

- Forbes Top Creators 2026 (US), via [Forbes Middle East](https://forbesmiddleeast.com/consumer/social-media-influencers/forbes-top-creators-2026) and [The Creator Economy analysis](https://thecreatoreconomy.com/post/forbes-top-creators-2026-list-analysis)
- [Forbes Brasil Top Creators 2026](https://forbes.com.br/listas/2026/03/forbes-top-creators-quem-sao-os-10-escolhidos-de-2026/)
- [Klint: 33 maiores influenciadores do Brasil (out. 2026)](https://tryklint.ai/pt/influencers/no/brasil)
- [Favikon: top business influencers in Brazil](https://www.favikon.com/pt/blog/top-business-influencers-brazil)
- [YouTube Recap 2026, Brazil](https://www.jwave.com.br/2026/12/youtube-recap-2026-confira-os-criadores-musicas-e-assuntos-que-marcaram-o-ano-no-brasil/)
- [Refero Styles: Duolingo](https://styles.refero.design/style/95b472c5-fc07-46a8-a11f-c5432e290fcd)

Audits of single pieces (MrBeast Squid Game, Mark Rober glitter bomb, Hormozi, Bartlett, Codie Sanchez, Chris Do, Pieter Levels, the Brazilian creators) are written from public knowledge of those works, not from view-count data.
