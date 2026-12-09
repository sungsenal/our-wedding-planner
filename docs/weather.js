const endpoint = new URL('https://api.open-meteo.com/v1/forecast');
endpoint.search = new URLSearchParams({
  latitude: '36.6424',
  longitude: '127.489',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  forecast_days: '7',
  timezone: 'Asia/Seoul',
});

export const weatherSource = 'https://open-meteo.com/';

function condition(code) {
  if (code === 0) return '맑음';
  if (code === 1 || code === 2) return '구름 조금';
  if (code === 3) return '흐림';
  if (code === 45 || code === 48) return '안개';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return '눈';
  if (code >= 95) return '뇌우';
  if (code >= 51) return '비';
  return '정보 없음';
}

export async function fetchCheongjuWeather() {
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error('Weather unavailable');
  const { daily } = await response.json();
  const dates = daily?.time;
  if (!Array.isArray(dates) || dates.length !== 7 ||
      !dates.every(date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date))) {
    throw new Error('Incomplete forecast');
  }
  return dates.map((date, index) => ({
    date,
    condition: condition(daily.weather_code[index]),
    low: daily.temperature_2m_min[index],
    high: daily.temperature_2m_max[index],
    rain: daily.precipitation_probability_max[index],
  }));
}
