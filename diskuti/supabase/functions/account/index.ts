import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, apikey",
};

function code() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join("");
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
  );
  const sessionCode = code();
  const hash = await sha256(sessionCode);
  const email = `${hash}@session.diskuti`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: sessionCode,
    email_confirm: true,
  });
  if (error || !data.user) {
    return new Response(JSON.stringify({ error: error?.message || "create" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  const { error: profileError } = await admin.from("profiles").insert({ id: data.user.id });
  if (profileError) {
    return new Response(JSON.stringify({ error: profileError.message }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ code: sessionCode }), {
    headers: { ...cors, "Content-Type": "application/json" },
  });
});
