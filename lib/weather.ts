import type { WeatherData, WeatherForecastDay } from './types';

function describeWeatherCode(code: number): string {
  if (code === 0) return 'Clear Sky';
  if (code === 1 || code === 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Fair';
}

export async function fetchWeatherForCity(cityRaw: string): Promise<WeatherData> {
  const city = cityRaw.trim() || 'New Delhi';
  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`,
    { signal: AbortSignal.timeout(4500) }
  );

  if (!geoRes.ok) {
    throw new Error(`Geocoding failed (${geoRes.status})`);
  }

  const geoJson = (await geoRes.json()) as {
    results?: Array<{
      name: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };

  const place = geoJson.results?.[0];
  if (!place) {
    throw new Error(`Could not find location "${city}".`);
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4`;

  const wxRes = await fetch(forecastUrl, { signal: AbortSignal.timeout(4500) });
  if (!wxRes.ok) {
    throw new Error(`Weather API failed (${wxRes.status})`);
  }

  const wxJson = (await wxRes.json()) as {
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      apparent_temperature?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    daily?: {
      time?: string[];
      weather_code?: number[];
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
    };
  };

  const cur = wxJson.current ?? {};
  const daily = wxJson.daily ?? {};
  const dates = daily.time ?? [];
  const forecast: WeatherForecastDay[] = dates.slice(1, 4).map((date, idx) => ({
    date,
    tempMaxC: Math.round(daily.temperature_2m_max?.[idx + 1] ?? 0),
    tempMinC: Math.round(daily.temperature_2m_min?.[idx + 1] ?? 0),
    condition: describeWeatherCode(daily.weather_code?.[idx + 1] ?? 0),
  }));

  return {
    location: place.name,
    country: place.country,
    tempC: Math.round(cur.temperature_2m ?? 0),
    feelsLikeC: Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0),
    humidity: Math.round(cur.relative_humidity_2m ?? 0),
    windKmh: Math.round(cur.wind_speed_10m ?? 0),
    condition: describeWeatherCode(cur.weather_code ?? 0),
    forecast,
  };
}
