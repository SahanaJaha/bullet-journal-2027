# 2027 bullet journal

A digital journal that opens, closes and flips like a book. Plain HTML, CSS and JavaScript, with no build step.

## Lock it to your account

1. Open the site and choose **Sign in with Google**.
2. Open **Settings** and choose **Copy account ID**.
3. Paste it into `ownerUid` in `config.js`, then commit and push.

After that, any other Google account is signed straight back out.

## Where entries live

Entries are never stored in this repository. They are saved in the browser and synced to Firestore under
`users/<account ID>/journal2027`. The site shares a Firebase project with the `daily-rituals` planner, and that
project's rules let each account read and write only its own data. The rules live in that repository
(`firestore.rules`); do not publish a second set from here, because it would replace them.

If sign-in says the domain is not authorised, add the site's domain in the Firebase console under
Authentication, Settings, Authorised domains.

Use **Settings** in the journal to download a backup file or restore one.

## Files

- Morning plan: in 2027 the journal stays on today's page until all four areas have an entry. Adding `#today` to the address opens that page.
- `js/pages.js`, `js/more.js`, `js/year.js`: every kind of page
- `js/book.js`: page order, flipping, tabs
- `js/store.js`: saving, sync, sign-in, backup
- `js/covers.js`: real covers and synopses. Titles you type are looked up at Apple Music, Open Library, Wikipedia (films) and TVmaze (shows)
- `js/art.js`: the artwork, drawn by code from random walks
- `css/style.css`: the look
