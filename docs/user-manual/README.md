# User manual of the phone app

How a person does each thing in the GameonSG app for Android and iPhone. The web app has its own manual in the backend repository.

## The parts

| Part | For |
|---|---|
| [Sign in and first use](app-sign-in.md) | Everyone |
| [Home and finding your way](app-home.md) | Everyone |
| [Games](app-games.md) | Players and organizers |
| [Invitations and answers](app-invitations.md) | Players, organizers, group owners and admins, the committee |
| [Groups](app-groups.md) | Group members, admins and owners |
| [Tournament teams](app-teams.md) | Captains and team players |
| [Tournaments](app-tournaments.md) | Players, captains, organizers and the committee |
| [Fees and payments](app-payments.md) | Players, organizers and the committee |
| [Notifications](app-notifications.md) | Everyone |
| [Profile and settings](app-profile.md) | Everyone |

## How to read it

- A name written in bold stands on the screen exactly so.
- A message of the app stands in quotes.
- "Who" says who can do it, "Where" says where it starts.
- Where Android and iPhone differ, the step says so. Without a word about it, both are the same.
- The line "Not confirmed on the screen." means that nobody has yet followed the page in an installed app. Remove it from a page after following it there.

## Who is who

| Word in the app | Meaning |
|---|---|
| Organizer | The person who created a game or a tournament; **Host** on the page of a game |
| Owner, Admin, Group member | The roles in a group |
| Captain, Team player | The roles in a tournament team |
| Committee member | One of the people who run a tournament together with the organizer |

## The words can be changed

A platform admin can change most words of the app in the admin console of the web app, under Labels. This manual uses the default words. If a button has another name on your phone, somebody has changed its label.

## For whoever changes the app

- The labels are in `src/labels/defaultLabels.ts` and `src/labels/fallbackLabels.ts`. The app reads newer words from the server (`GET /api/labels`) and uses these where the server has none.
- `__tests__/userManual.test.ts` reads every bold name in this folder and fails when it stands neither in the labels nor in the source of a screen (`src/`). Run it with `npx jest __tests__/userManual.test.ts`.
- A change of anything a person sees changes this manual in the same pull request.
- The addresses of the servers, and how the app is opened for this manual, are in `docs/ENVIRONMENTS.md`.
