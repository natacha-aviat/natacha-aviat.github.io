import { ago, detectLanguage } from "./code.js";
import { publicConfig } from "./public-config.js";
import { createLocalStore } from "./local-store.js";

const ui = {
  view: "empty",
  threadId: null,
  proposalId: null,
  flash: "",
};

const memory = new Map();
let store;
let typingTimer = 0;
let filling = false;

const $ = (selector) => document.querySelector(selector);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character]));
}

function languageOf(account) {
  return account?.readingLanguage || account?.reading_language || "en";
}

function screen(name) {
  document.body.dataset.screen = name;
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.panel !== name;
  });
}

function closeNav() {
  document.body.classList.remove("nav-open");
  $(".shade").hidden = true;
}

async function openStore() {
  if (publicConfig.supabaseUrl && publicConfig.supabaseAnonKey) {
    const { createSupabaseStore } = await import("./supabase-store.js");
    const remote = createSupabaseStore(publicConfig);
    await remote.restore();
    return remote;
  }
  return createLocalStore();
}

async function boot() {
  store = await openStore();
  store.subscribe(() => {
    if (document.body.dataset.screen === "app") render();
  });
  bind();
  const account = store.me();
  if (account && (store.saved() || store.mode === "supabase")) {
    screen("app");
    await render();
    return;
  }
  if (account) {
    $("#new-code").textContent = account.code;
    screen("save");
    return;
  }
  screen("gate");
}

function bind() {
  $("#age").addEventListener("change", () => {
    $("#enter").disabled = !$("#age").checked;
  });
  $("#enter").addEventListener("click", async () => {
    const code = await store.createAccount();
    $("#new-code").textContent = code;
    screen("save");
  });
  $("#have-code").addEventListener("click", () => {
    $("#code-error").hidden = true;
    screen("return");
  });
  $("#back-gate").addEventListener("click", () => screen("gate"));
  $("#saved").addEventListener("click", async () => {
    store.markSaved();
    screen("app");
    await render();
  });
  $("#return-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const account = await store.enter($("#code-input").value);
    $("#code-error").hidden = Boolean(account);
    if (!account) return;
    screen("app");
    await render();
  });
  $("#new-chat").addEventListener("click", async () => {
    ui.view = "empty";
    ui.threadId = null;
    ui.proposalId = null;
    closeNav();
    await render();
  });
  $("#offers").addEventListener("click", (event) => openOffer(event));
  $("#cards").addEventListener("click", (event) => openOffer(event));
  $("#recent").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-kind]");
    if (!button) return;
    ui.view = button.dataset.kind === "waiting" ? "waiting" : "thread";
    ui.proposalId = button.dataset.kind === "waiting" ? button.dataset.id : null;
    ui.threadId = button.dataset.kind === "thread" ? button.dataset.id : null;
    closeNav();
    await render();
  });
  $("[data-open]").addEventListener("click", () => {
    document.body.classList.add("nav-open");
    $(".shade").hidden = false;
  });
  $(".shade").addEventListener("click", closeNav);
  $("#composer").addEventListener("submit", onSubmit);
  $("#write").addEventListener("input", () => {
    if (ui.view !== "thread" || !ui.threadId) return;
    store.setTyping(ui.threadId, true);
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => store.setTyping(ui.threadId, false), 1500);
  });
  $("#language").addEventListener("change", async () => {
    await store.setLanguage($("#language").value);
    memory.clear();
    await render();
  });
  $("#block").addEventListener("click", async () => {
    if (!ui.threadId) return;
    await store.block(ui.threadId);
    await render();
  });
  $("#report").addEventListener("click", async () => {
    if (!ui.threadId) return;
    await store.report(ui.threadId);
    ui.flash = "Reported.";
    await render();
    setTimeout(() => {
      ui.flash = "";
      render();
    }, 1600);
  });
  setInterval(() => {
    if (document.body.dataset.screen === "app") store.touch();
  }, 20000);
}

async function openOffer(event) {
  const button = event.target.closest("[data-proposal]");
  if (!button) return;
  const result = await store.claim(button.dataset.proposal);
  if (result.error || !result.thread) {
    ui.view = "empty";
    await render();
    return;
  }
  ui.view = "thread";
  ui.threadId = result.thread.id;
  ui.proposalId = null;
  closeNav();
  await render();
}

