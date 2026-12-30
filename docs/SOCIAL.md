# Connected accounts

Pokedex talks to X, Instagram and YouTube directly. No other service sits in between.

| | Posts from the Roadmap | Reads your posts and their numbers | Cost |
| --- | --- | --- | --- |
| X | text, pictures, video, threads | once a day, posts of the last 8 days (90 the first time) | US$0.015 a post, US$0.20 with a link in it, US$0.001 per post read ([prices](https://docs.x.com/x-api/getting-started/pricing), December 2026) |
| Instagram | Reels, pictures, carousels | every 3 hours, last 50 posts (views are refreshed for 35 days, then kept) | free |
| YouTube | no, by hand | every 3 hours, last 50 videos | free |

YouTube uploads stay by hand because Google keeps every upload from an app it has not audited private.

Each platform needs its keys in Coolify (Pokedex, Environment Variables), then a redeploy. After that, everything happens in **Settings, Accounts**.

<a id="x"></a>
## X

1. Sign in at [console.x.com](https://console.x.com) with the account you post from. The app must belong to that account: X gives the cheap read price only to an app's owner.
2. Create an app and add credits. US$5 is plenty to start. Set a spending limit there too.
3. In the app's **User authentication settings**: permissions **Read and write**, type **Web App**, callback `https://pokedex.folderr.co/api/v1/social/x/callback`, website `https://pokedex.folderr.co`.
4. Copy the OAuth 2.0 **Client ID** and **Client Secret** into `X_CLIENT_ID` and `X_CLIENT_SECRET`.
5. In Pokedex: **Connect X**.

A second X account works too, but its reads cost US$0.005 a post, as the app is not its own.

A bare name such as `untitledfolderr.co` counts as a link, for the price and for the 280. Since February 2026 X lets apps reply only to people who mentioned them. Threads, which are replies to yourself, are reported to still work; if X refuses one, the first post stays out, and Pokedex says how many went out.

<a id="instagram"></a>
## Instagram

Pokedex uses Meta's Unified Login, the only Instagram sign-in that new apps can set up.

1. Each profile must be public and a **Business** or **Creator** account (Instagram app, Settings, Account type and tools).
2. At [developers.facebook.com](https://developers.facebook.com/apps) create an app with the use case **Manage messaging & content on Instagram** (under Content management). Give it a **business portfolio**: without one, the setup tab does not show.
3. Open **Use cases**, **Customize**, **API setup with Unified login**. If you are asked to choose, take this one. Your app keeps the one you pick.
4. Under **Configure your app**: **Create new configuration**, then **Edit permissions**. Keep `instagram_basic`, `instagram_manage_messages` (Meta requires it, Pokedex does not use it) and `instagram_content_publish`, and add `instagram_manage_insights`, which is only for views. You can take the ads ones off. Look at the token expiration in the preview: with "never" you do not have to sign in again, else Pokedex tells you when it ends.
5. Press **Use this configuration**, set the redirect to `https://pokedex.folderr.co/api/v1/social/instagram/callback`, and save.
6. Copy the **Login URL**. The number after `config_id=` goes into `META_CONFIG_ID`.
7. In **App settings**, **Basic**, copy the **App ID** and **App secret** into `META_APP_ID` and `META_APP_SECRET`. Not the Instagram app ID and secret.
8. In [Meta Business settings](https://business.facebook.com/settings), under **Accounts**, **Instagram accounts**, check that every profile is in the same business portfolio, and add the ones that are not.
9. In Pokedex: **Connect Instagram**. Sign in with the **Facebook account that created the app**, as without App Review only people with a role on the app can connect. Tick every profile: one sign-in covers them all. When you add one later, tick the others again too.

If a profile is missing on Meta's screen, it is a personal account or it belongs to another business portfolio.

<a id="youtube"></a>
## YouTube

1. In [Google Cloud](https://console.cloud.google.com/apis/library/youtube.googleapis.com) turn on **YouTube Data API v3**.
2. Under Credentials, create an **API key** and restrict it to that API. Comment counts are public, so there is no sign-in.
3. Put it in `YOUTUBE_API_KEY`, and your channel's name, such as `@name`, in `YOUTUBE_CHANNEL`.

## How posting works

- A Roadmap piece for X or Instagram gets a **Post to …** button. It asks once, with the account, what goes out and the price.
- An Instagram piece posts its **Caption** part with the files you added. Pictures on a script or shot list stay out of it. Add the finished video or pictures on the piece first (MP4, MOV, JPG or PNG, up to 300 MB each). PNG is turned into JPEG on the way, as Instagram takes nothing else.
- Sending runs on the server, so you can close the app. If something goes wrong you get a push.
- A post is never sent twice on purpose. When a platform refuses, the next try goes on after the last post that went out. When it gives no answer, or Pokedex restarts in the middle, the piece is locked and the next try first looks at your profile, a minute later at the earliest.
- While a piece is going out, may be out, or is half out, a new brief leaves it alone and lists it under `kept`.
- Posted pieces land in Posted, pay their XP and are counted from then on.

## How counting works

- A post is found by its text (the title, on YouTube), or by its link if you paste it in Posted.
- On X, the posts you hung under your own post do not count. On Instagram and YouTube, your own answers do, as the platforms do not tell them apart.
- Counting never logs a post for you, as logging pays XP. It fills in Replies and keeps it up to date after you logged. A higher number you typed stays.

## Your posts

**Posts, Posted** shows every post on your connected accounts the way a profile does: picture, views, likes and replies. Posts made outside Pokedex are there too. On top is Claude's reading, and what the numbers say by themselves. Below is your log, where you say what each post brought. "2.1× usual" compares a post's views with the middle post of the same account, from four posts on, once a post is two days old.

Pictures are copied to Pokedex in a small size, as the platforms' addresses expire. A post you delete there disappears here at the next read (on X only when it is from the last 8 days), and disconnecting an account removes its posts from this page.

## Keys

Sign-ins are encrypted in the database with a key made from `SESSION_SECRET`. Changing that secret means signing in again. They are left out of the export, and "Delete everything" removes them. Instagram fetches files through a link that is signed for one file and one hour.

`npm run test:social` runs all of this against stand-ins on your own machine.
