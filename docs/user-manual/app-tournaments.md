# Tournaments

A tournament has an organizer, a committee of at least two people, and players or tournament teams. The committee publishes the fixtures and enters the scores. What goes live needs the yes of a second committee member. The app marks tournaments **WIP**: this part is still being built and may change.

The page of a tournament has the tabs **Overview**, **Participants**, **Fixtures**, **Standings**, **Results** and **Media**, and for the committee **Approvals**. Swipe the row of tabs to the side to see them all. A tab with a lock is not open yet; tap it to read when it opens.

## Find a tournament

> Not confirmed on the screen.

- Who: anyone who is signed in.
- Where: **Games** in the bottom bar, then **Tournaments**; or **Menu**, **Games**, **Tournaments**.

1. Tap **Mine**, **Open** or **All**, and a sport.
2. Tap **View tournament** on the card.

When it did not: "No tournaments here right now." Past tournaments show only when the second choice is **All** and not **Active**.

## Create a tournament

> Not confirmed on the screen.

- Who: anyone who is signed in. You become the organizer and count as one of the committee.
- Where: **Create**, **Create Game**, **Tournament**.

1. **Tournament basics**: type the **Tournament name**. **Change sport** changes the sport. **Banner** and **Logo** are optional.
2. "Who plays?": tap **Individual** or **Tournament team**. Set **Maximum participants**, 6 to 128, and for teams **Players per tournament team**.
3. **When and where**: set **Starts** and **Ends**, and choose the venue. On an iPhone, turn the wheel and tap **Done**. On Android, confirm the date first and then the time.
4. **Registration dates**: set the two dates of the table below, and a fee if you want one.
5. "Who can see it?": tap **Open** or **Private**. **Invite groups** invites groups at once.
6. **Committee**: tap **Add committee member**, search a person, tap the plus and the button at the bottom. **Remarks** is a text for the players.
7. **Review**: **Edit** beside a line leads back to it. Tap **Create tournament**.

| Date | Meaning |
|---|---|
| **Self-registration closes (soft block)** | After this only the committee can add players |
| **Roster frozen (hard block)** | After this the list of players is fixed and the committee prepares the fixtures |

When it worked: the page says that the tournament is live, and **What happens next** lists the next dates. Tap **Open tournament**. The people you named get an invitation to the committee.

When it did not:

- "Enter a name for the tournament.", "Choose a venue." or "Choose a date and time."
- "The end must be after the start, and the start must be in the future."
- "Must be on or before the roster freeze."
- **Not met** beside a rule for the dates. Change the date the rule names.
- "A tournament needs at least 2 committee members. Add one more to continue."
- "Could not create the tournament. Check your connection and retry."

**Close** asks "Discard this tournament?" **Keep editing** goes back, **Discard** throws everything away.

## Accept a place on the committee

> Not confirmed on the screen.

- Who: the person the organizer named.
- Where: the page of the tournament.

1. Read what a committee member does.
2. Tap **Accept and join committee**, or **Decline** on the same card.

When it worked: the card goes, and your name stands under **Committee**. Until two members are active, no fixtures can be published.

When it did not:

- "This committee invitation is no longer open."
- "You are already on this committee."
- "Could not send your answer. Please try again."

## Register as a player

> Not confirmed on the screen.

- Who: any player who can see the tournament, until registration closes. The organizer may register too.
- Where: the page of the tournament.

