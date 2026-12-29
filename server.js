const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

let chatHistory = [];

app.post('/api/chat', async (req, res) => {
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ error: 'Message required' });
  }

  if (!GEMINI_API_KEY) {
    return res.status(500).json({
      reply: 'API key missing hai. Server environment mein GEMINI_API_KEY set karein.'
    });
  }

  try {
    chatHistory.push({ role: 'user', parts: [{ text: message }] });
    if (chatHistory.length > 10) chatHistory = chatHistory.slice(-10);

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: 'Tum JARVIS ho, ek smart, friendly aur concise personal AI assistant. Hinglish ya Hindi mein natural aur chhote jawab do taaki voice mein sunna accha lage. Markdown symbols (*, #, etc.) avoid karo.'
              }
            ]
          },
          contents: chatHistory
        })
      }
    );

    const data = await response.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Maaf kijiye, mujhe jawab samajh nahi aaya.';

    chatHistory.push({ role: 'model', parts: [{ text: reply }] });
    res.json({ reply });
  } catch (err) {
    console.error(err);
    res.status(500).json({ reply: 'Server error aa gaya. Dobara try karein.' });
  }
});

app.post('/api/reset', (req, res) => {
  chatHistory = [];
  res.json({ status: 'Memory cleared' });
});

app.listen(PORT, () => {
  console.log(`JARVIS running on port ${PORT}`);
});
