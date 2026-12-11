import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '15mb' }));

app.post('/api/classify', async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to enable server-side multimodal AI analysis.',
    });
    return;
  }

  try {
    const { description, images } = req.body as {
      description?: string;
      images?: Array<{ name: string; mimeType: string; base64: string }>;
    };

    const text = (description || '').trim();
    const validImages = Array.isArray(images)
      ? images.filter((img) => img?.base64 && img?.mimeType).slice(0, 4)
      : [];

    if (!text && validImages.length === 0) {
      res.status(400).json({ error: 'Provide an emergency description or at least one scene photo.' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    for (const img of validImages) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType,
          data: img.base64,
        },
      });
    }

    parts.push({
      text: `Analyze this emergency report and any attached scene photos for multi-agency dispatch classification.
Emergency text/voice transcript: "${text || 'No text provided; inspect attached scene photos.'}"
Uploaded image names: ${validImages.map((i) => i.name).join(', ') || 'None'}

Score confidence (0-99) for each of the 6 categories:
- accident: Road Accident & Collision
- traffic: Traffic Blockage & Obstruction
- medical: Medical Trauma & Critical Care
- fire: Fire & Explosion Hazard
- flood: Flood & Water Rescue
- supplies: Emergency Relief & Supplies

Return concise, actionable emergency dispatch classifications.`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: { parts },
      config: {
        systemInstruction:
          'You are ResQGrid Multimodal Emergency Triage AI. Classify emergency incidents accurately across 6 categories, assign urgency (Critical, High, Moderate, or Pending), list up to 4 required emergency dispatch services, and summarize visual hazards for any uploaded photos.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            compositeLabel: {
              type: Type.STRING,
              description: 'Short composite label such as "Accident + Traffic Blockage" or "Fire Hazard".',
            },
            urgency: {
              type: Type.STRING,
              description: 'One of: Critical, High, Moderate, Pending',
            },
            services: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Up to 4 emergency services to dispatch (e.g. Traffic Police Unit, ALS Trauma Ambulance, Heavy Tow & Road Clearance, Fire Tender Engine).',
            },
            scores: {
              type: Type.OBJECT,
              properties: {
                accident: { type: Type.INTEGER },
                traffic: { type: Type.INTEGER },
                medical: { type: Type.INTEGER },
                fire: { type: Type.INTEGER },
                flood: { type: Type.INTEGER },
                supplies: { type: Type.INTEGER },
              },
            },
            photoFindings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Short "AI Detected: ..." label for each uploaded photo in order.',
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '{}').trim());
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to run Gemini multimodal analysis.';
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResQGrid server running on http://localhost:${PORT}`);
  });
}

startServer();