1. Tap **Register**.
2. Read the entry and the fee, and tap **Confirm**.
3. With a fee, note the number to pay to: see [Payments](app-payments.md#pay-for-a-game-or-a-tournament). Tap **Done**.

When it worked: **You're registered** stands at the top of the page.

When it did not, the page says "Could not register" and why:

- "Set your skill level for this sport before you register." Tap **Set skill level**, choose a level, tap **Done**, and register again.
- "This tournament is full." or "Registration is closed for this tournament."
- "You need an invitation to register for this tournament."

## Register a tournament team

> Not confirmed on the screen.

- Who: a player of a team of that sport.
- Where: the page of a tournament for teams.

1. Tap **Register**.
2. Tap **Choose your tournament team** and choose it.
3. Tap **Confirm**, then **Done**.

When it worked: "You're registered", for the whole team. The team stands on **Participants**. The page itself goes on showing **Register**; you need not register again. To take the team out, ask the committee.

When it did not:

- "Create a tournament team first". Tap **Create tournament team**, or **Not now**.
- The team has too many or too few players: change its players and register again.
- "This tournament team plays a different sport. Choose a tournament team for this sport."

## Withdraw

> Not confirmed on the screen.

- Who: a registered player, until registration closes.
- Where: the page of the tournament, **Overview**.

1. Tap **Decline**. The app does not ask again.

When it worked: **Register** is back at the top of the page.

When it did not:

- "The organizer has switched off withdrawals for this tournament." or "Registration has closed, so you can no longer withdraw." Ask the committee.
- "Could not withdraw from this tournament. Please try again."

## Add and remove players

> Not confirmed on the screen.

- Who: the committee, until the roster is frozen.
- Where: the page of the tournament, **Participants**.

1. To add a player, tap **Register a player**, search the name and tap the plus. In a tournament for teams, the button adds a tournament team.
2. To remove one, tap the three dots beside the name, then **Remove from tournament** or **Remove tournament team**, and **Yes**.
3. In **Points**, type how strong a player is. The draw uses it. The points lock when the first draft is generated.

When it worked: **Registered** beside the player, or the line is gone. The person is told.

When it did not:

- "Set your skill level for this sport before you register." The player has to set it first.
- "Points cannot be negative.", "Enter points as a number." or "Points are locked because the fixtures are already generated."
- "Fixtures have already been generated. Adding or removing an entry resets them, and the committee will have to generate them again." Go on only if you want that.

Payments stand in the same list: see [Mark who has paid in a tournament](app-payments.md#mark-who-has-paid-in-a-tournament).

## Change a tournament

> Not confirmed on the screen.

- Who: the organizer.
- Where: the page of the tournament, **Overview**, **Edit Tournament**.

1. Change the name, the remarks, the sport, who plays, the maximum, the dates or the venue. **Registration Closes At** and **Registration hard block** are the soft and the hard block.
2. Turn off **Registered players can withdraw until registration closes** to stop players withdrawing by themselves.
3. Tap **Save**.

**Add banner** on the **Overview** sets the picture.

When it worked: "Tournament updated successfully!" The players are told about new dates or a new venue. When fixtures existed, "Saved. The fixtures were reset: generate them again."

When it did not:

- "Dates you change must be in the future."
- "Sport and who plays are locked once the first player registers."
- "A result has been recorded, so the dates and venue can no longer be changed."
- "Failed to update tournament."

## Prepare and publish the fixtures

> Not confirmed on the screen.

- Who: one committee member prepares, another approves.
- Where: the page of the tournament, **Fixtures**, once registration is closed.

1. Check the points under "1. Points". They are typed on **Participants**.
2. Under "2. Groups and qualifiers", choose the **Number of groups** and **Qualifiers from each group**.
3. Tap **Generate draft**. The draft shows the groups and how many matches there are. Players cannot see it.
4. **Shuffle again** shows another balanced draw. **Generate a new draft** starts over.
5. Tap **Submit for approval**, and again to confirm.
6. The other committee member opens **Approvals**, taps **Review and approve**, reads the matches and taps **Approve and publish**, or **Reject**.

When it worked: after step 5, "A publication request for this draft is waiting for approval. See Approvals." After step 6, "Approved. The change has been applied." Now everyone sees **Fixtures** and **Standings**.

When it did not:

- "Group options are not available yet. Registration must be closed, with enough entries."
- "Generating is unavailable until the payment totals can be read. Try again."
- "There is no other balanced draw to show, or the draft can no longer be shuffled."
- "You submitted this request, so another committee member has to decide on it."

## Enter a score

> Not confirmed on the screen.

- Who: any committee member.
- Where: the page of the tournament, **Fixtures**.

1. Tap **Enter score** on the match.
2. Type the points of each set. One set is enough; three is the most.
3. Under **Result type**, leave **Completed**, or choose **Walkover** when one side did not come, or **Retired** when one side stopped. Then choose the **Winner**.
4. Tap **Save score**.

When it worked: "Score saved." The standings and the knockout matches fill by themselves, and both sides are told.

When it did not:

- "The sets and the points are level. Add another set."
- "Could not save the score. Please try again."

## Correct a score

> Not confirmed on the screen.

- Who: any committee member, until the next round has started.
- Where: the page of the tournament, **Fixtures**, **Edit score**.

1. Change the points. **What will change** lists what follows from it.
2. Type the **Reason for the correction**.
3. Tap **Save changes**.
4. If the winner changes, another committee member opens **Approvals** and taps **Approve** or **Reject**.

When it worked: "Score saved.", or "Sent to another committee member for approval."

When it did not:

- "Give a reason for the correction."
- "Clear the later results that depend on this match first."
- "The tournament is closed out, so results can no longer be changed."

## Enter many scores with a file

> Not confirmed on the screen.

- Who: any committee member.
- Where: the page of the tournament, the end of **Fixtures**.

1. Tap **Download scoring workbook**. Android: choose where to save the file. iPhone: the phone shows what you can do with the file; save it to Files or open it in an app.
2. Type the scores in the file, for example in Excel, and save it.
3. Tap **Results file (.xlsx)** and choose the file.
4. Tap **Upload results**.

When it worked: a message says how many results were posted, corrected and unchanged.

When it did not:

- "The file could not be downloaded."
- A list of rows with what is wrong in each. Correct them in the file and upload it again. A changed winner cannot come from the file: use **Edit score**.

## Decide on a request

> Not confirmed on the screen.

- Who: a committee member other than the one who asked.
- Where: the page of the tournament, **Approvals**.

1. Read the request under **Needs your review**.
2. Tap **Approve** or **Reject**.

Your own requests stand under **Waiting for review**. **Withdraw request** takes one back.

When it worked: "Approved. The change has been applied.", "Request rejected." or "Request withdrawn."

When it did not:

- "This request is no longer pending."
- "This request is out of date: the result or the draft changed after it was submitted. It has been marked out of date."
- "A later match already has a result, so this cannot be applied yet. The request stays pending. Clear the dependent result first, then approve again."

## Follow the matches

> Not confirmed on the screen.

- Who: anyone who can see the tournament, once the fixtures are published.
- Where: the page of the tournament, **Fixtures** and **Standings**.

1. On **Fixtures**, tap **All**, **Group stage**, **Knockouts** or **My matches**. Your own are marked **Your match**.
2. On **Standings**, read the table of each group and, below it, the knockout matches.

When it did not:

- "There are no matches to show."
- "Could not load the standings. Please try again."

If the page of a tournament opens without tabs, the app could not read the state of the matches. Tap **Standings and bracket** there: **Groups** has the tables, **Knockout** the bracket.

## Photos of a tournament

> Not confirmed on the screen.

- Who: everyone who can see the tournament may look; the committee adds and removes.
- Where: the page of the tournament, **Media**.

1. Tap **Upload**, then **Take photo** or **Choose from library**.
2. To remove one, tap **Remove** on the photo and confirm.

When it worked: "Added." or "Removed."

When it did not:

- "That file is too large."
- "That photo could not be read. Choose a JPEG, PNG or WebP photo."
- "This tournament has reached its limit of photos and videos."

## Close a tournament

> Not confirmed on the screen.

- Who: the organizer, after the end of the tournament.
- Where: the page of the tournament, **Results**, **Close tournament**. **Closure report** on the **Overview** leads there.

1. Under "Was it played?", tap **Played** or **Not held**.
2. Under "Who played?", untick those who did not come.
3. Choose the **Winner** and the **Runner-up**, and if you like the **Third place** and the **Star of the tournament**.
4. Type **Comments**, if you like.
5. Tap **Submit closure report**.

When it worked: everyone sees the final results on **Results**. Scores and standings are locked; photos can still be added. **Edit report** changes the report later.

When it did not:

- "The third place must be a different player from the winner."
- "The comments are too long."
- "The report was changed by someone else. The latest version is shown."
- "Could not save the closure report. Please try again."

## Cancel a tournament

> Not confirmed on the screen.

- Who: the organizer. It cannot be undone.
- Where: the page of the tournament, the end of **Overview**, **Cancel Tournament**.

1. Tap **Cancel Tournament**. The tournament is cancelled at once; the app does not ask again.

When it worked: "Tournament cancelled". Everyone who registered is told.

When it did not: "Could not cancel this tournament. Please try again."
