import assert from "node:assert/strict";
import {
  claimProposal,
  createAccount,
  createProposal,
  emptyDb,
  listProposals,
  seed,
  sendMessage,
} from "./logic.js";

const now = 1_000_000_000_000;
const db = seed(emptyDb(), now);
createAccount(db, "me", "hash", now);

const shown = listProposals(db, "me", now);
assert.equal(shown.length, 3);
assert.equal(shown[0].body, "I would like to know how a title arrives, if it arrives at all.");

const created = createProposal(db, "me", "I would like to know how a room holds a silence.", "mine", now);
assert.equal(created.proposal.status, "open");
assert.equal(listProposals(db, "me", now).some((item) => item.id === "mine"), false);

createAccount(db, "other", "other-hash", now);
const before = listProposals(db, "other", now);
assert.equal(before.some((item) => item.id === "mine"), false);
claimProposal(db, "other", before[0].id, "thread-seed", "message-seed", now);
assert.equal(listProposals(db, "other", now).some((item) => item.id === "mine"), true);

const claimed = claimProposal(db, "other", "mine", "thread-1", "message-1", now);
assert.equal(claimed.thread.responderId, "other");
assert.equal(db.proposals.mine.status, "claimed");
assert.equal(claimProposal(db, "me", "mine", "thread-2", "message-2", now).error, "unavailable");

const sent = sendMessage(db, "other", "thread-1", "Leave it open.", "message-2", now + 1000);
assert.equal(sent.message.body, "Leave it open.");
assert.equal(sendMessage(db, "stranger", "thread-1", "no", "message-3", now).error, "forbidden");

console.log("logic ok");
