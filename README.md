# FER Academic OS

[**Open the interactive demo**](https://bankskb.github.io/fer-academic-os/)

A student dashboard that helps answer two questions before a busy week. Which deadlines put a course at risk, and how much time is available to prepare?

### Try it in the browser

1. Open **WEB** on the home screen. Check the lab score against the minimum required to pass.
2. Open **Plan** to compare deadlines with available study time.
3. Add a task or edit a score to see how the dashboard responds. Refresh to restore the sample semester.

The interface is in Croatian. This public demo uses three fictional courses and generates dates relative to your visit. Changes stay in memory in your browser. No sign-in, installation or connection to a private calendar or mailbox is required.

### Implementation

The demo uses HTML, CSS and JavaScript modules. `domain.js` handles scoring, risk assessment and study planning. `app.js` renders the dashboard and creates the sample data. The personal edition's Python server, SQLite database and private course materials are excluded.

This is an independent student project.
