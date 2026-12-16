function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || "");
}

async function accountToBan(body) {
  if (isUuid(body.accountId)) return body.accountId;
  const code = String(body.code || "").trim().toLowerCase();
  if (!/^[a-z0-9]{8}$/.test(code)) return null;
  const lookup = await rest("rpc/account_id_for_code", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ session_code: code }),
  });
  if (!lookup.ok) return null;
  const id = await lookup.json();
  return isUuid(id) ? id : null;
}

function allowed(request) {
  const secret = process.env.DISKUTI_ADMIN_SECRET;
  const header = request.headers.authorization || "";
  return Boolean(secret) && header === `Bearer ${secret}`;
}

async function rest(path, options = {}) {
  const response = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal",
      ...(options.headers || {}),
    },
  });
  return response;
}

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).end();
    return;
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    response.status(503).json({ error: "missing-supabase" });
    return;
  }
  if (!allowed(request)) {
    response.status(401).json({ error: "unauthorized" });
    return;
  }

  const action = request.body?.action;
  if (action === "ban") {
    const accountId = await accountToBan(request.body || {});
    if (!accountId) {
      response.status(404).json({ error: "unknown" });
      return;
    }
    const banned = await rest(`profiles?id=eq.${accountId}`, {
      method: "PATCH",
      body: JSON.stringify({ banned: true }),
    });
    if (!banned.ok) {
      response.status(500).json({ error: "ban" });
      return;
    }
    await rest(`threads?or=(author_id.eq.${accountId},responder_id.eq.${accountId})`, {
      method: "PATCH",
      body: JSON.stringify({ closed: true }),
    });
    await rest(`proposals?author_id=eq.${accountId}&status=eq.open`, {
      method: "PATCH",
      body: JSON.stringify({ status: "closed" }),
    });
    response.status(200).json({ ok: true });
    return;
  }

  const listed = await rest(
    "reports?select=id,created_at,reporter_id,thread_id,threads(author_id,responder_id)&order=created_at.desc&limit=50",
    { headers: { Prefer: "return=representation" } },
  );
  if (!listed.ok) {
    response.status(500).json({ error: "reports" });
    return;
  }
  response.status(200).json({ reports: await listed.json() });
}
