const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();

let chatHistory = [];

function buildGeminiAuth(apiKey) {
  const isBearerKey = apiKey.startsWith('AQ.') || apiKey.startsWith('ya29.');
  if (isBearerKey) {
    return {
      url: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      }
    };
  }
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    headers: {
      'Content-Type': 'application/json'
    }
  };
}

app.post('/api/chat', async (req, res) => {
  const { message } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Message required' });
  }

  if (!GEMINI_API_KEY) {
    return res.status(500).json({
      reply: 'API key missing hai. Server environment mein GEMINI_API_KEY set karein.'
    });
  }

  const userTurn = { role: 'user', parts: [{ text: String(message).trim() }] };
  const nextHistory = [...chatHistory, userTurn].slice(-10);

  try {
    const { url, headers } = buildGeminiAuth(GEMINI_API_KEY);

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: 'Tum JARVIS ho, ek smart, friendly aur concise personal AI assistant. Hinglish ya Hindi mein natural aur chhote jawab do taaki voice mein sunna accha lage. Markdown symbols (*, #, etc.) avoid karo.'
            }
          ]
        },
        contents: nextHistory
      })
    });

    const data = await response.json();

    if (!response.ok) {
      const apiMsg = data?.error?.message || `Gemini HTTP ${response.status}`;
      console.error('Gemini API error:', response.status, JSON.stringify(data));
      return res.status(response.status).json({
        reply: `Gemini error: ${apiMsg}`
      });
    }

    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p?.text || '')
      .join('')
      .trim();

    if (!reply) {
      console.error('Empty Gemini response:', JSON.stringify(data));
      return res.status(502).json({
        reply: 'Maaf kijiye, mujhe jawab samajh nahi aaya.'
      });
    }

    chatHistory = [...nextHistory, { role: 'model', parts: [{ text: reply }] }].slice(-10);
    res.json({ reply });
  } catch (err) {
    console.error('Server error:', err);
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
