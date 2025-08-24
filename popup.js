const listEl = document.getElementById("list");
const clearBtn = document.getElementById("clearBtn");
const saveKeyBtn = document.getElementById("saveKeyBtn");
const exportBtn = document.getElementById("exportBtn");

async function load() {
  const { highlights = [] } = await chrome.storage.local.get([
    "highlights",
    "openaiApiKey",
  ]);
  render(highlights);
  prepareExport(highlights);
}

function prepareExport(highlights) {
  const blob = new Blob([JSON.stringify(highlights, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  exportBtn.href = url;
}

function render(highlights) {
  listEl.innerHTML = "";
  if (!highlights.length) {
    const empty = document.createElement("div");
    empty.style.padding = "8px";
    empty.style.color = "#666";
    empty.textContent =
      "No highlights yet. Select text on any page to save one.";
    listEl.appendChild(empty);
    return;
  }

  for (const h of highlights) {
    const card = document.createElement("div");
    card.className = "card";

    const text = document.createElement("div");
    text.className = "text";
    text.textContent = `“${h.text}”`;
    card.appendChild(text);

    if (h.context && h.context !== h.text) {
      const ctx = document.createElement("div");
      ctx.className = "text";
      ctx.style.opacity = 0.8;
      ctx.textContent =
        h.context.length > 200 ? h.context.slice(0, 200) + "…" : h.context;
      card.appendChild(ctx);
    }

    const meta = document.createElement("div");
    meta.className = "meta";
    const d = new Date(h.createdAt);
    meta.textContent = `${h.title || ""} — ${
      new URL(h.url).hostname
    } — ${d.toLocaleString()}`;
    card.appendChild(meta);

    const row = document.createElement("div");
    row.className = "row";

    const link = document.createElement("a");
    link.className = "small";
    link.href = h.url;
    link.target = "_blank";
    link.textContent = "Open page";

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.addEventListener("click", async () => {
      const { highlights = [] } = await chrome.storage.local.get("highlights");
      const filtered = highlights.filter((x) => x.id !== h.id);
      await chrome.storage.local.set({ highlights: filtered });
      render(filtered);
      prepareExport(filtered);
    });

    row.appendChild(link);
    row.appendChild(del);
    card.appendChild(row);

    listEl.appendChild(card);
  }
}

clearBtn.addEventListener("click", async () => {
  if (!confirm("Delete all highlights?")) return;
  await chrome.storage.local.set({ highlights: [] });
  render([]);
  prepareExport([]);
});

saveKeyBtn?.addEventListener("click", async () => {
  await chrome.storage.local.set({ openaiApiKey: apiKeyInput.value.trim() });
  alert("API key saved locally.");
});

load();
