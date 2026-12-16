export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).end();
    return;
  }

  const key = process.env.DEEPL_API_KEY;
  const text = String(request.body?.text || "").trim();
  const target = String(request.body?.target || "en").toUpperCase();
  if (!key) {
    response.status(503).json({ error: "missing-key" });
    return;
  }
  if (!text || text.length > 4000 || !["EN", "FR", "DE", "ES"].includes(target)) {
    response.status(400).json({ error: "bad-request" });
    return;
  }

  const endpoint = key.endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";
  const payload = new URLSearchParams({ text, target_lang: target });
  const translated = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `DeepL-Auth-Key ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: payload,
  });
  if (!translated.ok) {
    response.status(502).json({ error: "translate" });
    return;
  }
  const json = await translated.json();
  response.status(200).json({ text: json.translations?.[0]?.text || "" });
}
