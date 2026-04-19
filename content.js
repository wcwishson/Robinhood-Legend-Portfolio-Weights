(() => {
  "use strict";

  const CLASS = {
    header: "rhlx-netpct-header",
    cell: "rhlx-netpct-cell",
    cash: "rhlx-cash-pct"
  };
  const OWNED_ATTR = "data-rhlx-owned";
  const VALUE_ATTR = "data-rhlx-value";
  const PERCENT_COLUMN_WIDTH = "7ch";

  const MONEY_RE = /\(?-?\$\s*[\d,]+(?:\.\d+)?\)?\s*[KMB]?/i;

  function normalizeText(value) {
    return (value || "").replace(/\s+/g, " ").trim();
  }

  function textContentWithoutOwned(node) {
    if (!node) {
      return "";
    }

    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent || "";
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      return "";
    }

    if (isOwned(node)) {
      return "";
    }

    return Array.from(node.childNodes).map((child) => textContentWithoutOwned(child)).join("");
  }

  function markOwned(element) {
    if (element) {
      element.setAttribute(OWNED_ATTR, "1");
    }
  }

  function isOwned(element) {
    return Boolean(element && element.getAttribute(OWNED_ATTR) === "1");
  }

  function isVisible(element) {
    if (!element || !element.isConnected) {
      return false;
    }
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isBefore(a, b) {
    return Boolean(a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING));
  }

  function parseCurrency(text) {
    const input = normalizeText(text);
    if (!input) {
      return null;
    }

    const match = input.match(/\(?-?\$\s*([\d,]+(?:\.\d+)?)\)?\s*([KMB])?/i);
    if (!match) {
      return null;
    }

    const hasParens = input.includes("(") && input.includes(")");
    const isNegative = hasParens || input.includes("-$") || input.includes("-");

    let value = Number(match[1].replace(/,/g, ""));
    if (!Number.isFinite(value)) {
      return null;
    }

    const suffix = (match[2] || "").toUpperCase();
    if (suffix === "K") {
      value *= 1e3;
    }
    if (suffix === "M") {
      value *= 1e6;
    }
    if (suffix === "B") {
      value *= 1e9;
    }

    return isNegative ? -value : value;
  }

  function formatPercent(numerator, denominator) {
    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
      return "--";
    }
    return `${((numerator / denominator) * 100).toFixed(2)}%`;
  }

  function exactTextElements(text, root = document) {
    const target = text.toLowerCase();
    const elements = root.querySelectorAll("span,div,p,h1,h2,h3,h4");

    return Array.from(elements).filter((element) => {
      if (!isVisible(element)) {
        return false;
      }
      return normalizeText(textContentWithoutOwned(element)).toLowerCase() === target;
    });
  }

  function collectCurrencyLeaves(root) {
    if (!root) {
      return [];
    }

    const nodes = root.querySelectorAll("span,div,p");
    const entries = [];

    for (const node of nodes) {
      if (!isVisible(node)) {
        continue;
      }
      if (node.classList.contains(CLASS.cash)) {
        continue;
      }

      const text = normalizeText(node.textContent);
      if (!MONEY_RE.test(text)) {
        continue;
      }

      const childHasMoney = Array.from(node.children).some((child) => MONEY_RE.test(normalizeText(child.textContent)));
      if (childHasMoney) {
        continue;
      }

      const value = parseCurrency(text);
      if (!Number.isFinite(value)) {
        continue;
      }

      entries.push({ element: node, value });
    }

    entries.sort((a, b) => (isBefore(a.element, b.element) ? -1 : 1));
    return entries;
  }

  function closestContainerWithKeywords(start, keywords, maxDepth = 12) {
    let node = start;
    for (let depth = 0; node && depth < maxDepth; depth += 1) {
      const text = normalizeText(node.textContent).toLowerCase();
      const hasAll = keywords.every((keyword) => text.includes(keyword));
      if (hasAll) {
        return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function findWidgetSections() {
    return Array.from(document.querySelectorAll('section[data-testid^="widget-"]')).filter(isVisible);
  }

  function findMainWidget() {
    for (const widget of findWidgetSections()) {
      if (exactTextElements("Overview", widget).length && collectAriaCurrencyEntries(widget).length) {
        return widget;
      }
    }

    const overviewLabels = exactTextElements("Overview");
    for (const label of overviewLabels) {
      const widget = closestContainerWithKeywords(label, ["cash"]);
      if (widget && collectAriaCurrencyEntries(widget).length) {
        return widget;
      }
    }
    return null;
  }

  function collectAriaCurrencyEntries(root) {
    if (!root) {
      return [];
    }

    const entries = Array.from(root.querySelectorAll("[aria-label]"))
      .filter(isVisible)
      .map((element) => ({
        element,
        value: parseCurrency(element.getAttribute("aria-label"))
      }))
      .filter((entry) => Number.isFinite(entry.value));

    entries.sort((a, b) => (isBefore(a.element, b.element) ? -1 : 1));
    return entries;
  }

  function pickLargestEntry(entries) {
    if (!entries.length) {
      return null;
    }

    return entries.reduce((acc, curr) => (Math.abs(curr.value) > Math.abs(acc.value) ? curr : acc));
  }

  function findNetWorth(mainWidget) {
    if (!mainWidget) {
      return null;
    }

    const overviewLabel = exactTextElements("Overview", mainWidget)[0] || null;
    const ariaEntries = collectAriaCurrencyEntries(mainWidget);
    const leaves = collectCurrencyLeaves(mainWidget);

    if (overviewLabel) {
      const ariaBeforeOverview = ariaEntries.filter((entry) => isBefore(entry.element, overviewLabel));
      const largestAriaBeforeOverview = pickLargestEntry(ariaBeforeOverview);
      if (largestAriaBeforeOverview) {
        return largestAriaBeforeOverview.value;
      }

      const leavesBeforeOverview = leaves.filter((entry) => isBefore(entry.element, overviewLabel));
      const largestLeafBeforeOverview = pickLargestEntry(leavesBeforeOverview);
      if (largestLeafBeforeOverview) {
        return largestLeafBeforeOverview.value;
      }
    }

    const largestAriaEntry = pickLargestEntry(ariaEntries);
    if (largestAriaEntry) {
      return largestAriaEntry.value;
    }

    if (!leaves.length) {
      return null;
    }

    // Fallback: pick the largest absolute value in the main widget.
    const largest = pickLargestEntry(leaves);
    return largest.value;
  }

  function copyClassAndStyle(source, target) {
    if (!source || !target) {
      return;
    }

    const className = source.getAttribute("class");
    if (className) {
      target.setAttribute("class", className);
    }

    const style = source.getAttribute("style");
    if (style) {
      target.setAttribute("style", style);
    }
  }

  function findPrimaryTextTemplate(root) {
    return Array.from(root.querySelectorAll("span,div"))
      .find((element) => element.getAttribute("class")?.includes("font-family_var") && normalizeText(element.textContent));
  }

  function sanitizeOwnedCell(cell, kind) {
    const attrsToRemove = [
      "id",
      "data-testid",
      "data-cell-id",
      "data-cell-column-id",
      "data-header-column-id",
      "aria-describedby"
    ];

    for (const attr of attrsToRemove) {
      cell.removeAttribute(attr);
    }

    if (kind === "header") {
      cell.setAttribute("data-header-column-id", "RHLX_PERCENT_NET_WORTH");
      cell.removeAttribute("tabindex");
      cell.setAttribute("aria-label", "% NW");
    } else {
      cell.setAttribute("data-cell-column-id", "RHLX_PERCENT_NET_WORTH");
    }
  }

  function applyOwnedColumnWidth(cell) {
    cell.style.inlineSize = PERCENT_COLUMN_WIDTH;
    cell.style.minInlineSize = PERCENT_COLUMN_WIDTH;
    cell.style.maxInlineSize = PERCENT_COLUMN_WIDTH;
  }

  function buildOwnedHeaderContent(templateCell, text) {
    const wrapperTemplate =
      templateCell.querySelector('[data-testid="table-header-cell-draggable-hover-area"] > div') ||
      templateCell.querySelector("div");
    const labelTemplate = findPrimaryTextTemplate(templateCell);

    const wrapper = document.createElement("div");
    copyClassAndStyle(wrapperTemplate, wrapper);

    const label = document.createElement(labelTemplate?.tagName || "span");
    copyClassAndStyle(labelTemplate, label);
    label.setAttribute(VALUE_ATTR, "1");
    label.textContent = text;

    wrapper.replaceChildren(label);
    return wrapper;
  }

  function buildOwnedValueContent(templateCell, text) {
    const valueTemplate = findPrimaryTextTemplate(templateCell);
    const valueNode = document.createElement(valueTemplate?.tagName || "span");
    copyClassAndStyle(valueTemplate, valueNode);
    valueNode.setAttribute(VALUE_ATTR, "1");
    valueNode.textContent = text;
    return valueNode;
  }

  function createCellFromTemplate(templateCell, className, text, kind = "cell") {
    const cell = templateCell.cloneNode(false);
    cell.classList.add(className);
    markOwned(cell);
    sanitizeOwnedCell(cell, kind);
    applyOwnedColumnWidth(cell);

    const content =
      kind === "header"
        ? buildOwnedHeaderContent(templateCell, text)
        : buildOwnedValueContent(templateCell, text);
    cell.replaceChildren(content);

    return cell;
  }

  function setCellText(cell, text) {
    if (!isOwned(cell)) {
      return;
    }

    let valueNode = cell.querySelector(`[${VALUE_ATTR}="1"]`);
    if (!valueNode) {
      valueNode = document.createElement("span");
      valueNode.setAttribute(VALUE_ATTR, "1");
      cell.replaceChildren(valueNode);
    }
    if (valueNode.textContent !== text) {
      valueNode.textContent = text;
    }
  }

  function findPositionsSection() {
    for (const widget of findWidgetSections()) {
      if (
        exactTextElements("Positions", widget).length &&
        widget.querySelector('[role="grid"]') &&
        normalizeText(widget.textContent).toLowerCase().includes("mkt val")
      ) {
        return widget;
      }
    }

    const positionTitles = exactTextElements("Positions");
    for (const title of positionTitles) {
      const section = closestContainerWithKeywords(title, ["symbol", "mkt val"], 16);
      if (section) {
        return section;
      }
    }
    return null;
  }

  function findPositionsGrid(section) {
    return section.querySelector('[role="grid"]');
  }

  function findHeaderRow(grid) {
    return grid.querySelector('[data-testid="table-header"], header[role="row"], [role="row"]');
  }

  function getNativeColumnHeaders(headerRow) {
    return Array.from(headerRow.querySelectorAll('[role="columnheader"]')).filter((cell) => !isOwned(cell));
  }

  function findMktValColumnIndex(headerRow) {
    const headerCells = getNativeColumnHeaders(headerRow);
    return headerCells.findIndex((cell) => normalizeText(cell.textContent).toLowerCase() === "mkt val");
  }

  function ensureHeaderPercentCell(headerRow, mktValIndex) {
    const headerCells = getNativeColumnHeaders(headerRow);
    const mktValCell = headerCells[mktValIndex];
    if (!mktValCell) {
      return;
    }

    const existing = headerRow.querySelector(`.${CLASS.header}[${OWNED_ATTR}="1"]`);
    if (existing) {
      setCellText(existing, "% NW");
      if (existing.previousElementSibling !== mktValCell) {
        mktValCell.insertAdjacentElement("afterend", existing);
      }
      return;
    }

    const headerCell = createCellFromTemplate(mktValCell, CLASS.header, "% NW", "header");
    mktValCell.insertAdjacentElement("afterend", headerCell);
  }

  function isLikelySymbol(text) {
    const value = normalizeText(text);
    return /^[A-Z][A-Z0-9.\-]{0,10}$/.test(value);
  }

  function getNativeRowCells(row) {
    return Array.from(row.querySelectorAll('[role="gridcell"]')).filter((cell) => !isOwned(cell));
  }

  function findPositionRows(grid, mktValIndex) {
    const rowGroup = grid.querySelector('[role="rowgroup"]') || grid;
    const rows = [];

    for (const row of rowGroup.querySelectorAll('[role="row"]')) {
      const cells = getNativeRowCells(row);
      if (cells.length <= mktValIndex) {
        continue;
      }

      const firstCell = cells[0];
      const mktCell = cells[mktValIndex];
      if (!firstCell || !mktCell) {
        continue;
      }

      if (!isLikelySymbol(firstCell.textContent)) {
        continue;
      }

      if (!Number.isFinite(parseCurrency(mktCell.textContent))) {
        continue;
      }

      rows.push(row);
    }

    return rows;
  }

  function ensureRowPercentCell(row, mktValIndex, netWorth) {
    const nativeCells = getNativeRowCells(row);
    const mktValCell = nativeCells[mktValIndex];
    if (!mktValCell) {
      return;
    }

    const mktVal = parseCurrency(mktValCell.textContent);
    if (!Number.isFinite(mktVal)) {
      return;
    }

    const pctText = formatPercent(mktVal, netWorth);

    let percentCell = row.querySelector(`.${CLASS.cell}[${OWNED_ATTR}="1"]`);
    if (!percentCell) {
      percentCell = createCellFromTemplate(mktValCell, CLASS.cell, pctText);
      mktValCell.insertAdjacentElement("afterend", percentCell);
    } else {
      setCellText(percentCell, pctText);
      if (percentCell.previousElementSibling !== mktValCell) {
        mktValCell.insertAdjacentElement("afterend", percentCell);
      }
    }
  }

  function updatePositionsPercent(netWorth) {
    if (!Number.isFinite(netWorth) || netWorth === 0) {
      return;
    }

    const section = findPositionsSection();
    if (!section) {
      return;
    }

    const grid = findPositionsGrid(section);
    if (!grid) {
      return;
    }

    const headerRow = findHeaderRow(grid);
    if (!headerRow) {
      return;
    }

    const mktValIndex = findMktValColumnIndex(headerRow);
    if (mktValIndex < 0) {
      return;
    }

    ensureHeaderPercentCell(headerRow, mktValIndex);

    const rows = findPositionRows(grid, mktValIndex);
    for (const row of rows) {
      ensureRowPercentCell(row, mktValIndex, netWorth);
    }
  }

  function findCashValueElement(mainWidget) {
    const cashLabels = exactTextElements("Cash", mainWidget);
    for (const label of cashLabels) {
      const parent = label.parentElement;
      if (parent) {
        const directValue = Array.from(parent.children).find((child) => {
          if (child === label || isOwned(child)) {
            return false;
          }
          return Number.isFinite(parseCurrency(child.getAttribute("aria-label") || child.textContent));
        });
        if (directValue) {
          return directValue;
        }
      }

      let node = label;
      for (let depth = 0; node && depth < 8; depth += 1) {
        const moneyLeaves = collectCurrencyLeaves(node);
        const withoutLabel = moneyLeaves.filter((entry) => entry.element !== label);
        if (withoutLabel.length === 1) {
          return withoutLabel[0].element;
        }
        if (withoutLabel.length > 1) {
          return withoutLabel[withoutLabel.length - 1].element;
        }
        node = node.parentElement;
      }
    }
    return null;
  }

  function findCashLabelElement(mainWidget, cashValueElement) {
    const cashLabels = exactTextElements("Cash", mainWidget);
    for (const label of cashLabels) {
      const row = label.parentElement;
      if (row && row.contains(cashValueElement)) {
        return label;
      }
    }
    return cashLabels[0] || null;
  }

  function updateCashPercent(netWorth, mainWidget) {
    if (!Number.isFinite(netWorth) || netWorth === 0 || !mainWidget) {
      return;
    }

    const cashValueElement = findCashValueElement(mainWidget);
    if (!cashValueElement) {
      return;
    }

    const cashLabelElement = findCashLabelElement(mainWidget, cashValueElement);
    if (!cashLabelElement) {
      return;
    }

    const cashValue = parseCurrency(cashValueElement.textContent);
    if (!Number.isFinite(cashValue)) {
      return;
    }

    const row = cashValueElement.parentElement;
    let pctNode = row?.querySelector(`.${CLASS.cash}[${OWNED_ATTR}="1"]`) || null;

    if (!pctNode) {
      pctNode = document.createElement("span");
      pctNode.className = CLASS.cash;
      markOwned(pctNode);
    }

    if (pctNode.parentElement !== cashLabelElement) {
      cashLabelElement.appendChild(pctNode);
    }

    const pctText = `(${formatPercent(cashValue, netWorth)})`;
    if (pctNode.textContent !== pctText) {
      pctNode.textContent = pctText;
    }
    if (pctNode.title !== "Cash as a percentage of net worth") {
      pctNode.title = "Cash as a percentage of net worth";
    }
  }

  function run() {
    const mainWidget = findMainWidget();
    if (!mainWidget) {
      return;
    }

    const netWorth = findNetWorth(mainWidget);
    if (!Number.isFinite(netWorth) || netWorth === 0) {
      return;
    }

    updateCashPercent(netWorth, mainWidget);
    updatePositionsPercent(netWorth);
  }

  let animationFrameId = 0;
  function scheduleRun() {
    if (animationFrameId) {
      return;
    }

    animationFrameId = window.requestAnimationFrame(() => {
      animationFrameId = 0;
      try {
        run();
      } catch {
        // Keep the extension resilient to Robinhood DOM shape changes.
      }
    });
  }

  function start() {
    if (!document.documentElement) {
      window.setTimeout(start, 50);
      return;
    }

    const observer = new MutationObserver(() => scheduleRun());
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      characterData: true
    });

    scheduleRun();
  }

  window.setInterval(() => scheduleRun(), 2500);
  window.addEventListener("load", () => scheduleRun());

  start();
})();
