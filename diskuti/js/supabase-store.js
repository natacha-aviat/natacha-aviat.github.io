import { emailFromCode, isOnline, normalizeCode } from "./code.js";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const CODE_KEY = "diskuti.code";

export function createSupabaseStore(config) {
  const supabase = createClient(config.supabaseUrl, config.supabaseAnonKey);
  let profile = null;
  let code = localStorage.getItem(CODE_KEY) || "";
  const listeners = new Set();
  let channel = null;

  function notify() {
    listeners.forEach((listener) => listener());
  }

  function me() {
    if (!profile || profile.banned) return null;
    return { ...profile, code };
  }

  async function loadProfile() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      profile = null;
      return null;
    }
    const { data: row } = await supabase.from("profiles").select("*").eq("id", data.session.user.id).single();
    profile = row;
    if (profile?.banned) {
      await supabase.auth.signOut();
      profile = null;
      return null;
    }
    return profile;
  }

  async function headers() {
    return {
      "Content-Type": "application/json",
      apikey: config.supabaseAnonKey,
      Authorization: `Bearer ${config.supabaseAnonKey}`,
    };
  }

  function listen() {
    channel?.unsubscribe();
    channel = supabase
      .channel("diskuti-changes")
      .on("postgres_changes", { event: "*", schema: "public" }, () => notify())
      .subscribe();
  }

  return {
    mode: "supabase",
    me,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async restore() {
      const row = await loadProfile();
      if (row) listen();
      return row;
    },
    async createAccount() {
      const response = await fetch(`${config.supabaseUrl}/functions/v1/account`, {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify({ action: "create" }),
      });
      if (!response.ok) throw new Error("create");
      const payload = await response.json();
      const entered = await this.enter(payload.code);
      if (!entered) throw new Error("enter");
      return payload.code;
    },
    async enter(nextCode) {
      const cleaned = normalizeCode(nextCode);
      const { error } = await supabase.auth.signInWithPassword({
        email: await emailFromCode(cleaned),
        password: cleaned,
      });
      if (error) return null;
      code = cleaned;
      localStorage.setItem(CODE_KEY, cleaned);
      const row = await loadProfile();
      if (!row) return null;
      listen();
      await this.touch();
      return me();
    },
    markSaved() {},
    saved() {
      return true;
    },
    async touch() {
      if (!me()) return;
      await supabase.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", profile.id);
    },
    async setLanguage(language) {
      if (!me()) return;
      await supabase.from("profiles").update({ reading_language: language }).eq("id", profile.id);
      profile.readingLanguage = language;
      profile.reading_language = language;
      notify();
    },
    async proposals() {
      const account = me();
      if (!account) return [];
      const { data: blocks } = await supabase.from("blocks").select("blocker_id, blocked_id");
      const blocked = new Set(
        (blocks || [])
          .filter((row) => row.blocker_id === account.id || row.blocked_id === account.id)
          .map((row) => (row.blocker_id === account.id ? row.blocked_id : row.blocker_id)),
      );
      const { data } = await supabase
        .from("proposals")
        .select("id, author_id, body, created_at, status")
        .eq("status", "open")
        .order("created_at", { ascending: true })
        .limit(12);
      return (data || [])
        .filter((row) => row.author_id !== account.id && !blocked.has(row.author_id))
        .slice(0, 3)
        .map((row) => ({
          id: row.id,
          authorId: row.author_id,
          body: row.body,
          createdAt: Date.parse(row.created_at),
        }));
    },
    async recent() {
      const account = me();
      if (!account) return [];
      const { data: mine } = await supabase
        .from("proposals")
        .select("id, body, created_at")
        .eq("author_id", account.id)
        .eq("status", "open");
      const waiting = (mine || []).map((row) => ({
        kind: "waiting",
        id: row.id,
        excerpt: row.body,
        createdAt: Date.parse(row.created_at),
        presence: "Waiting for a human.",
      }));
      const { data: threads } = await supabase.from("threads").select("id, author_id, responder_id, created_at, closed");
      const ids = (threads || []).map((thread) => thread.id);
      const otherIds = (threads || []).map((thread) => (thread.author_id === account.id ? thread.responder_id : thread.author_id));
      const { data: messages } = ids.length
        ? await supabase.from("messages").select("thread_id, body, created_at").in("thread_id", ids)
        : { data: [] };
      const { data: people } = otherIds.length
        ? await supabase.from("profiles").select("id, last_seen").in("id", otherIds)
        : { data: [] };
      const seen = Object.fromEntries((people || []).map((person) => [person.id, person.last_seen]));
      const open = (threads || []).map((thread) => {
        const latest = (messages || [])
          .filter((message) => message.thread_id === thread.id)
          .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
        const otherId = thread.author_id === account.id ? thread.responder_id : thread.author_id;
        let presence = "Offline";
        if (thread.closed) presence = "Closed";
        else if (isOnline(Date.parse(seen[otherId] || 0))) presence = "Online";
        return {
          kind: "thread",
          id: thread.id,
          excerpt: latest?.body || "",
          createdAt: latest ? Date.parse(latest.created_at) : Date.parse(thread.created_at),
          presence,
        };
      });
      return [...waiting, ...open].sort((a, b) => b.createdAt - a.createdAt);
    },
    async claim(proposalId) {
      const { data, error } = await supabase.rpc("claim_proposal", { proposal: proposalId });
      if (error) return { error: "unavailable" };
      notify();
      return { thread: { id: data } };
    },
    async createProposal(text) {
      const account = me();
      if (!account) return { error: "forbidden" };
      const { data, error } = await supabase
        .from("proposals")
        .insert({ author_id: account.id, body: text.trim() })
        .select("id, body, created_at")
        .single();
      if (error) return { error: "empty" };
      notify();
      return { proposal: { id: data.id, body: data.body, createdAt: Date.parse(data.created_at) } };
    },
    async thread(threadId) {
      const account = me();
      if (!account) return null;
      const { data: thread } = await supabase.from("threads").select("*").eq("id", threadId).single();
      if (!thread) return null;
      const otherId = thread.author_id === account.id ? thread.responder_id : thread.author_id;
      const { data: other } = await supabase.from("profiles").select("last_seen").eq("id", otherId).single();
      const { data: messages } = await supabase
        .from("messages")
        .select("id, author_id, body, created_at, translations(language, body)")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true });
      let presence = "Offline";
      if (thread.closed) presence = "This conversation is closed.";
      else if (isOnline(Date.parse(other?.last_seen || 0))) presence = "Online";
      return {
        thread: { ...thread, closed: thread.closed },
        otherId,
        presence,
        messages: (messages || []).map((message) => ({
          id: message.id,
          authorId: message.author_id,
          body: message.body,
          createdAt: Date.parse(message.created_at),
          mine: message.author_id === account.id,
          translations: Object.fromEntries((message.translations || []).map((item) => [item.language, item.body])),
        })),
      };
    },
    async waiting(proposalId) {
      const account = me();
      if (!account) return null;
      const { data } = await supabase.from("proposals").select("*").eq("id", proposalId).eq("author_id", account.id).eq("status", "open").single();
      return data ? { id: data.id, body: data.body } : null;
    },
    async send(threadId, text) {
      const account = me();
      if (!account) return { error: "forbidden" };
      const { error } = await supabase.from("messages").insert({ thread_id: threadId, author_id: account.id, body: text.trim() });
      if (error) return { error: "closed" };
      notify();
      return { message: true };
    },
    async setTyping() {},
    async rememberTranslation() {},
    async block(threadId) {
      const account = me();
      const view = await this.thread(threadId);
      if (!account || !view) return;
      await supabase.from("blocks").insert({ blocker_id: account.id, blocked_id: view.otherId });
      await supabase.from("threads").update({ closed: true }).eq("id", threadId);
      notify();
    },
    async report(threadId) {
      const account = me();
      if (!account) return;
      await supabase.from("reports").insert({ reporter_id: account.id, thread_id: threadId });
    },
  };
}

