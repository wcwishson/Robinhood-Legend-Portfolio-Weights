# Robinhood Legend Net Worth Percent Extension

This Chrome extension adds:

- A `% NW` column in the `Positions` table (`Mkt val / Net Worth`)
- A cash percentage on the left panel (`Cash / Net Worth`)

## Install (unpacked)

1. Open Chrome and go to `chrome://extensions`
2. Enable `Developer mode`
3. Click `Load unpacked`
4. Select this folder:
   - `/Users/weimingchen/Documents/Codex Projects/Robinhood Legend Enhancements`
5. Reload Robinhood Legend tab

## Target page

- `https://robinhood.com/legend/*`

## Notes

- The script targets the live Legend structure using widget `data-testid` sections, ARIA grid roles (`grid`, `row`, `columnheader`, `gridcell`), and the animated net-worth element's `aria-label`.
- It runs on a throttled `MutationObserver` so it keeps up with live rerenders without touching Robinhood's native values.
- If Robinhood changes their widget structure or accessibility roles, selectors may need a quick update in `content.js`.

## Safety guarantees

- Additive only: it only injects its own `%` nodes and does not remove, hide, or overwrite Robinhood values.
- No portfolio actions: there is no click automation, order submission, or API call logic in this extension.
- Isolated writes: the script only updates elements marked with `data-rhlx-owned="1"`.
- No extra permissions: `manifest.json` does not request privileged extension permissions.
