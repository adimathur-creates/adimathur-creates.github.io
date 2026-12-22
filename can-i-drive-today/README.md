# Can I drive today?
A working prototype of the answer a money app should give after someone pays for car insurance. Page: https://adimathur-creates.github.io/can-i-drive-today/

- `engine.mjs`: takes the facts of one order and returns one answer: yes or no, why, who has it, and what to do next.
- `test.mjs`: `node --test test.mjs`. 12 tests, run over 19,008 combinations of order facts.

**Choices**
- Yes or No comes from written rules. An AI can explain the answer but can't change it.
- Payment is never treated as proof of cover. BJAK's own help page says the same.
- "Late" is set at 48 hours as a placeholder. The real number should come from each insurer's past orders.

By Aditya Mathur. AI wrote the code and helped with the research. Independent work, not connected to BJAK or Doit.
