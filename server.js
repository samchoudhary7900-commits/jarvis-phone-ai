const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

let previousInteractionId = null;

function extractReplyText(data) {
  if (typeof data?.output === 'string' && data.output.trim()) {
    return data.output.trim();
  }
  const list = Array.isArray(data?.outputs)
    ? data.outputs
    : Array.isArray(data?.output)
      ? data.output
      : [];

  const textParts = [];
  for (const item of list) {
    if (typeof item?.text === 'string') textParts.push(item.text);
    if (Array.isArray(item?.content)) {
      for (const c of item.content) {
        if (typeof c?.text === 'string') textParts.push(c.text);
      }
    }
  }
  return textParts.join('').trim();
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

  const promptText = String(message).trim();

  try {
    const body = {
      model: MODEL_NAME,
      system_instruction:
        'Tum JARVIS ho, ek smart, friendly aur concise personal AI assistant. Hinglish ya Hindi mein natural aur chhote jawab do taaki voice mein sunna accha lage. Markdown symbols (*, #, etc.) avoid karo.',
      input: promptText
    };

    if (previousInteractionId) {
      body.previous_interaction_id = previousInteractionId;
    }

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': GEMINI_API_KEY
        },
        body: JSON.stringify(body)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const apiMsg = data?.error?.message || `Gemini HTTP ${response.status}`;
      console.error('Interactions API error:', response.status, JSON.stringify(data));
      return res.status(response.status).json({
        reply: `Gemini error: ${apiMsg}`
      });
    }

    const reply = extractReplyText(data);
    if (data?.id) {
      previousInteractionId = data.id;
    }

    if (!reply) {
      console.error('Empty Interactions response:', JSON.stringify(data));
      return res.status(502).json({
        reply: 'Maaf kijiye, mujhe jawab samajh nahi aaya.'
      });
    }

    res.json({ reply });
  } catch (err) {
    console.error('Server error:', err);
    res.status(500).json({ reply: 'Server error aa gaya. Dobara try karein.' });
  }
});

app.post('/api/reset', (req, res) => {
  previousInteractionId = null;
  res.json({ status: 'Memory cleared' });
});

app.listen(PORT, () => {
  console.log(`JARVIS running on port ${PORT}`);
});
