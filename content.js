(() => {
  "use strict";

  const CLASS = {
    header: "rhlx-netpct-header",
    cell: "rhlx-netpct-cell",
    cash: "rhlx-cash-pct",
    closePerformance: "rhlx-close-performance-pct"
  };
  const OWNED_ATTR = "data-rhlx-owned";
  const VALUE_ATTR = "data-rhlx-value";
  const PERCENT_COLUMN_WIDTH = "7ch";
  const NEW_YORK_TIME_ZONE = "America/New_York";
  const MAX_CLOSE_POINT_DISTANCE_MINUTES = 5;

  const previousClosePerformance = {
    closeValue: null,
    closeLabel: "",
    updatedAt: 0
  };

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

  function parseNumericAmount(value) {
    if (value === null || value === undefined) {
      return null;
    }

    const n = Number(String(value).replace(/,/g, ""));
    return Number.isFinite(n) ? n : null;
  }

  function parseTimeLabelMinutes(label) {
    const match = normalizeText(label).match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) {
      return null;
    }

    let hour = Number(match[1]) % 12;
    if (match[3].toUpperCase() === "PM") {
      hour += 12;
    }

    return hour * 60 + Number(match[2]);
  }

  function getZonedParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      weekday: "short",
      hourCycle: "h23"
    }).formatToParts(date);

    return Object.fromEntries(parts.map((part) => [part.type, part.value]));
  }

  function getTimeZoneOffsetMs(date, timeZone) {
    const parts = getZonedParts(date, timeZone);
    const zonedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );

    return zonedAsUtc - date.getTime();
  }

  function makeDateInTimeZone(year, month, day, hour, minute, second, timeZone) {
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
    let candidate = new Date(utcGuess - getTimeZoneOffsetMs(new Date(utcGuess), timeZone));
    candidate = new Date(utcGuess - getTimeZoneOffsetMs(candidate, timeZone));
    return candidate;
  }

  function dateKey(year, month, day) {
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function addDaysToYmd(year, month, day, days) {
    const date = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0));
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate()
    };
  }

  function nthWeekdayOfMonth(year, month, weekday, n) {
    const first = new Date(Date.UTC(year, month - 1, 1, 12, 0, 0));
    const offset = (weekday - first.getUTCDay() + 7) % 7;
    return 1 + offset + (n - 1) * 7;
  }

  function lastWeekdayOfMonth(year, month, weekday) {
    const last = new Date(Date.UTC(year, month, 0, 12, 0, 0));
    return last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7);
  }

  function observedFixedHoliday(year, month, day) {
    const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const weekday = date.getUTCDay();
    if (weekday === 6) {
      return addDaysToYmd(year, month, day, -1);
    }
    if (weekday === 0) {
      return addDaysToYmd(year, month, day, 1);
    }
    return { year, month, day };
  }

  function easterSundayYmd(year) {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return { year, month, day };
  }

  function nyseHolidayKeysForYear(year) {
    const keys = new Set();
    const add = (ymd) => keys.add(dateKey(ymd.year, ymd.month, ymd.day));
    const easter = easterSundayYmd(year);

    add(observedFixedHoliday(year, 1, 1));
    add({ year, month: 1, day: nthWeekdayOfMonth(year, 1, 1, 3) }); // Martin Luther King Jr. Day
    add({ year, month: 2, day: nthWeekdayOfMonth(year, 2, 1, 3) }); // Washington's Birthday
    add(addDaysToYmd(easter.year, easter.month, easter.day, -2)); // Good Friday
    add({ year, month: 5, day: lastWeekdayOfMonth(year, 5, 1) }); // Memorial Day
    add(observedFixedHoliday(year, 6, 19)); // Juneteenth
    add(observedFixedHoliday(year, 7, 4)); // Independence Day
    add({ year, month: 9, day: nthWeekdayOfMonth(year, 9, 1, 1) }); // Labor Day
    add({ year, month: 11, day: nthWeekdayOfMonth(year, 11, 4, 4) }); // Thanksgiving
    add(observedFixedHoliday(year, 12, 25)); // Christmas

    return keys;
  }

  function isNyseHoliday(year, month, day) {
    const key = dateKey(year, month, day);
    return (
      nyseHolidayKeysForYear(year - 1).has(key) ||
      nyseHolidayKeysForYear(year).has(key) ||
      nyseHolidayKeysForYear(year + 1).has(key)
    );
  }

  function isTradingDayYmd(year, month, day) {
    const weekday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0)).getUTCDay();
    return weekday !== 0 && weekday !== 6 && !isNyseHoliday(year, month, day);
  }

  function getMostRecentTradingClose(now = new Date()) {
    const eastern = getZonedParts(now, NEW_YORK_TIME_ZONE);
    let year = Number(eastern.year);
    let month = Number(eastern.month);
    let day = Number(eastern.day);
    const easternMinutes = Number(eastern.hour) * 60 + Number(eastern.minute);

    if (!isTradingDayYmd(year, month, day) || easternMinutes < 16 * 60) {
      ({ year, month, day } = addDaysToYmd(year, month, day, -1));
    }

    for (let i = 0; i < 14; i += 1) {
      if (isTradingDayYmd(year, month, day)) {
        const closeDate = makeDateInTimeZone(year, month, day, 16, 0, 0, NEW_YORK_TIME_ZONE);
        const localLabel = new Intl.DateTimeFormat("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true
        }).format(closeDate);

        return {
          year,
          month,
          day,
          closeDate,
          localLabel,
          localMinutes: closeDate.getHours() * 60 + closeDate.getMinutes()
        };
      }
      ({ year, month, day } = addDaysToYmd(year, month, day, -1));
    }

    return null;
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

  function getPrimaryPortfolioPoints(data) {
    if (!data || !Array.isArray(data.lines)) {
      return [];
    }

    const line = data.lines.find((entry) => entry?.is_primary) || data.lines[0];
    const segments = Array.isArray(line?.segments) ? line.segments : [];
    return segments.flatMap((segment) => (Array.isArray(segment?.points) ? segment.points : []));
  }

  function getPointNetWorth(point) {
    return parseNumericAmount(point?.cursor_data?.price_chart_data?.dollar_value?.amount);
  }

  function getPointLabelMinutes(point) {
    return parseTimeLabelMinutes(point?.cursor_data?.label?.value);
  }

  function selectPreviousClosePoint(points, closeInfo) {
    if (!points.length || !closeInfo) {
      return null;
    }

    const candidates = points
      .map((point, index) => {
        const value = getPointNetWorth(point);
        const minutes = getPointLabelMinutes(point);
        return {
          index,
          point,
          value,
          minutes,
          distance: Number.isFinite(minutes) ? Math.abs(minutes - closeInfo.localMinutes) : Infinity
        };
      })
      .filter((entry) => Number.isFinite(entry.value) && Number.isFinite(entry.minutes))
      .sort((a, b) => a.distance - b.distance || a.index - b.index);

    const nearest = candidates[0] || null;
    if (!nearest || nearest.distance > MAX_CLOSE_POINT_DISTANCE_MINUTES) {
      return null;
    }

    return nearest;
  }

  function handlePortfolioPerformanceResponse(data) {
    const closeInfo = getMostRecentTradingClose();
    const points = getPrimaryPortfolioPoints(data);
    const closePoint = selectPreviousClosePoint(points, closeInfo);
    if (!closePoint || !Number.isFinite(closePoint.value) || closePoint.value === 0) {
      clearPreviousClosePerformance();
      return;
    }

    previousClosePerformance.closeValue = closePoint.value;
    previousClosePerformance.closeLabel = closeInfo.localLabel;
    previousClosePerformance.updatedAt = Date.now();
    scheduleRun();
  }

  function isPortfolioPerformanceUrl(url) {
    const value = String(url || "");
    return (
      /bonfire\.robinhood\.com\/portfolio\/performance\//.test(value) &&
      /chart_type=historical_portfolio/.test(value) &&
      /display_span=day/.test(value)
    );
  }

  function installPortfolioPerformanceObserver() {
    if (window.__rhlxPortfolioPerformanceObserverInstalled) {
      return;
    }
    window.__rhlxPortfolioPerformanceObserverInstalled = true;

    const originalFetch = window.fetch;
    window.fetch = async function rhlxFetchObserver(input, init) {
      const response = await originalFetch.apply(this, arguments);
      try {
        const url = typeof input === "string" ? input : input?.url;
        if (isPortfolioPerformanceUrl(url)) {
          response.clone().json().then(handlePortfolioPerformanceResponse).catch(() => {});
        }
      } catch {
        // Chart observation is optional; never break Robinhood's own request flow.
      }
      return response;
    };

    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function rhlxXhrOpen(method, url) {
      this.__rhlxUrl = url;
      return originalOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function rhlxXhrSend() {
      this.addEventListener("load", function onLoad() {
        try {
          if (!isPortfolioPerformanceUrl(this.__rhlxUrl)) {
            return;
          }
          const contentType = this.getResponseHeader("content-type") || "";
          if (contentType.includes("json") && typeof this.responseText === "string") {
            handlePortfolioPerformanceResponse(JSON.parse(this.responseText));
          }
        } catch {
          // Observation failures should fail closed and leave the existing UI untouched.
        }
      });
      return originalSend.apply(this, arguments);
    };
  }

  function findTopPerformanceAnchor() {
    const buttons = Array.from(document.querySelectorAll("button")).filter(isVisible);
    const topButtons = buttons
      .map((button) => ({
        button,
        text: normalizeText(textContentWithoutOwned(button)).toLowerCase(),
        rect: button.getBoundingClientRect()
      }))
      .filter(({ rect }) => rect.top >= 0 && rect.top < 90);

    return (
      topButtons.find(({ text }) => text.includes("market closed"))?.button ||
      topButtons.find(({ text }) => text.includes("today") && text.includes("%"))?.button ||
      null
    );
  }

  function ensurePreviousClosePerformanceNode() {
    let node = document.querySelector(`.${CLASS.closePerformance}[${OWNED_ATTR}="1"]`);
    const anchor = findTopPerformanceAnchor();
    if (!anchor) {
      return null;
    }

    if (!node) {
      node = document.createElement("span");
      node.className = CLASS.closePerformance;
      markOwned(node);
    }

    if (node.previousElementSibling !== anchor) {
      anchor.insertAdjacentElement("afterend", node);
    }

    return node;
  }

  function updatePreviousClosePerformance(netWorth) {
    const { closeValue, closeLabel } = previousClosePerformance;
    if (!Number.isFinite(netWorth) || !Number.isFinite(closeValue) || closeValue === 0) {
      removePreviousClosePerformanceNode();
      return;
    }

    const node = ensurePreviousClosePerformanceNode();
    if (!node) {
      return;
    }

    const pct = ((netWorth - closeValue) / closeValue) * 100;
    const direction = pct > 0 ? "positive" : pct < 0 ? "negative" : "flat";
    const sign = pct > 0 ? "+" : "";
    const text = `vs 4pm ET ${sign}${pct.toFixed(2)}%`;

    if (node.textContent !== text) {
      node.textContent = text;
    }
    node.dataset.rhlxDirection = direction;
    node.title = `Portfolio performance versus the most recent trading-day 4:00 PM ET close (${closeLabel} local chart point).`;
  }

  function removePreviousClosePerformanceNode() {
    const node = document.querySelector(`.${CLASS.closePerformance}[${OWNED_ATTR}="1"]`);
    if (node) {
      node.remove();
    }
  }

  function clearPreviousClosePerformance() {
    previousClosePerformance.closeValue = null;
    previousClosePerformance.closeLabel = "";
    previousClosePerformance.updatedAt = 0;
    removePreviousClosePerformanceNode();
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
    updatePreviousClosePerformance(netWorth);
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

  installPortfolioPerformanceObserver();

  const observer = new MutationObserver(() => scheduleRun());
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true
  });

  window.setInterval(() => scheduleRun(), 2500);
  window.addEventListener("load", () => scheduleRun());

  scheduleRun();
})();
