# What the dev runs showed

## v1 (rules in order, one pass)
- Decision: 10 of 10 dev calls right, including the mother answering (d03), the hesitant "haan" (d02) and the complaint (d08).
- Address field: 4 of 10 answers were sentences, not addresses. d03, d06, d07 wrote an explanation where "none" was asked for. d10 wrote "corrected the pincode from 110084 to 110089" instead of the address. d04 appended commentary after the address.
- Why it matters: this field is what gets written to the shipping label. A sentence in the address line is a failed delivery even when the decision is right.

## v2 (address field only)
- Rewrote the address question: output only the full label-ready address with the customer's corrections merged into the address the assistant read out; no sentences; exactly "none" if no change.
- Decision question unchanged.
- v2 on the four dev calls that failed: all four now clean ("none", or a one-line address).
- New failure: d04 became "landmark: near Axis Bank". The customer said "Axis Bank ke peeche" (behind Axis Bank). My example in the prompt said "near Axis Bank" and the model copied the example instead of the customer. A delivery agent looking "near" the bank when the house is behind it is exactly how a COD order goes back.

## v3 (address field only)
- Example replaced with a neutral template ("<address>, landmark: <landmark>; alt phone: <number>").
- Added: copy landmarks in the customer's own words, never translate or reword.
- Frozen at v3 before the 20 held-out test calls.

# What the held-out test showed (20 calls, frozen v3 vs naive)
- Decision: naive 14/20, v3 19/20. v3's one miss is the dangerous kind: t05, the customer's wife says "bhej do" and v3 says ship. Rule 1 already named "wife"; buried in a long prompt, it didn't hold.
- Address field: the v3 format fix did not hold on new calls. Most answers were sentences again, including on 3 of 4 real address changes. The dev fix was over-fitted to 4 calls.

# v4: guards outside the prompt (built after the test run, checked on fresh calls)
- Identity as its own short question, in its own pass. On 6 fresh calls (x01-x06) plus the t05 rerun: identity said "no" for all 5 relatives and colleagues and "yes" for both customers. The one-pass decision still said ship on 3 of those 5 (x01 brother, x03 husband, x04 daughter).
- On 6 reruns of test calls where the customer answered, identity said yes 5 times and "unclear" once (t10, who never confirmed her name; routing her to a person is the safe call).
- Run-to-run: 7 test calls were run twice. 6 gave the same decision; t05 flipped from ship to human. Same prompt, same transcript, different answer.
- Address: stop trusting the free-text field. Only read it when the decision is update_address, and only accept it if it looks like an address (code check). Otherwise send the customer a WhatsApp address form.
- Cost: identity adds one short LLM pass per call (two passes instead of one).
