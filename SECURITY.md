# Security

## Telling us about a problem

Write to **chyboubwalid@gmail.com** with what you found and how to see it again. Please do not open a public issue for something that can still be used against people.

ATHAR is developed by one person and is not hosted anywhere yet. The version that receives fixes is the one on `main`.

## What is in place

**Accounts.** Passwords are hashed with Argon2id (46 MiB, two passes). The answer to a wrong password takes the same time whether the account exists or not. The session is an opaque cookie, `HttpOnly` and `SameSite=Lax`, and `Secure` in production; the database keeps an HMAC of it, which cannot be replayed. A person sees the devices that are signed in and can end each one. Changing or resetting a password ends the others.

**Who may do what.** Every route that needs it checks the role on the server: learner, artisan, reviewer, administrator. Somebody else's recording answers 404, not 403. So does a notebook kept by two other people, whatever the role of who asks.

**Requests from other sites.** A request that changes something is refused when it comes from an origin that is not on the list. Bodies are limited to 256 kB, except for the pieces of an upload.

**Files.** An uploaded file is opened to find out what it is; its name and its declared type are not trusted. It is stored under a name the server chooses. ffmpeg is started with a list of arguments, never through a shell, and only on those files.

**Links.** The address of a source is checked and shown. The server never fetches it.

**Pages.** A content security policy allows nothing from other sites, except YouTube's player in its own frame once a film is played. No page can be framed. The camera can only be asked for by ATHAR's own pages, the microphone and the position by none.

**Too many attempts.** Signing in, creating an account, resetting a password, sending mail, uploads, contributions, the mentor, the benches, opening a place, asking for one, writing in a notebook and reporting a place each have a limit, by address or by account.

**Words from outside.** A transcript or a question is data. A language model, when there is one, receives numbered passages; its answer is checked against them, and nothing it writes is run. The benches run no code that comes from anywhere but this repository.

**Production.** The API refuses to start with the built-in secret, an insecure cookie or the demonstration accounts.

**A trace.** Signing in, changes of role, rights, publications and what administrators do are written to a log that the application cannot edit.

**Dependencies.** Every push runs `npm audit` and `pip-audit`.

## What is known to be missing

- The policy of the pages allows inline scripts, which Next.js needs to start a page. Without them it would need a nonce on every request. It also allows WebAssembly, which reads the hand; the program comes from ATHAR itself.
- The limits are counted inside one process. A second copy of the API would count apart.
- There is no second factor for reviewers and administrators.
- ATHAR cannot check who opens a place beside a practitioner, nor the age a learner states. A reviewer reads every place before it is listed, a learner can report it, and nothing more stands behind it.
- Uploads are not scanned for viruses. They are only read by the media tools and played back as a new file.
