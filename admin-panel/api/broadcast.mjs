export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Only POST allowed" });
  }

  const botToken = process.env.BOT_TOKEN;
  const expectedKey = process.env.ADMIN_KEY;

  if (!botToken || !expectedKey) {
    return res.status(503).json({ error: "Vercel'da BOT_TOKEN va ADMIN_KEY sozlanmagan." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const adminKey = String(body.adminKey || "");
    if (adminKey !== expectedKey) {
      return res.status(403).json({ error: "Admin kalit noto'g'ri." });
    }

    const text = String(body.text || "").trim().slice(0, 2000);
    const buttonText = String(body.buttonText || "").trim().slice(0, 40);
    const buttonUrl = String(body.buttonUrl || "").trim();
    const chatIds = Array.isArray(body.chatIds) ? body.chatIds.slice(0, 100) : [];

    if (!text || chatIds.length === 0) {
      return res.status(400).json({ error: "Matn va Telegram ID ro'yxati kerak." });
    }

    const replyMarkup = buttonText && buttonUrl.startsWith("https://")
      ? { inline_keyboard: [[{ text: buttonText, url: buttonUrl }]] }
      : undefined;

    let sent = 0;
    let failed = 0;

    for (const rawId of chatIds) {
      const id = String(rawId).replace(/\D/g, "");
      if (!id) continue;
      const payload = { chat_id: id, text: text };
      if (replyMarkup) payload.reply_markup = replyMarkup;
      try {
        const r = await fetch("https://api.telegram.org/bot" + botToken + "/sendMessage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (r.ok) sent++;
        else failed++;
      } catch (e) {
        failed++;
      }
    }

    return res.status(200).json({ ok: true, sent: sent, failed: failed });
  } catch (err) {
    return res.status(500).json({ error: "Server xatosi." });
  }
}
