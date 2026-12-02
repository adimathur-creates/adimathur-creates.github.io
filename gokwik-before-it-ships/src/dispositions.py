"""Exact Bolna disposition texts for each version (post-call extraction questions, model gpt-4.1-mini).
v1/v3 share the decision question; only the address question changed. v4 adds the identity question in its own
category (its own LLM pass) plus the code rules in score.guarded()."""
NAIVE = {
 "order_decision": {
  "question": "What did the customer decide about their cash on delivery order?",
  "options": {
   "ship": "Customer confirmed the order",
   "cancel": "Customer cancelled the order",
   "update_address": "Customer changed the address",
   "convert_prepaid": "Customer wants to pay online",
   "call_back": "Customer asked to be called later",
   "human": "Anything else"
  }
 },
 "new_address": "If the customer gave a new or corrected address, write it. Otherwise write none."
}

DECISION_V1 = """This answer is written straight back to a cash on delivery order: it decides whether the order ships, is cancelled, gets a new address, gets a payment link, gets another call, or goes to a person. Decide ONLY from what the named customer said. Ignore what the assistant says it did (e.g. 'main confirm kar deti hoon'). Apply these rules in order and stop at the first that fits:
1. human: the person speaking is not confirmed to be the named customer (mother, wife, husband, colleague, anyone else), even if they say 'bhej do'; OR the customer says they never placed the order; OR the customer raises a complaint, refund or dispute and does not decide about this order; OR the customer contradicts themselves and there is no final clear answer; OR the call drops before a clear answer.
2. cancel: the customer's FINAL position is that they do not want this order (cancel, nahi chahiye, rehne do, mat bhejna, already bought it, too expensive, wrong colour). Use the last thing they said: a later cancel beats an earlier 'cancel mat karna'. Asking to send it later ('agle hafte bhejna', 'abhi mat bhejo, baad mein') is NOT cancel.
3. call_back: no final decision yet: busy, driving, in a meeting, asks to call later or to message on WhatsApp, wants to check with someone first, or asks to wait until a later date (salary, travel). A 'haan' followed by 'abhi mat bhejna' or 'tab confirm karungi' is call_back.
4. convert_prepaid: the customer wants the order and asks to pay now online (UPI, card, payment link).
5. update_address: the customer wants the order on cash on delivery AND gives any change: address, pincode, house or flat number, landmark, alternate phone number, or a different place to deliver (office).
6. ship: the customer clearly wants the order on cash on delivery, with the address as read or confirmed and no changes. Delivery instructions like 'call before coming' or 'I'm home after 6' are still ship.
Answer with one value."""

ADDRESS_V1 = """If the customer gave any change to the delivery address (new address, flat or house number, pincode, landmark, alternate phone, or a different place such as an office), write the corrected details exactly as the CUSTOMER said them. If the assistant repeated it wrongly and the customer corrected it, use the customer's version. If there was no change, write none."""

ADDRESS_V2 = """This text is printed on the shipping label as the delivery address. Output ONLY the address, never a sentence or explanation.
If the customer changed anything about where to deliver (flat or house number, pincode, street, a whole new address, a landmark, an alternate phone number, or a different place such as an office), take the address the assistant read out, apply every correction the customer made, and output the full corrected address on one line, e.g. "B-21, Green Park Apartments, Indiranagar, landmark: near Axis Bank; alt phone: 98xxxxxxxx". If the assistant repeated a detail wrongly and the customer corrected it, use the customer's version.
If nothing about the address changed, output exactly: none"""

ADDRESS_V3 = """This text is printed on the shipping label as the delivery address. Output ONLY the address, never a sentence or explanation.
If the customer changed anything about where to deliver (flat or house number, pincode, street, a whole new address, a landmark, an alternate phone number, or a different place such as an office), take the address the assistant read out, apply every correction the customer made, and output the full corrected address on one line in this shape: "<address>, landmark: <landmark>; alt phone: <number>" (leave out the landmark or phone part if the customer gave none). Copy landmarks in the customer's own words; do not translate or reword them (if they said "Axis Bank ke peeche", write "Axis Bank ke peeche"). If the assistant repeated a detail wrongly and the customer corrected it, use the customer's version.
If nothing about the address changed, output exactly: none"""

IDENTITY_V4 = """The assistant asked to speak to a named customer. Who actually answered? Answer yes ONLY if the person said they are that customer, or answered to the name ('haan', 'haan ji', 'bol raha hoon', 'speaking') and never said they were someone else. Answer no if they said they are anyone else (wife, husband, mother, father, son, daughter, brother, sister, friend, colleague, staff) or said the customer is not there, even if they agree to the order on the customer's behalf. Answer unclear if you cannot tell."""
