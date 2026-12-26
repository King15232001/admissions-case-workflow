# Intake Desk · Multi-agent admissions workflow

[Open the live demo](https://king15232001.github.io/admissions-case-workflow/) · [Browser test](browser-check.cjs)

![Intake Desk · Multi-agent admissions workflow](preview.png)

When an applicant reports a duplicate payment, two ledger entries alone cannot determine whether a refund is due. This project routes the question to Accounts and records the staff decision. All records are fictional. No email or payment is sent.

## Walk through a case

1. Open the duplicate fee case in the sample inbox. For an empty local service, select **New case** and **Process case**. Read the payment count and open the linked policy. Add a review note, return the draft and reload.
2. Under **New case**, try **Housing** with J-5934 and J-8072. Only the first has a confirmed seat. Try J-0000 for an unmatched record.
3. Use **Follow up** with a question beginning with “And” or “What about” to include the most recent question from the same applicant.

The planner chooses tools. Record lookup reads the simulated ledger in src/core.js. The writer uses the five service rules in src/index.json. A supervisor checks escalation conditions, including financial requests, incomplete records and model-generated drafts. A reviewer can clear or return a pending draft once. Browser mode uses deterministic functions and local storage.

## Local service

Run `node server.cjs` with Node 20+ and open http://127.0.0.1:8792/. Optional local Ollama planning and drafting use qwen2.5:0.5b. Model output cannot remove required checks. If inference fails, the rule fallback requests staff review. Server history is saved to desk-state.json outside Git. Use fictional data only.

Run `node tests.cjs` for isolated checks. Run `python build.py` after editing src/ to refresh the self-contained browser app. No separate database or model gateway is needed.

## Browser check

In this folder, run `npm install --no-save --package-lock=false playwright` and `node browser-check.cjs` with Google Chrome installed. Supply the published URL as an argument to test it instead of the local file.

Font and icon licences are in [THIRD_PARTY.txt](THIRD_PARTY.txt).
