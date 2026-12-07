import express from "express";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Serve the files in the "public" folder (the tablet page, Step 6).
app.use(express.static("public"));

// ---- Weather ----

// A "type" describes the shape of our data, so TypeScript can check it.
type Weather = {
  city: string;
  country: string;
  tempF: number;
  windMph: number;
  description: string;
  updated: string;
};

// Open-Meteo sends a number code for the conditions. This turns it into words.
const descriptions: Record<number, string> = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Freezing fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain",
  66: "Freezing rain", 67: "Freezing rain",
  71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
  80: "Showers", 81: "Showers", 82: "Heavy showers",
  85: "Snow showers", 86: "Snow showers",
  95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail",
};

// Saved answers, so we only ask Open-Meteo once per city every 10 minutes.
const cache = new Map<string, { savedAt: number; weather: Weather }>();
const TEN_MINUTES = 10 * 60 * 1000;

async function getWeather(city: string): Promise<Weather> {
  const key = city.toLowerCase();
  const saved = cache.get(key);
  if (saved && Date.now() - saved.savedAt < TEN_MINUTES) {
    return saved.weather;
  }

  // 1. Turn the city name into map coordinates.
  const geoUrl =
    "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
    encodeURIComponent(city);
  const geo = await (await fetch(geoUrl)).json();
  const place = geo.results?.[0];
  if (!place) {
    throw new Error(`City not found: ${city}`);
  }

  // 2. Ask for the current weather at those coordinates.
  const weatherUrl =
    "https://api.open-meteo.com/v1/forecast" +
    `?latitude=${place.latitude}&longitude=${place.longitude}` +
    "&current=temperature_2m,weather_code,wind_speed_10m" +
    "&temperature_unit=fahrenheit&wind_speed_unit=mph";
  const data = await (await fetch(weatherUrl)).json();
  if (!data.current) {
  throw new Error(data.reason ?? "The weather service sent no data");
}

  const weather: Weather = {
    city: place.name,
    country: place.country ?? "",
    tempF: Math.round(data.current.temperature_2m),
    windMph: Math.round(data.current.wind_speed_10m),
    description: descriptions[data.current.weather_code] ?? "Unknown",
    updated: new Date().toISOString(),
  };

  cache.set(key, { savedAt: Date.now(), weather });
  return weather;
}

// GET /api/weather?city=Boston  ->  JSON
app.get("/api/weather", async (req, res) => {
  const city = String(req.query.city ?? "Boston");
  try {
    res.json(await getWeather(city));
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// The test endpoint from Step 4, moved to /hello.
app.get("/hello", (req, res) => {
  res.send("Hello from my first server!");
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});