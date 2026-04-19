# Robinhood Legend Net Worth Percentage Column

This browser extension adds two small read-only helpers to the Robinhood Legend page:

- A `% NW` column in the `Positions` table so you can see how large each position is relative to your total net worth
- A cash percentage next to `Cash` on the left side so you can see how much of your net worth is currently held in cash
- A top-bar portfolio performance percentage versus the most recent regular trading-day `4:00 PM ET` close

Think of it like putting a transparent sticky note on top of the page. It helps you read the page differently, but it does not press buttons, place trades, move money, or change your account.

![Illustrative preview](assets/preview.svg)

Illustration only. This image is a hand-made preview for the repository page, not a screenshot from a real account.

## Quick Download

If you just want the extension package:

- Go to the [Releases](https://github.com/wcwishson/Robinhood-Legend-Net-Worth-Percentage-Column/releases) page
- Download the latest `.zip` asset
- Unzip it
- Load the unzipped folder in Chrome using `chrome://extensions`

## What It Does

When you open Robinhood Legend, the extension:

- Reads the total net worth number shown near the top of the account panel
- Reads the `Mkt val` amount for each visible position
- Calculates `Mkt val / total net worth`
- Displays the result as a new `% NW` column
- Reads the `Cash` amount and shows `Cash / total net worth` next to the `Cash` label
- Observes Robinhood Legend's own portfolio chart response and, when available, shows current portfolio performance versus the most recent regular trading-day `4:00 PM ET` chart point

## What It Does Not Do

This extension does not:

- place, cancel, or edit trades
- click buttons for you
- change your holdings, balances, or orders
- hide or censor Robinhood's native numbers
- send your portfolio data to a server
- request broad browser permissions
- make extra Robinhood API calls for the performance feature
- provide investment advice or tell you what to buy or sell

## Safety And Transparency

This project is intentionally simple and transparent:

- The source code is plain text in this repository
- The extension only runs on `robinhood.com/legend/*`
- `manifest.json` does not request privileged permissions
- The logic lives in `content.js`, which only reads the page and inserts its own percentage labels
- The extension marks its own injected elements and updates only those elements
- The previous-close performance feature reads Robinhood Legend's already-loaded chart response in the browser; it does not upload that data anywhere
- There is no code for account actions, order routing, keystroke capture, analytics, ads, or network uploads

If you want to inspect it yourself, the two main files to look at are:

- `manifest.json`
- `content.js`

## Install In Chrome

You do not need to publish this to the Chrome Web Store to use it yourself.

1. Download or clone this repository to your computer.
2. Open Chrome.
3. Go to `chrome://extensions`.
4. Turn on `Developer mode` in the top-right corner.
5. Click `Load unpacked`.
6. Select the folder containing this project.
7. Refresh your Robinhood Legend tab.

## How To Use It

1. Open Robinhood Legend.
2. Make sure the `Positions` table is visible.
3. Make sure the `Mkt val` column is visible, because the extension uses that displayed value to calculate `% NW`.
4. Look for the new `% NW` column beside `Mkt val`.
5. Look for the cash percentage shown next to `Cash` in the left panel.
6. Look for the `vs 4pm ET` percentage beside the top performance/status pill when the chart data is available.

## Good To Know

- The numbers update based on the live values already shown on your screen.
- The extension depends on Robinhood Legend's page layout. If Robinhood changes the layout, the extension may need an update.
- The `% NW` feature relies on the `Mkt val` column being visible.
- The `vs 4pm ET` feature relies on Robinhood Legend's day portfolio chart response being available.
- The `vs 4pm ET` feature accounts for US Eastern daylight saving time and common NYSE full-day market holidays/weekends.
- If the exact 4pm-equivalent chart point cannot be found confidently, the extension hides the added percentage instead of guessing.
- This is designed as a visual aid, not a portfolio management system.

## Disclaimer

Important legal and practical notes:

- This project is provided for informational and educational purposes only.
- It is not investment, financial, tax, accounting, or legal advice.
- It is not affiliated with, endorsed by, or sponsored by Robinhood Markets, Inc. or any of its affiliates.
- You remain solely responsible for your trading decisions, account activity, and risk management.
- Always verify important figures directly on Robinhood before acting on them.
- Broker interfaces can change at any time, and display errors or stale values are possible.
- Use of this tool may be subject to Robinhood's terms of service and your local laws or regulations. You are responsible for your own compliance.
- If you copy, fork, modify, or install code from other people based on this project, you do so at your own risk.
- The maintainers of this repository are not responsible for losses, damages, or account issues arising from modified versions, third-party forks, malicious code, or misuse.

## License

This project is released under the MIT License. See `LICENSE`.

## Files In This Repository

- `manifest.json`: tells Chrome how to load the extension
- `content.js`: reads displayed values from the page and adds the percentage labels
- `styles.css`: keeps the added labels visually aligned with Robinhood Legend
- `RELEASE_NOTES.md`: user-facing summary of changes by version
- `assets/preview.svg`: illustrative preview image used on the GitHub repository page
