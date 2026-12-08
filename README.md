# TripSplit

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

[Open the live TripSplit demo](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

Deploy TripSplit on your Cloudflare Workers account to create a public submission URL.

Deploy TripSplit on your Cloudflare Workers account to create a public submission URL.

Deploy TripSplit on your Cloudflare Workers account to create a public submission URL.

Deploy TripSplit on your Cloudflare Workers account to create a public submission URL.

Deploy TripSplit on your Cloudflare Workers account to create a public submission URL.

TripSplit gives a travel group one shared itinerary, expense ledger and settlement. Create a trip or choose **Try the Rajasthan demo** to get a private copy of the sample with four travelers, five stops and three expenses.

## Run locally

Install Node.js 24 or newer. Open a terminal in this folder and run:

```sh
node --test
node server.mjs
```

Open [localhost:3000](http://localhost:3000). No dependency install or API keys are required. To test collaboration on one computer, copy the invite URL and open it in a private browser window.

Node.js serves plain HTML, CSS and JavaScript over HTTP. SQLite stores trips on disk using the built-in Node SQLite module. The same API also supports Cloudflare Workers with D1. Each trip update compares revisions so overlapping writes cannot silently replace one another. Open trip views check for shared updates about every four seconds. TripSplit preserves in-progress edits and signals when updates are ready. **Refresh trip** fetches the latest saved state on demand.

## Features

- Create a trip with dates and a base currency. Invite members with a link or code. The admin can edit settings, record a departure time or close the trip.
- Insert, rename, reorder and remove stops. Each outgoing leg has its own travel mode and optional approximate distance and group cost. Distance-based suggestions offer options to compare. Add arrival and departure times and notes. The itinerary calculates the stay duration when both times are present.
- Set an approximate group budget. The dashboard displays travel estimates and recorded expenses separately. Estimates never affect shares or settlement.
- Record fixed and incidental expenses, choose the payer and participants, then split equally or enter exact shares.
- View running balances. Closing freezes the ledger and displays total cost, individual contributions and shares, category and daily charts, and settlement payments.
- Extras include rotating trip photography with pause and manual controls, personal traveler invitations, automatic sync, browser Back and Forward support, a seeded Rajasthan demo, live split previews, expandable itemized shares, CSV settlement export and a browser-local list of joined trips.

## Rulebook walkthrough

| Requirement | Where to try it |
| --- | --- |
| Shared trip and separate roles | Open the demo as admin. Copy the invite into a second browser session and join as a member. The People tab displays both roles. Admins can also use Add traveler and send a one-use personal invitation. |
| Departures and automatic sync | In People, an admin selects Manage departure and saves the route stop and time. The second session receives the change automatically. The member is excluded by default for expenses dated at or after departure. |
| Multiple stops and travel modes | In Route, use Insert after, Move up, Move down, and Remove. Each adjacent leg has its own choice of car/cab, bus, train, flight, bike/two-wheeler, or walking. |
| Equal, exact, and fixed costs | Use Expenses. Choose the payer and participants, then enter equal or exact shares. Use the fixed-cost checkbox for deposits or bookings. The split preview and ledger show allocations. |
| Late joiners and overrides | Set a historical expense date. Only eligible people are selected. An admin can enable and explicitly select an out-of-window traveler. |
| Running and final balances | Open Balances during the trip. When finished, the admin closes it in People to reveal the spending charts, settlement payments, and CSV export. |
| Extra planning features | Add a group budget, enter per-leg cost estimates, and compare travel modes based on entered distance. Record expenses separately to affect settlement. |

## Participation and settlement

A traveler is included by default when the expense timestamp is on or after their recorded join time and before their recorded departure. The admin can enable an override and manually select an otherwise ineligible participant. Changing a departure date updates eligibility for new entries while keeping the recorded shares of existing expenses.

Amounts are integers in the currency's minor unit. Equal splits distribute leftover units one at a time in member order. Exact shares must add up to the total. Each person's balance is the amount paid minus their share of costs.

Settlement cancels circular obligations through net balances. For up to 16 travelers with nonzero balances, the algorithm finds the largest possible number of disjoint groups with zero net balance. Settling within these groups gives the minimum possible payment count. For larger sets it matches debtors and creditors directly, clearing all debts without a guarantee of the minimum transaction count.

Trip membership uses a browser-stored access token. Clearing site storage removes that browser's credentials, including admin access. The invite code allows new members to join while the trip is open. Share it with the group.

## Environment

| Variable | Local default | Use |
| --- | --- | --- |
| PORT | 3000 | HTTP listener port |
| DATA_FILE | data/tripsplit.sqlite | SQLite file on a writable persistent volume |

To load a local env file explicitly, copy .env.example to .env and run `node --env-file=.env server.mjs`.

## Publish and submit

1. PromptWars is a solo, AI-prompted build challenge. The event announcement requires building through AI prompts and prohibits handwritten code. TripSplit was generated with Codex from the participant's prompt and uses Node.js and SQLite.
2. Create a public GitHub repository and upload the **contents of this folder** to the repository root, including this README, screenshots and Dockerfile. The database files stay local.
3. Use the Cloudflare Workers steps below to deploy under your account. If using Render instead, create a **Web Service** from the GitHub repository and select **Docker**. Use a plan that supports a persistent disk. Mount it at `/data`, set `DATA_FILE=/data/tripsplit.sqlite`, and set the health check path to `/health`. Deploy. [Docker setup](https://render.com/docs/docker) · [Persistent disks](https://render.com/docs/disks)
4. Open the HTTPS URL in a private window. Verify the homepage, the demo, the invite and join flow in a separate session, and the final report. Add your deployed URL near the top of this README.
5. Submit the public website URL and the GitHub repository URL through the event's submission portal. The event announcement lists registration by **8 December, 12:00 PM IST** and submissions from **12:00 PM to 6:00 PM IST** that day. [Hack2Skill event page](https://hack2skill.com/event/promptwars-x-codersofiitp) The PDF leaves the evaluation end date as a placeholder. Confirm the date with the organizers and keep the site available until then. Include the captioned walkthrough supplied separately as TripSplit-Final-Demo.mp4.

### Demo walkthrough

Open the Rajasthan demo, show the five-stop route and its travel modes, invite a new member in another browser session, then add a backdated expense and point out the eligibility rules. Close the trip and show the spending charts and settlement payments.

## Deploy with Cloudflare Workers and D1

### Browser setup

1. Sign in to [Cloudflare](https://dash.cloudflare.com/) and open **Storage & databases → D1**. Create a database named `tripsplit` and copy its database ID.
2. Open that database's SQL console and execute the contents of `schema.sql` from this repository.
3. Replace `REPLACE_WITH_D1_DATABASE_ID` in `wrangler.toml` with the ID you copied. Keep the binding name `DB`. Commit the change to your public GitHub repository.
4. In **Workers & Pages**, create a Worker by connecting the GitHub repository. Use the repository root, leave the build command blank, and deploy with `npx wrangler deploy`. Complete any account prompt to enable your Workers subdomain.
5. Copy the `workers.dev` URL from the deployment. Open it in a private window and create a Rajasthan demo trip. Confirm a second browser can join and see the same trip.

[Cloudflare Git integration](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/) · [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/)

### Terminal setup

Use the included Worker, D1 schema, and Wrangler config if you want to host the app on your own Cloudflare account. D1 is available within Workers Free plan quotas.

```sh
npx wrangler@latest login
npx wrangler@latest d1 create tripsplit
```

If Wrangler offers to edit the config automatically, decline. Copy only the database ID into `database_id` in `wrangler.toml`. Keep the binding name `DB`.

```sh
npx wrangler@latest d1 execute tripsplit --remote --file=schema.sql
npx wrangler@latest deploy
```

Open the HTTPS URL printed by Wrangler. [Cloudflare D1 setup](https://developers.cloudflare.com/d1/get-started/) · [D1 usage limits and pricing](https://developers.cloudflare.com/d1/platform/pricing/)

## Screenshots

![TripSplit homepage](screenshots/home.png)

![Shared route](screenshots/route.png)

![Spending charts and settlement](screenshots/settlement.png)




## Design assets

The friends-trip cover was made with the built-in image generator. Prompt: “Photorealistic, beautiful wide editorial travel photo for a modern friends-trip planner cover. Three young adult Indian friends with small daypacks on the RIGHT THIRD, seen from behind on a safe scenic viewpoint, looking out over a misty green Western Ghats valley and a winding road at golden sunrise. Layers of lush mountain ridges, cinematic but natural warm light, inviting sense of friendship and travel, no fort, no architecture, no text or graphics. Left third mostly landscape and soft shadow so a website headline can be overlaid. Landscape 3:2 crop.”


The gallery also includes an earlier generated Rajasthan fort cover, a Goa coastal road, a Ladakh lake at dusk, Munnar tea gardens, a Sikkim ridge, Kerala backwaters, and a road in Kutch. All eight images were generated with the built-in image generator and are bundled locally.
