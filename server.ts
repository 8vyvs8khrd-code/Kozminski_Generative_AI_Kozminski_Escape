import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const HOST = '0.0.0.0';
const WEATHER_VALUES = ['rain', 'sunny', 'snow', 'night', 'cloudy'] as const;
type WeatherType = (typeof WEATHER_VALUES)[number];

interface WeatherDecision {
  weather: WeatherType;
  label: string;
  description: string;
  professorQuote: string;
}

interface WeatherRequestBody {
  ectsCollected?: number;
  elapsedTime?: number;
  currentZone?: string;
  currentWeather?: string;
}

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

function isValidWeather(value: unknown): value is WeatherType {
  return typeof value === 'string' && (WEATHER_VALUES as readonly string[]).includes(value);
}

async function generateWeatherWithRetry(
  prompt: string,
  retries = 2
): Promise<WeatherDecision> {
  if (!ai) {
    throw new Error('MISSING_API_KEY');
  }

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Jesteś systemem dynamicznej pogody kampusu Akademii Leona Koźmińskiego (ALK) w grze "Kozminski Escape: Polowanie na ECTS". ' +
            'Wybierz jedną z pięciu dokładnie zdefiniowanych aur: "rain", "sunny", "snow", "night" lub "cloudy". ' +
            'Dopasuj decyzję kreatywnie do sytuacji studenta i unikaj powtarzania tej samej pogody co poprzednio, jeśli to możliwe. ' +
            'Zwróć zwięzły, klimatyczny polski opis (maks. 14 słów) oraz zabawną kwestię Prof. Egzaminatora dopasowaną do wybranej pogody (maks. 18 słów).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weather: {
                type: Type.STRING,
                description: 'Dokładnie jedna wartość z: rain, sunny, snow, night, cloudy.',
              },
              label: {
                type: Type.STRING,
                description: 'Krótka nazwa pogody po polsku (np. Deszczowa szaruga, Złociste słońce, Śnieżyca przy Budynku D, Nocne zakuwanie, Zachmurzenie).',
              },
              description: {
                type: Type.STRING,
                description: 'Krótki opis wpływu pogody na kampus ALK (1 krótkie zdanie po polsku).',
              },
              professorQuote: {
                type: Type.STRING,
                description: 'Krótka wypowiedź Prof. Egzaminatora w cudzysłowie „...” dopasowana do wybranej aury.',
              },
            },
            required: ['weather', 'label', 'description', 'professorQuote'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText) as Partial<WeatherDecision>;

      if (!isValidWeather(parsed.weather)) {
        throw new Error(`Invalid weather type returned by model: ${String(parsed.weather)}`);
      }

      return {
        weather: parsed.weather,
        label: (parsed.label ?? '').trim() || parsed.weather,
        description: (parsed.description ?? '').trim() || 'Zmiana warunków na kampusie ALK.',
        professorQuote:
          (parsed.professorQuote ?? '').trim() ||
          '„Pogoda na kampusie zmienia się szybciej niż terminy sesji!”',
      };
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json());

  app.post('/api/weather', async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Brak klucza GEMINI_API_KEY na serwerze. Ustaw klucz w Settings > Secrets, aby Gemini mogło sterować pogodą.',
      });
      return;
    }

    const body = (req.body ?? {}) as WeatherRequestBody;
    const ects = Number.isFinite(body.ectsCollected) ? Number(body.ectsCollected) : 0;
    const elapsed = Number.isFinite(body.elapsedTime) ? Math.round(Number(body.elapsedTime)) : 0;
    const zone = typeof body.currentZone === 'string' && body.currentZone.trim()
      ? body.currentZone.trim().slice(0, 80)
      : 'Kampus Główny ALK';
    const previousWeather = isValidWeather(body.currentWeather) ? body.currentWeather : 'cloudy';

    const prompt = [
      `Aktualny kontekst rozgrywki na kampusie ALK w Warszawie:`,
      `- Zebrane ECTS: ${ects} / 30`,
      `- Czas ucieczki: ${elapsed}s`,
      `- Strefa studenta: ${zone}`,
      `- Poprzednia pogoda: ${previousWeather}`,
      `- Losowy impuls atmosferyczny: ${Math.floor(Math.random() * 10000)}`,
      `Dostępne opcje pogodowe (wybierz jedną z 5):`,
      `- rain: Deszczowa szaruga, śliska posadzka na Patio ALK, narzekający profesor.`,
      `- sunny: Złociste promienie słońca, pewny chód studenta, łagodniejszy egzaminator.`,
      `- snow: Prószący śnieg i zimowe zaspy wokół Budynku D.`,
      `- night: Nocne zakuwanie w bibliotece pod osłoną gwiazd.`,
      `- cloudy: Umiarkowana aura i standardowe warunki na kampusie.`,
      `Zdecyduj, jaka aura teraz zapanuje nad kampusem ALK (najlepiej inna niż "${previousWeather}").`,
    ].join('\n');

    try {
      const decision = await generateWeatherWithRetry(prompt);
      res.json(decision);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('[Gemini Weather Error]', message);

      if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
        res.status(403).json({
          error: 'Klucz GEMINI_API_KEY jest nieprawidłowy lub nie ma uprawnień. Sprawdź Settings > Secrets.',
        });
        return;
      }
      if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
        res.status(429).json({
          error: 'Przekroczono limit zapytań Gemini API. Spróbuj ponownie za chwilę.',
        });
        return;
      }

      res.status(502).json({
        error: 'Nie udało się pobrać decyzji pogodowej z Gemini API. Spróbuj ponownie.',
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`Kozminski Escape server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
