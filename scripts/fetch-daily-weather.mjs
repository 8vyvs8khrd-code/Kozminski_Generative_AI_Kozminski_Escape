import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'daily-weather.json');

const WEATHER_VALUES = ['rain', 'sunny', 'snow', 'night', 'cloudy'];

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error(
    'Błąd: Brak zmiennej środowiskowej GEMINI_API_KEY. Dodaj ją w GitHub: Settings > Secrets and variables > Actions.'
  );
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

async function fetchDailyWeather(retries = 2) {
  const now = new Date();
  const warsawDate = new Intl.DateTimeFormat('pl-PL', {
    timeZone: 'Europe/Warsaw',
    dateStyle: 'full',
    timeStyle: 'short',
  }).format(now);

  const month = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Europe/Warsaw',
      month: 'numeric',
    }).format(now)
  );

  const prompt = [
    `Data i godzina w Warszawie (kampus Akademii Leona Koźmińskiego): ${warsawDate} (miesiąc: ${month}).`,
    `Wybierz dzisiejszą pogodę do gry "Kozminski Escape: Polowanie na ECTS" spośród dokładnie 5 opcji:`,
    `- rain: Deszczowa szaruga, śliska posadzka na Patio ALK, narzekający profesor.`,
    `- sunny: Złociste promienie słońca, pewny chód studenta, łagodniejszy egzaminator.`,
    `- snow: Prószący śnieg i zimowe zaspy wokół Budynku D.`,
    `- night: Nocne zakuwanie w bibliotece pod osłoną gwiazd.`,
    `- cloudy: Umiarkowana aura i standardowe warunki na kampusie.`,
    `Zdecyduj o jednej pogodzie na dzisiejszy dzień i napisz krótką polską etykietę, opis wpływu na kampus (maks. 14 słów) oraz zabawną wypowiedź Prof. Egzaminatora (maks. 18 słów).`,
  ].join('\n');

  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: prompt,
        config: {
          systemInstruction:
            'Jesteś dziennym generatorem pogody dla kampusu Akademii Leona Koźmińskiego w grze "Kozminski Escape". ' +
            'Zwróć wyłącznie poprawny JSON zgodny ze schematem. Pole "weather" musi być jedną z wartości: rain, sunny, snow, night, cloudy.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weather: {
                type: Type.STRING,
                description: 'Dokładnie jedna wartość: rain, sunny, snow, night lub cloudy.',
              },
              label: {
                type: Type.STRING,
                description: 'Krótka nazwa pogody po polsku.',
              },
              description: {
                type: Type.STRING,
                description: 'Krótki opis wpływu pogody na kampus ALK (1 zdanie po polsku).',
              },
              professorQuote: {
                type: Type.STRING,
                description: 'Wypowiedź Prof. Egzaminatora w cudzysłowie „...” dopasowana do pogody.',
              },
            },
            required: ['weather', 'label', 'description', 'professorQuote'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsed = JSON.parse(rawText);

      if (!WEATHER_VALUES.includes(parsed.weather)) {
        throw new Error(`Nieprawidłowy typ pogody z modelu: ${String(parsed.weather)}`);
      }

      return {
        weather: parsed.weather,
        label: String(parsed.label || parsed.weather).trim(),
        description: String(parsed.description || 'Dzienna prognoza dla kampusu ALK.').trim(),
        professorQuote: String(
          parsed.professorQuote || '„Kolego, bez względu na pogodę sesja sama się nie zda!”'
        ).trim(),
        model: 'gemini-3.1-flash-lite',
        source: 'github-actions',
        updatedAt: now.toISOString(),
      };
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
      }
    }
  }

  throw lastError;
}

const result = await fetchDailyWeather();
await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(result, null, 2)}\n`, 'utf-8');
console.log(`Zapisano dzienną pogodę (${result.weather}) do ${OUTPUT_PATH}`);
