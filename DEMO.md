# PaperTrail demo — 4 minutes

Use a fresh demo database, follow the local setup in the README, and sign in as staff before recording. Keep the editor key and environment file off screen. Open the register, priorities page, customer tracking page in a private window, and the test terminal.

| Time | Show | Say or demonstrate |
| --- | --- | --- |
| 0:00–0:35 | Order register | “These six temporary orders demonstrate the workflow as of Monday, 11 January 2027.” Apply Late, then At risk. Open DEMO-1001. Its FINGERPRINT target is three working days from Monday 4 January, making it due Thursday 7 January. |
| 0:35–1:10 | Service targets | Compare APOSTILLE on DEMO-1002 (seven working days, due 13 January) and POLICE_CERT on DEMO-1003 (ten, due 18 January). Point out how weekends change the result and how the register identifies a due date approaching within two working days. |
| 1:10–2:05 | Status editor and audit | Open DEMO-1002. Advance Received to Documents checked. Choose On hold, show the required reason field, enter “Awaiting signature” and save. Resume and show that Documents checked returns. Advance once to Submitted. Point out the allowed next stage, Issued, and the timestamped history. Delivered is reachable only after Issued. |
| 2:05–2:50 | Today’s Priorities | Show why DEMO-1001 ranks ahead of DEMO-1005. The first has an overdue service SLA. The second has a customer deadline of 11 January, earlier than its SLA. Find DEMO-1004 in urgent blocked orders and explain why it does not consume an actionable slot. Delivered DEMO-1006 is absent. |
| 2:50–3:25 | Customer tracking | In the private window enter DEMO-1002 with an incorrect email, then customer2@example.test. Show the generic failed lookup and the successful Submitted result. Only the reference and public stage appear. The hold reason remains in the staff history. |
| 3:25–4:00 | Verification and handoff | Show the PostgreSQL integration test results for concurrent requests, stale revisions and audit rollback. Show the successful production build. Close on the README section covering Neon and Vercel and identify whether this recording used the demo or official dataset. |
