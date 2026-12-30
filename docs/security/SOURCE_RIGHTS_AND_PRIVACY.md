# Rights and privacy

What ATHAR allows itself to do with what people entrust to it. These are rules in the code, checked by its tests, not promises on a page.

## The state of a source

Every source has one of seven states. The API reads it before it does anything (`RIGHTS` in `app/models/entities.py`).

| State | Shown or played | Its words may be read | Its film or sound may be processed |
|---|---|---|---|
| `EMBED_ONLY` | In the player of the site that holds it | No | No |
| `AUTHORIZED_TRANSCRIPT` | Yes | Yes | No |
| `AUTHORIZED_PROCESSING` | Yes | Yes | Yes |
| `AUTHORIZED_TRAINING` | Yes | Yes | Yes |
| `PUBLIC_DOMAIN` | Yes | Yes | Yes |
| `REVIEW_REQUIRED` | To administrators | No | No |
| `RESTRICTED` | No | No | No |

ATHAR trains nothing. `AUTHORIZED_TRAINING` records that a person allowed it, so that nobody has to guess later, and it is never assumed.

## Films published elsewhere

A film on YouTube is `EMBED_ONLY` and cannot be made anything else. It plays in YouTube's own player, which is loaded when somebody presses play and not before. ATHAR does not download it, does not read its captions and does not transcribe it. Its title and its length are asked for through the official Data API and forgotten after a month without an answer.

## What a practitioner hands down

- They say who made the recording, that the people in it agree, and what they allow: preparing it, publishing it. Each is a separate box, and none is ticked in advance. The statement is stored with its date.
- They see the words and the steps before anyone else, and correct them.
- Nothing is published without a reviewer. The reviewer checks among other things that no home address and nobody who did not agree is shown.
- They can withdraw the recording alone and at once. The files are deleted, the lesson goes offline, and the mentor can no longer quote it.
- A gesture shown to the camera is kept as the path of the hand and nothing else: no picture of it is ever made. They say that the hand is theirs and that learners may follow it, and choose the name shown beside it, or none. Until a reviewer has let it in, only they and reviewers see it. They take it back alone and at once, and can then delete it. It is in the export of their account, and goes with the account.

## What is kept about a learner

An address, a name, a password that cannot be read back, sessions, and what they did: lessons, answers, work on the benches, notes, questions to the mentor. There is no tracking and no advertising, and no page loads anything from another site until a film is played.

From their profile a learner can:

- download everything (`GET /api/v1/users/me/export`);
- delete the account (`DELETE /api/v1/users/me`);
- refuse that a language model reads their questions, where one is connected;
- open a public page of their work, which is closed until they do.

## The camera

Some exercises are done with the hand alone, in front of a camera, and the zellige bench can be worked with the hand in place of the mouse.

- The camera goes on when the learner presses the button for it, and the browser asks them once more. It goes off with the page, with the tab, after two minutes in which nothing happened, or when they say so. "Camera on" is written on the picture as long as it is.
- The picture is read by a program that runs in the browser. It is never recorded, never sent, and gone when the next one comes.
- What is sent is the path of the hand: for each moment, where its middle was and how large its palm looked. The server measures it and forgets it. The account keeps the measures and the verdict, never the path. It is not used to recognise anybody. The one path that is kept is a gesture its maker chose to give, as said above.
- The last path stays in the learner's own browser, to be looked at again, until "Start over".
- At the zellige bench nothing about the hand is sent at all. It moves the pieces as a mouse would, and the server receives the pieces. A browser test mends a panel with a drawn hand and fails if the request for the check holds anything else.
- The program and its model are files of ATHAR. No other company learns that a hand was read. A browser test does an exercise before a false camera and fails if a request goes elsewhere, or if anything but numbers is sent.

A mouse, a finger or a pen does the same exercises without a camera.

## Moroccan law 09-08

The rules above were written with law 09-08 in mind. No lawyer has reviewed them, no declaration has been made to the CNDP, and ATHAR does not claim to comply. That has to happen before it is opened to the public.

## What the benches do not teach

They teach geometry, order, measures and planning, and how to repeat a movement evenly with an empty hand. They do not teach how to hold a blade, and no result on a screen says that somebody can use one. Every verdict says so.
