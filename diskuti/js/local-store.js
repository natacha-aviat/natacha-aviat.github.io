import { createCode, normalizeCode, sha256 } from "./code.js";
import {
  accountByHash,
  claimProposal,
  closeBetween,
  createAccount,
  createProposal,
  emptyDb,
  listProposals,
  listRecent,
  seed,
  sendMessage,
  threadView,
  waitingProposal,
} from "./logic.js";

const DB_KEY = "diskuti.db";
const SESSION_KEY = "diskuti.session";
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("diskuti");

function readDb() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DB_KEY) || "");
    return seed(parsed);
  } catch {
    return seed(emptyDb());
  }
}

function uid(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function createLocalStore() {
  let db = readDb();
  let session = null;
  const listeners = new Set();
  try {
    session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
  } catch {
    session = null;
  }

  function write() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    channel?.postMessage("sync");
    listeners.forEach((listener) => listener());
  }

  function reload() {
    db = readDb();
    listeners.forEach((listener) => listener());
  }

  channel?.addEventListener("message", reload);
  window.addEventListener("storage", (event) => {
    if (event.key === DB_KEY) reload();
  });

  function me() {
    if (!session) return null;
    const account = db.accounts[session.id];
    if (!account || account.banned) return null;
    return { ...account, code: session.code };
  }

  return {
    mode: "local",
    me,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async createAccount() {
      const code = createCode();
      const id = uid("account");
      createAccount(db, id, await sha256(code));
      session = { id, code, saved: false };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      write();
      return code;
    },
    async enter(code) {
      const account = accountByHash(db, await sha256(normalizeCode(code)));
      if (!account || account.banned || !account.codeHash) return null;
      session = { id: account.id, code: normalizeCode(code), saved: true };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      account.lastSeen = Date.now();
      write();
      return me();
    },
    markSaved() {
      if (!session) return;
      session.saved = true;
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    },
    saved() {
      return Boolean(session?.saved);
    },
    async touch() {
      const account = me();
      if (!account) return;
      db.accounts[account.id].lastSeen = Date.now();
      write();
    },
    async setLanguage(language) {
      const account = me();
      if (!account) return;
      db.accounts[account.id].readingLanguage = language;
      write();
    },
    async proposals() {
      const account = me();
      if (!account) return [];
      return listProposals(db, account.id);
    },
    async recent() {
      const account = me();
      if (!account) return [];
      return listRecent(db, account.id);
    },
    async claim(proposalId) {
      const account = me();
      if (!account) return { error: "forbidden" };
      const result = claimProposal(db, account.id, proposalId, uid("thread"), uid("message"));
      if (!result.error) write();
      return result;
    },
    async createProposal(text) {
      const account = me();
      if (!account) return { error: "forbidden" };
      const result = createProposal(db, account.id, text, uid("proposal"));
      if (!result.error) write();
      return result;
    },
    async thread(threadId) {
      const account = me();
      if (!account) return null;
      return threadView(db, account.id, threadId);
    },
    async waiting(proposalId) {
      const account = me();
      if (!account) return null;
      return waitingProposal(db, account.id, proposalId);
    },
    async send(threadId, text) {
      const account = me();
      if (!account) return { error: "forbidden" };
      const result = sendMessage(db, account.id, threadId, text, uid("message"));
      if (!result.error) write();
      return result;
    },
    async setTyping(threadId, on) {
      const account = me();
      if (!account || !db.threads[threadId]) return;
      db.typing[threadId] = db.typing[threadId] || {};
      if (on) db.typing[threadId][account.id] = Date.now();
      else delete db.typing[threadId][account.id];
      write();
    },
    async rememberTranslation(messageId, language, text) {
      db.translations[`${messageId}:${language}`] = text;
      write();
    },
    async block(threadId) {
      const account = me();
      const view = account && threadView(db, account.id, threadId);
      if (!view) return;
      closeBetween(db, account.id, view.otherId);
      write();
    },
    async report(threadId) {
      const account = me();
      if (!account || !db.threads[threadId]) return;
      db.reports.push({ id: uid("report"), reporterId: account.id, threadId, createdAt: Date.now() });
      write();
    },
  };
}
