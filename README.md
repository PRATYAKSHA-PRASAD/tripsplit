# TripSplit

### Plan together. Travel together. Settle fairly.

A collaborative trip planning and expense management application that brings shared itineraries, group expenses, budget tracking and payment settlements into a single workspace.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Visit_TripSplit-2EA44F?style=for-the-badge)](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-F38020?style=flat-square&logo=cloudflare&logoColor=white)

![TripSplit Homepage](screenshots/home.png)

## Overview

Managing a group trip often involves scattered messages, complicated spreadsheets and confusion over who owes whom.

TripSplit simplifies this process by allowing travelers to collaboratively plan routes, record shared expenses, monitor individual balances and calculate final settlements.

The application also accounts for travelers joining late or leaving early, ensuring that expenses are distributed among the appropriate participants.

## Features

### Trip Management

- Create trips with custom dates and base currencies.
- Invite travelers through shareable links or invitation codes.
- Manage administrator and member permissions.
- Record individual arrival and departure times.
- Maintain a browser-local history of joined trips.

### Itinerary Planning

- Create and organize multi-destination travel routes.
- Insert, rename, reorder and remove destinations.
- Select transportation modes for individual travel legs.
- Estimate travel distances and transportation costs.
- Track arrival times, departure times and stay durations.

### Expense Management

- Record fixed and incidental expenses.
- Select individual payers and participating members.
- Split expenses equally or assign exact contributions.
- Preview expense allocations before saving.
- Account for late arrivals and early departures.

### Budget and Settlement

- Set and monitor a group budget.
- Track estimated and actual expenses separately.
- View individual contributions and outstanding balances.
- Calculate settlement payments.
- Generate category-wise and daily spending charts.
- Export settlement reports in CSV format.

### Collaboration

- Automatic synchronization between active trip members.
- Revision-based conflict detection.
- Protection against silent overwriting of concurrent updates.
- Individual traveler invitations.

## Application Preview

| Route Planning | Expense Settlement |
|:---:|:---:|
| [![Route Planning](screenshots/route.png)](screenshots/route.png) | [![Settlement Dashboard](screenshots/settlement.png)](screenshots/settlement.png) |

Select an image to view it at full resolution.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js |
| Database | SQLite |
| Cloud Deployment Support | Cloudflare Workers, D1 |
| Containerization | Docker |
| Testing | Node.js Test Runner |
| Version Control | Git and GitHub |

## How It Works

1. **Create a trip** — Enter the trip details, dates, currency and budget.
2. **Invite travelers** — Share an invitation link or code with the group.
3. **Plan the route** — Add destinations, transportation modes and estimated costs.
4. **Record expenses** — Select the payer, participants and splitting method.
5. **Track balances** — Monitor contributions and outstanding amounts throughout the trip.
6. **Close the trip** — Generate the final settlement and export the report.

## Technical Implementation

### Expense Allocation

All monetary values are stored as integers in the smallest unit of the selected currency to avoid floating-point rounding errors.

For equal splits, remaining units are distributed individually among participants. Exact splits are validated to ensure that the assigned shares match the total expense.

### Participation-Based Expense Splitting

Traveler eligibility is determined using the recorded joining and departure timestamps.

- Travelers joining late are excluded by default from earlier expenses.
- Travelers leaving early are excluded by default from subsequent expenses.
- Administrators can manually override eligibility when necessary.
- Existing expense allocations are preserved when departure details change.

### Settlement Algorithm

Each traveler's net balance is calculated as:

```text
Net Balance = Total Amount Paid − Individual Expense Share
```

| Balance | Interpretation |
|---|---|
| Positive | Amount to receive |
| Negative | Amount to pay |
| Zero | Fully settled |

For up to 16 travelers with non-zero balances, the settlement algorithm identifies the maximum number of disjoint zero-sum groups to minimize the number of payment transactions.

For larger groups, a direct debtor-creditor matching approach is used to settle outstanding balances without guaranteeing the minimum transaction count.

### Data Synchronization

The application uses revision-based updates to detect conflicting modifications.

Active trip sessions periodically check for updates approximately every four seconds while preserving in-progress edits.

### Data Persistence

Trip information is stored using SQLite for local execution. Cloudflare D1 is supported for cloud deployment.

Browser-stored access tokens maintain trip membership and administrative access.

## Project Structure

| File / Directory | Purpose |
|---|---|
| [`public/`](public/) | Frontend interface and static assets |
| [`screenshots/`](screenshots/) | Application previews |
| [`server.mjs`](server.mjs) | Local Node.js server |
| [`api.mjs`](api.mjs) | Application API |
| [`ledger.mjs`](ledger.mjs) | Expense allocation and settlement logic |
| [`ledger.test.mjs`](ledger.test.mjs) | Automated ledger tests |
| [`schema.sql`](schema.sql) | Database schema |
| [`worker.mjs`](worker.mjs) | Cloudflare Workers entry point |
| [`wrangler.toml`](wrangler.toml) | Cloudflare deployment configuration |
| [`Dockerfile`](Dockerfile) | Container configuration |
| [`package.json`](package.json) | Project metadata and scripts |

## Getting Started

### Prerequisites

- Node.js 24 or later
- Git
- A modern web browser

### 1. Clone the repository

```bash
git clone https://github.com/PRATYAKSHA-PRASAD/tripsplit.git
cd tripsplit
```

### 2. Start the application

```bash
node server.mjs
```

### 3. Access the Application

**Live Website**

[Launch TripSplit](https://tripsplit-group-trips.pratyakshaprasad7.chatgpt.site)

**Local Development**

After starting the server, open `http://localhost:3000` in your browser.

No additional dependency installation or external API keys are required for local execution.

## Testing

Run the automated test suite using:

```bash
node --test
```

To manually test collaboration, create a trip and open its invitation link in a separate browser session or private window.

## Environment Configuration

| Variable | Default Value | Description |
|---|---|---|
| `PORT` | `3000` | HTTP server port |
| `DATA_FILE` | `data/tripsplit.sqlite` | SQLite database location |

## Deployment

TripSplit supports multiple deployment options.

- **Node.js and SQLite** — Local execution or server hosting with persistent storage.
- **Cloudflare Workers and D1** — Serverless application hosting.
- **Docker** — Containerized deployment.

### Cloudflare Workers

Authenticate and create a D1 database.

```bash
npx wrangler@latest login
npx wrangler@latest d1 create tripsplit
```

Update `database_id` in `wrangler.toml` with the generated database ID, keeping the binding name `DB`.

Initialize the database and deploy.

```bash
npx wrangler@latest d1 execute tripsplit --remote --file=schema.sql
npx wrangler@latest deploy
```

## Try the Demo

Select **Try the Rajasthan Demo** on the homepage to explore a preconfigured trip containing:

- 4 travelers
- 5 destinations
- 3 recorded expenses
- A sample itinerary and settlement workflow

Each demo creates a separate copy of the sample trip.

## Limitations

- Clearing browser storage removes locally stored access credentials.
- Automatic synchronization uses periodic polling.
- Minimum-transaction settlement is guaranteed for up to 16 non-zero balances.
- Travel cost estimates are maintained separately from actual expenses.

## Project Background

TripSplit was developed for **PromptWars**, a solo AI-assisted application development challenge.

The application was generated using OpenAI Codex through iterative prompting, following the competition's prompt-based development requirements.

## Author

**Pratyaksha Prasad**  
Indian Institute of Technology Patna

[GitHub](https://github.com/PRATYAKSHA-PRASAD) · [LinkedIn](https://www.linkedin.com/in/pratyaksha-prasad-9a1449316/)
