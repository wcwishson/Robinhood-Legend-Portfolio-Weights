# Portfolio Weights for Robinhood Legend

See what share of your net worth is in each position without leaving Robinhood Legend. This free Chrome extension adds **% NW** next to **Mkt val** in the Positions table and shows your cash percentage beside **Cash**.

For example, a $500 position with $10,000 in total net worth shows as **5%**. The extension uses the numbers already visible on the page. It can’t place trades and doesn’t upload your portfolio.

**[Download the Chrome extension (ZIP)](https://github.com/wcwishson/Robinhood-Legend-Portfolio-Weights/releases/download/v1.0.2/Robinhood-Legend-Portfolio-Weights-v1.0.2.zip)** · [Latest release](https://github.com/wcwishson/Robinhood-Legend-Portfolio-Weights/releases/latest) · [Install in Chrome](#install-in-chrome)

![Illustration of the position weights and cash percentage in Robinhood Legend](assets/preview.svg)

*Illustration with sample data. This independent extension is unaffiliated with Robinhood.*

## What It Does

When you open Robinhood Legend, the extension:

- Reads the total net worth number shown near the top of the account panel
- Reads the `Mkt val` amount for each visible position
- Calculates `Mkt val / total net worth`
- Displays the result as a new `% NW` column
- Reads the `Cash` amount and shows `Cash / total net worth` next to the `Cash` label

## What It Does Not Do

This extension does not:

- place, cancel, or edit trades
- click buttons for you
- change your holdings, balances, or orders
- hide or censor Robinhood's native numbers
- send your portfolio data to a server
- request broad browser permissions
- provide investment advice or tell you what to buy or sell

## Safety And Transparency

This project is intentionally simple and transparent:

- The source code is plain text in this repository
- The extension only runs on `robinhood.com/legend/*`
- `manifest.json` does not request privileged permissions
- The logic lives in `content.js`, which only reads the page and inserts its own percentage labels
- The extension marks its own injected elements and updates only those elements
- There is no code for account actions, order routing, keystroke capture, analytics, ads, or network uploads

If you want to inspect it yourself, the two main files to look at are:

- `manifest.json`
- `content.js`

## Install in Chrome

**Already using Robinhood Legend Net Worth Percentage Column?** Copy the updated files into your existing extension folder, click **Reload** on its card in `chrome://extensions`, then refresh Legend. You only need one copy.

**First installation**

1. Download the extension ZIP above and extract it to a folder you can keep.
2. Open Chrome.
3. Go to `chrome://extensions`.
4. Turn on `Developer mode` in the top-right corner.
5. Click `Load unpacked`.
6. Select the extracted folder containing `manifest.json`. Leave the folder in place while the extension is installed.
7. Refresh your Robinhood Legend tab.

## How To Use It

1. Open Robinhood Legend.
2. Make sure the `Positions` table is visible.
3. Make sure the `Mkt val` column is visible, because the extension uses that displayed value to calculate `% NW`.
4. Look for the new `% NW` column beside `Mkt val`.
5. Look for the cash percentage shown next to `Cash` in the left panel.

## Good To Know

- The numbers update based on the live values already shown on your screen.
- The extension depends on Robinhood Legend's page layout. If Robinhood changes the layout, the extension may need an update.
- The `% NW` feature relies on the `Mkt val` column being visible.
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
