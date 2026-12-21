---
name: rupees-a-minute
description: Check whether a consumer company's price covers the AI talking it does. Use when looking at any voice, tutor, companion or assisted-buying company, or when someone asks if AI makes a customer affordable to serve.
---
# Rupees a minute

Goal: one short note that says whether the customer's money covers the talk, and what to ask the founder.

## Steps
1. **Price.** Find what a customer actually pays: the app store's in-app purchase list, the pricing page, then press. Write down the link and the date. If the sources differ, keep both.
2. **Minutes.** Find how long a paying customer talks: the company's own site first, then interviews. A figure for an "engaged" user is a ceiling, not an average. Say so.
3. **No minutes?** Stop. Do not guess. The note's only output is the question.
4. **Run the sum.** `node check.mjs --price 299 --minutes 300 --channel app`. Copy the output. Never do the arithmetic yourself.
5. **Who owns the voice.** Look for a named speech model, a hiring page for speech people, or a privacy policy that lists speech providers. "Owned", "rented" or "can't tell".
6. **Do they come back.** Read recent store reviews. Count how many mention stopping, price, delay or being misheard. Give the count and how many you read.
7. **Read the privacy policy** against what the product page promises. List anything the two say differently, word for word.
8. **Write the note.** At most 200 words: the money, the minutes, the share the talk eats, owned or rented, the one thing that would change your mind, three questions.

## Rules
- Every number has a link or the words "my guess".
- A company's own claim is written as "says", never as a fact.
- If the note comes out positive, write the strongest case against it before you finish.
- Do not contact anyone or publish anything.
