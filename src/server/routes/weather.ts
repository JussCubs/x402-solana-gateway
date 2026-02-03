/**
 * Weather API — Paid endpoint returning weather data
 * Price: $0.001 USDC per request
 */

import { Router } from 'express';

const router = Router();

// Simulated weather data for demo
const weatherData: Record<string, any> = {
  'new-york': {
    city: 'New York',
    temperature: 72,
    unit: 'F',
    condition: 'Partly Cloudy',
    humidity: 65,
    windSpeed: 12,
    windDirection: 'NW',
    pressure: 1013,
    visibility: 10,
    uvIndex: 6,
    forecast: [
      { day: 'Tomorrow', high: 75, low: 62, condition: 'Sunny' },
      { day: 'Day 3', high: 68, low: 58, condition: 'Rain' },
      { day: 'Day 4', high: 70, low: 60, condition: 'Partly Cloudy' },
    ],
  },
  'san-francisco': {
    city: 'San Francisco',
    temperature: 64,
    unit: 'F',
    condition: 'Foggy',
    humidity: 80,
    windSpeed: 15,
    windDirection: 'W',
    pressure: 1015,
    visibility: 5,
    uvIndex: 4,
    forecast: [
      { day: 'Tomorrow', high: 66, low: 54, condition: 'Fog' },
      { day: 'Day 3', high: 68, low: 56, condition: 'Sunny' },
      { day: 'Day 4', high: 65, low: 53, condition: 'Cloudy' },
    ],
  },
  'tokyo': {
    city: 'Tokyo',
    temperature: 82,
    unit: 'F',
    condition: 'Humid',
    humidity: 75,
    windSpeed: 8,
    windDirection: 'S',
    pressure: 1008,
    visibility: 8,
    uvIndex: 8,
    forecast: [
      { day: 'Tomorrow', high: 84, low: 72, condition: 'Thunderstorms' },
      { day: 'Day 3', high: 80, low: 70, condition: 'Rain' },
      { day: 'Day 4', high: 82, low: 71, condition: 'Partly Cloudy' },
    ],
  },
  'london': {
    city: 'London',
    temperature: 58,
    unit: 'F',
    condition: 'Rainy',
    humidity: 85,
    windSpeed: 10,
    windDirection: 'SW',
    pressure: 1005,
    visibility: 6,
    uvIndex: 2,
    forecast: [
      { day: 'Tomorrow', high: 60, low: 50, condition: 'Cloudy' },
      { day: 'Day 3', high: 55, low: 48, condition: 'Rain' },
      { day: 'Day 4', high: 62, low: 52, condition: 'Sunny' },
    ],
  },
};

router.get('/weather', (req, res) => {
  const city = ((req.query.city as string) || 'new-york').toLowerCase().replace(/\s+/g, '-');
  const data = weatherData[city] || weatherData['new-york'];

  // Add some randomization to make it feel real
  const tempVariation = Math.floor(Math.random() * 5) - 2;

  res.json({
    success: true,
    data: {
      ...data,
      temperature: data.temperature + tempVariation,
      timestamp: new Date().toISOString(),
      source: 'x402-weather-api',
    },
    payment: (req as any).x402Payment || null,
  });
});

router.get('/weather/cities', (req, res) => {
  res.json({
    success: true,
    cities: Object.keys(weatherData),
  });
});

export default router;
