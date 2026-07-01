// Maps WMO weather codes (used by Open-Meteo) to a Korean label + emoji.
// Reference: https://open-meteo.com/en/docs (WMO Weather interpretation codes)

export function describeWeather(code: number): {
  description: string;
  emoji: string;
} {
  switch (code) {
    case 0:
      return { description: "맑음", emoji: "☀️" };
    case 1:
      return { description: "대체로 맑음", emoji: "🌤️" };
    case 2:
      return { description: "부분적 흐림", emoji: "⛅" };
    case 3:
      return { description: "흐림", emoji: "☁️" };
    case 45:
    case 48:
      return { description: "안개", emoji: "🌫️" };
    case 51:
    case 53:
    case 55:
      return { description: "이슬비", emoji: "🌦️" };
    case 56:
    case 57:
      return { description: "어는 이슬비", emoji: "🌧️" };
    case 61:
    case 63:
    case 65:
      return { description: "비", emoji: "🌧️" };
    case 66:
    case 67:
      return { description: "어는 비", emoji: "🌧️" };
    case 71:
    case 73:
    case 75:
      return { description: "눈", emoji: "🌨️" };
    case 77:
      return { description: "싸락눈", emoji: "🌨️" };
    case 80:
    case 81:
    case 82:
      return { description: "소나기", emoji: "🌦️" };
    case 85:
    case 86:
      return { description: "소나기눈", emoji: "🌨️" };
    case 95:
      return { description: "뇌우", emoji: "⛈️" };
    case 96:
    case 99:
      return { description: "우박 뇌우", emoji: "⛈️" };
    default:
      return { description: "정보 없음", emoji: "🌡️" };
  }
}
