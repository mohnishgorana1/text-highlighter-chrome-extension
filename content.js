(() => {
  let tooltipEl = null;

  function removeTooltip() {
    if (tooltipEl && tooltipEl.parentNode)
      tooltipEl.parentNode.removeChild(tooltipEl);
    tooltipEl = null;
  }

  function getSelectionText() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return "";
    return sel.toString();
  }

  function getSelectionRange() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    return sel.getRangeAt(0);
  }

  function placeTooltipNearRange(range) {
    const rect = range.getBoundingClientRect();

    // Tooltip BELOW selection with 8px gap
    const top = rect.bottom + window.scrollY + 8;
    const left = rect.left + window.scrollX;

    tooltipEl = document.createElement("div");
    tooltipEl.className = "hl-saver-tooltip";
    tooltipEl.innerHTML = `
    <span id="save-highlight-text">Save highlight?</span>
    <button class="hl-saver-btn save-btn" data-action="save">Save</button>
    <button class="hl-saver-btn cancel-btn" data-action="cancel">Cancel</button>
  `;

    document.documentElement.appendChild(tooltipEl);

    // Position tooltip
    tooltipEl.style.top = `${top}px`;
    tooltipEl.style.left = `${Math.max(left, window.scrollX + 8)}px`;

    tooltipEl.addEventListener("mousedown", (e) => e.preventDefault());
    tooltipEl.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.getAttribute("data-action");
      if (action === "cancel") {
        removeTooltip();
      } else if (action === "save") {
        await saveCurrentSelection();
        removeTooltip();
      }
    });
  }

  function highlightSelection(range) {
    const spanClass = "hl-saver-mark";

    if (
      range.startContainer === range.endContainer &&
      range.startContainer.nodeType === Node.TEXT_NODE
    ) {
      const span = document.createElement("span");
      span.className = spanClass;
      range.surroundContents(span);
      return;
    }

    const walker = document.createTreeWalker(
      range.commonAncestorContainer,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          const nodeRange = document.createRange();
          nodeRange.selectNodeContents(node);
          if (
            range.compareBoundaryPoints(Range.END_TO_START, nodeRange) >= 0 ||
            range.compareBoundaryPoints(Range.START_TO_END, nodeRange) <= 0
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    nodes.forEach((textNode) => {
      const span = document.createElement("span");
      span.className = spanClass;
      textNode.parentNode.replaceChild(span, textNode);
      span.appendChild(textNode);
    });
  }

  async function saveCurrentSelection() {
    const range = getSelectionRange();
    if (!range) return;
    const text = getSelectionText().trim();
    if (!text) return;

    // Try to capture a little context: nearest paragraph-ish text
    let context = "";
    try {
      const container =
        range.commonAncestorContainer.nodeType === 1
          ? range.commonAncestorContainer
          : range.commonAncestorContainer.parentElement;
      const block = container?.closest(
        "p, li, blockquote, td, th, article, section, div"
      );
      context = (block?.innerText || "").trim();
      if (context.length > 500) context = context.slice(0, 500) + "…";
    } catch (_) {}

    try {
      highlightSelection(range);
      window.getSelection()?.removeAllRanges();
    } catch (_) {
      window.getSelection()?.removeAllRanges();
    }

    const highlight = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      text,
      context,
      url: location.href,
      title: document.title,
      createdAt: new Date().toISOString(),
    };

    const { highlights = [] } = await chrome.storage.local.get("highlights");
    highlights.unshift(highlight);
    await chrome.storage.local.set({ highlights });
  }

  function shouldShowTooltip() {
    const text = getSelectionText();
    return text && text.trim().length > 0;
  }

  function onMouseUp() {
    removeTooltip();
    if (!shouldShowTooltip()) return;
    const range = getSelectionRange();
    if (!range || range.collapsed) return;
    placeTooltipNearRange(range);
  }

  // Hide tooltip on scroll or click elsewhere
  window.addEventListener("scroll", removeTooltip, { passive: true });
  document.addEventListener("mousedown", (e) => {
    if (tooltipEl && !tooltipEl.contains(e.target)) removeTooltip();
  });

  document.addEventListener("mouseup", () => {
    // Delay slightly so selection finishes updating
    setTimeout(onMouseUp, 10);
  });
})();
