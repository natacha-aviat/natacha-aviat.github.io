const SEEDS = [
  ["seed-a", "I would like to know how you decide a story is finished.", 0],
  ["seed-b", "Would you read this opening and tell me where it slips?", 4 * 60 * 1000],
  ["seed-c", "I would like to know how a title arrives, if it arrives at all.", 12 * 60 * 1000],
];

export function emptyDb() {
  return {
    accounts: {},
    proposals: {},
    threads: {},
    messages: {},
    translations: {},
    blocks: [],
    reports: [],
    typing: {},
    seeded: false,
  };
}

export function seed(db, now = Date.now()) {
  if (db.seeded) return db;
  for (const [id, body, age] of SEEDS) {
    db.accounts[id] = {
      id,
      codeHash: null,
      readingLanguage: "en",
      banned: false,
      lastSeen: now - 86400000,
      createdAt: now - age,
    };
    const proposalId = `seed-${id}`;
    db.proposals[proposalId] = {
      id: proposalId,
      authorId: id,
      body,
      status: "open",
      createdAt: now - age,
    };
  }
  db.seeded = true;
  return db;
}

function blocked(db, a, b) {
  return db.blocks.some(([left, right]) => (left === a && right === b) || (left === b && right === a));
}

export function createAccount(db, id, codeHash, now = Date.now()) {
  db.accounts[id] = {
    id,
    codeHash,
    readingLanguage: "en",
    banned: false,
    lastSeen: now,
    createdAt: now,
  };
  return db.accounts[id];
}

export function accountByHash(db, codeHash) {
  return Object.values(db.accounts).find((account) => account.codeHash === codeHash) || null;
}

export function listProposals(db, accountId, now = Date.now()) {
  return Object.values(db.proposals)
    .filter((proposal) => proposal.status === "open" && proposal.authorId !== accountId)
    .filter((proposal) => !blocked(db, accountId, proposal.authorId))
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, 3)
    .map((proposal) => ({ ...proposal, age: now - proposal.createdAt }));
}

export function listRecent(db, accountId, now = Date.now()) {
  const waiting = Object.values(db.proposals)
    .filter((proposal) => proposal.status === "open" && proposal.authorId === accountId)
    .map((proposal) => ({
      kind: "waiting",
      id: proposal.id,
      excerpt: proposal.body,
      createdAt: proposal.createdAt,
      presence: "Waiting for a human.",
    }));

  const threads = Object.values(db.threads)
    .filter((thread) => thread.authorId === accountId || thread.responderId === accountId)
    .map((thread) => {
      const otherId = thread.authorId === accountId ? thread.responderId : thread.authorId;
      const other = db.accounts[otherId];
      const messages = Object.values(db.messages).filter((message) => message.threadId === thread.id);
      const latest = messages.sort((a, b) => b.createdAt - a.createdAt)[0];
      let presence = "Offline";
      if (thread.closed) presence = "Closed";
      else if (isTyping(db, thread.id, otherId, now)) presence = "Typing";
      else if (other && now - other.lastSeen < 45000) presence = "Online";
      return {
        kind: "thread",
        id: thread.id,
        excerpt: latest ? latest.body : "",
        createdAt: latest ? latest.createdAt : thread.createdAt,
        presence,
      };
    });

  return [...waiting, ...threads].sort((a, b) => b.createdAt - a.createdAt);
}

function isTyping(db, threadId, accountId, now) {
  const at = db.typing[threadId]?.[accountId];
  return Boolean(at) && now - at < 3000;
}

export function createProposal(db, accountId, body, id, now = Date.now()) {
  const text = body.trim();
  if (!text || text.length > 4000) return { error: "empty" };
  if (db.accounts[accountId]?.banned) return { error: "banned" };
  db.proposals[id] = {
    id,
    authorId: accountId,
    body: text,
    status: "open",
    createdAt: now,
  };
  return { proposal: db.proposals[id] };
}

export function claimProposal(db, accountId, proposalId, threadId, messageId, now = Date.now()) {
  const proposal = db.proposals[proposalId];
  if (!proposal || proposal.status !== "open" || proposal.authorId === accountId) return { error: "unavailable" };
  if (blocked(db, accountId, proposal.authorId)) return { error: "unavailable" };
  if (db.accounts[accountId]?.banned) return { error: "banned" };
  proposal.status = "claimed";
  db.threads[threadId] = {
    id: threadId,
    proposalId,
    authorId: proposal.authorId,
    responderId: accountId,
    createdAt: now,
    closed: false,
    publishAuthor: false,
    publishResponder: false,
  };
  db.messages[messageId] = {
    id: messageId,
    threadId,
    authorId: proposal.authorId,
    body: proposal.body,
    createdAt: proposal.createdAt,
  };
  return { thread: db.threads[threadId] };
}

export function sendMessage(db, accountId, threadId, body, messageId, now = Date.now()) {
  const thread = db.threads[threadId];
  const text = body.trim();
  if (!thread || thread.closed) return { error: "closed" };
  if (thread.authorId !== accountId && thread.responderId !== accountId) return { error: "forbidden" };
  if (!text || text.length > 4000) return { error: "empty" };
  const otherId = thread.authorId === accountId ? thread.responderId : thread.authorId;
  if (blocked(db, accountId, otherId)) return { error: "closed" };
  db.messages[messageId] = {
    id: messageId,
    threadId,
    authorId: accountId,
    body: text,
    createdAt: now,
  };
  return { message: db.messages[messageId] };
}

export function threadView(db, accountId, threadId, now = Date.now()) {
  const thread = db.threads[threadId];
  if (!thread) return null;
  if (thread.authorId !== accountId && thread.responderId !== accountId) return null;
  const otherId = thread.authorId === accountId ? thread.responderId : thread.authorId;
  const other = db.accounts[otherId];
  const messages = Object.values(db.messages)
    .filter((message) => message.threadId === threadId)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((message) => ({
      ...message,
      mine: message.authorId === accountId,
      translations: translationsFor(db, message.id),
    }));
  let presence = "Offline";
  if (thread.closed || blocked(db, accountId, otherId)) presence = "This conversation is closed.";
  else if (isTyping(db, threadId, otherId, now)) presence = "Typing";
  else if (other && now - other.lastSeen < 45000) presence = "Online";
  return { thread, otherId, presence, messages };
}

function translationsFor(db, messageId) {
  const found = {};
  for (const [key, body] of Object.entries(db.translations)) {
    const [id, language] = key.split(":");
    if (id === messageId) found[language] = body;
  }
  return found;
}

export function closeBetween(db, accountId, otherId) {
  db.blocks.push([accountId, otherId]);
  for (const thread of Object.values(db.threads)) {
    const pair = [thread.authorId, thread.responderId];
    if (pair.includes(accountId) && pair.includes(otherId)) thread.closed = true;
  }
}

export function waitingProposal(db, accountId, proposalId) {
  const proposal = db.proposals[proposalId];
  if (!proposal || proposal.authorId !== accountId || proposal.status !== "open") return null;
  return proposal;
}
