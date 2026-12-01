---
name: content-interview
description: Prep, run and debrief a founder content interview so one call gives the writers enough for the next two weeks. Use before a client content call (prep), during it (live), and after the transcript lands (debrief).
---

# Content interview

One bi-weekly call has to feed 2–3 posts a week. That's about 5 stories a call. Most calls don't
get there because the founder answers with the pitch, the vision or a story they've told ten times.
This skill is the interviewer's side of the content system: it decides what to ask, catches thin
answers, and hands the writer story cards instead of a raw transcript.

It sits before the LinkedIn post writer skill. That skill drafts the post; the specific story still
has to come from the founder. This skill is how we get it.

## Inputs

Paths are placeholders. Point them at wherever the client's files live.

- `clients/<client>/voice-guide.md`: how they talk, topics they own, topics they won't touch.
- `clients/<client>/pillars.md`: the 3–4 content pillars agreed in week 1.
- `clients/<client>/ledger.md`: every story already posted or told in public, one per line:
  `title | one sentence on what it was about | date | where (post URL or podcast)`.
- `clients/<client>/transcripts/`: past call transcripts.
- Cadence: posts per week for this profile, and weeks until the next call.

## Mode 1: prep (the day before the call)

1. Read the ledger. List the stories told 3+ times anywhere. Those are off limits unless we have a
   new angle (what happened after, what they'd do differently, who disagreed).
2. Look at what happened since the last call: their posts and the comments on them, company news,
   hires, launches, funding, a customer win the team mentioned in Slack. Pick the 2–3 freshest.
3. Check pillar coverage over the last 4 weeks of posts. The emptiest pillar gets a block of
   questions.
4. Write a one-page call plan:
   - 3 target stories, each with a "one time" question (never "how do you…") and two follow-ups.
   - The worn stories to steer away from, with a line ready: "You've told that one before. What
     happened next?"
   - Anything to confirm: numbers we want to use, customers we want to name.
5. Keep it to 30 minutes of questions for a 45-minute slot. Founders run long when it's going well.

Questions come from `references/question-bank.md`. Rewrite them in the founder's language.

## Mode 2: live (during the call)

Keep the follow-up ladder open. When an answer comes back without one of these, ask for it:

| Missing | Ask |
|---|---|
| A moment | "When did you first notice that? Take me to that day." |
| A cost | "What did you get wrong on the way there? What did it cost?" |
| A view | "What do most founders in your space believe about this that you think is wrong?" |
| A number | "Roughly how many, or how much? Before and after?" |
| A name | "Which customer made this click? We can anonymise it." |
| A change | "What did you believe about this a year ago that you don't now?" |
| Buzzwords | Quote them back: "You said 'game changer'. What changed, for whom?" |

Rules:
- One question at a time. Two questions in one sentence get the easier one answered.
- No yes/no questions. "Do you use AI a lot?" gets "Yes, a lot."
- When they say "it's a long story", say "we've got time".
- Count postable stories as you go. At minute 25, if you're under 4, use the last block for the
  best half-story so far.

## Mode 3: debrief (when the transcript is in)

1. Run the answer check (`src/core.js`, or paste into the page) with the client's ledger and cadence.
   It grades each answer postable / close / told / thin and gives the follow-up that was missing.
2. For every postable or close answer, write a story card (`templates/story-card.md`): the moment,
   their words (one or two lines, verbatim), the format, a hook in their voice, and what needs
   approval (customer names, revenue, investors, people who left).
3. If the call is short of the target, send the founder 2–3 written follow-ups the same day, or
   book 15 minutes. Don't let the writers pad the gap with generic posts. That's how the content
   starts to sound like a press release.
4. Add every story used to the ledger with its date, so next month's prep knows it's taken.
5. Note which questions produced nothing. If a question fails with two founders, change it in the
   question bank.

## What good looks like

- 5+ postable stories from a 45-minute call, without a follow-up.
- No story posted twice in 90 days unless it's a deliberate new angle.
- Writers start from a card with the founder's own words, not from a summary of the call.