async function onSubmit(event) {
  event.preventDefault();
  const text = $("#write").value;
  if (!text.trim()) return;
  if (ui.view === "thread" && ui.threadId) {
    const result = await store.send(ui.threadId, text);
    if (!result.error) $("#write").value = "";
    await store.setTyping(ui.threadId, false);
    await render();
    return;
  }
  if (ui.view === "waiting") return;
  const result = await store.createProposal(text);
  if (result.error) return;
  $("#write").value = "";
  ui.view = "waiting";
  ui.proposalId = result.proposal.id;
  ui.threadId = null;
  await render();
}

function proposalButton(proposal, className) {
  return `<button type="button" class="${className}" data-proposal="${escapeHtml(proposal.id)}">
    <span class="${className.includes("card") ? "card-text" : "excerpt"}">${escapeHtml(proposal.body)}</span>
    <span class="meta">A human · ${escapeHtml(ago(proposal.createdAt))}</span>
  </button>`;
}

async function render() {
  const account = store.me();
  if (!account) return;
  $("#session-code").textContent = account.code || "";
  if ($("#language").value !== languageOf(account)) $("#language").value = languageOf(account);

  const proposals = await store.proposals();
  const proposalHtml = proposals.map((proposal) => proposalButton(proposal, "thread offer")).join("");
  const cardHtml = proposals.map((proposal) => proposalButton(proposal, "card")).join("");
  $("#offers").innerHTML = proposalHtml || `<p class="meta side-empty">Nothing waiting.</p>`;
  $("#cards").innerHTML = cardHtml || `<p class="meta">Nothing waiting. Write below.</p>`;

  const recent = await store.recent();
  $("#recent").innerHTML = recent.map((item) => `
    <button type="button" class="thread${item.kind === "thread" && item.id === ui.threadId ? " is-current" : ""}" data-kind="${item.kind}" data-id="${escapeHtml(item.id)}">
      <span class="excerpt">${escapeHtml(item.excerpt)}</span>
      <span class="meta">${escapeHtml(item.presence)}</span>
    </button>
  `).join("") || `<p class="meta side-empty">No chats yet.</p>`;

  document.body.dataset.view = ui.view;
  if (ui.view === "thread" && ui.threadId) await renderThread(account);
  if (ui.view === "waiting" && ui.proposalId) await renderWaiting();
  if (ui.view === "empty") {
    $("#presence").textContent = "";
  }
}

async function renderWaiting() {
  const proposal = await store.waiting(ui.proposalId);
  if (!proposal) {
    ui.view = "empty";
    ui.proposalId = null;
    await render();
    return;
  }
  $("#waiting-text").textContent = proposal.body;
  $("#presence").textContent = "Waiting for a human.";
  $("#write").disabled = false;
}

async function renderThread(account) {
  const view = await store.thread(ui.threadId);
  if (!view) {
    ui.view = "empty";
    ui.threadId = null;
    await render();
    return;
  }
  $("#presence").textContent = ui.flash || view.presence;
  const closed = view.presence === "This conversation is closed.";
  $("#write").disabled = closed;
  $("#block").hidden = closed;
  const language = languageOf(account);
  $("#messages").innerHTML = view.messages.map((message) => {
    const translated = message.mine ? "" : translationHtml(message, language);
    return `<article class="turn${message.mine ? " mine" : ""}">
      <p class="speaker">${message.mine ? "You" : "A human"}</p>
      <p class="said">${escapeHtml(message.body)}</p>
      ${translated}
    </article>`;
  }).join("");
  const scroller = $(".scroll");
  scroller.scrollTop = scroller.scrollHeight;
  if (!filling) fillTranslations(view.messages, language);
}

function translationHtml(message, language) {
  if (detectLanguage(message.body) === language) return "";
  const text = message.translations?.[language] || memory.get(`${message.id}:${language}`);
  if (!text) return "";
  return `<div class="translation"><p class="label">Translation</p><p>${escapeHtml(text)}</p></div>`;
}

async function fillTranslations(messages, language) {
  const missing = messages.filter((message) => {
    if (message.mine || detectLanguage(message.body) === language) return false;
    return !(message.translations?.[language] || memory.has(`${message.id}:${language}`));
  });
  if (!missing.length) return;
  filling = true;
  await Promise.all(missing.map(async (message) => {
    const text = await requestTranslation(message.body, language);
    memory.set(`${message.id}:${language}`, text || "");
    if (text) await store.rememberTranslation(message.id, language, text);
  }));
  filling = false;
  if (ui.view === "thread") render();
}

async function requestTranslation(text, target) {
  try {
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, target }),
    });
    if (!response.ok) return "";
    const payload = await response.json();
    return payload.text || "";
  } catch {
    return "";
  }
}

boot();
