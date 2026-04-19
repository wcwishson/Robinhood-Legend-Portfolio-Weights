# Release Notes

## Version 1.1.0

Adds an optional top-bar portfolio performance helper.

### What You Can Do With It

- See portfolio performance versus the most recent regular trading-day `4:00 PM ET` portfolio value
- Keep the existing `% NW` positions column
- Keep the existing cash percentage beside the `Cash` label

### Safety And Reliability Notes

- The new percentage is display-only
- The extension observes Robinhood Legend's already-loaded day chart response
- It does not make extra Robinhood API calls for this feature
- It accounts for US Eastern summer/winter time and common NYSE full-day holidays/weekends
- If the matching 4pm chart point is missing, the extension shows nothing instead of guessing

## Version 1.0.1

Small polish release for easier sharing and installation.

### What Changed For Users

- Added a downloadable `.zip` package to the GitHub release flow
- Added clearer install instructions for non-technical users
- Added a license file so reuse terms are explicit
- Added a privacy-safe illustrated preview to the repository page

### What Stayed The Same

- The extension still only adds display-only percentage labels
- It still does not trade, move money, edit positions, or hide Robinhood values
- It still does not provide investment advice

## Version 1.0.0

First public version of the extension.

### What You Can Do With It

- See a new `% NW` column in the `Positions` table
- See your `Cash` amount as a percentage of total net worth
- Keep the added percentages visually aligned with the Robinhood Legend interface

### Why This Is Useful

- You can tell position sizing at a glance without doing the math manually
- You can quickly see whether your portfolio is concentrated or spread out
- You can monitor how much cash you are carrying as part of your overall account

### What This Release Does Not Do

- It does not trade for you
- It does not modify your portfolio
- It does not hide Robinhood's own numbers
- It does not sort or rearrange the table
- It does not provide investment advice

### Safety Notes

- The extension is source-visible in this repository
- It only adds display-only percentage labels on top of the existing page
- It does not request extra browser permissions
- It does not include code to submit orders, move money, or send portfolio data elsewhere

### Important Disclaimer

- This tool is for informational use only and is not financial, investment, tax, or legal advice.
- Use at your own risk.
- Verify all important information directly in Robinhood before acting.
- This project is not affiliated with or endorsed by Robinhood.
- If someone republishes or modifies this code, you should review that version carefully before using it.
- The maintainers are not responsible for losses or damages caused by third-party modifications, malicious forks, misuse, or reliance on the display output.
