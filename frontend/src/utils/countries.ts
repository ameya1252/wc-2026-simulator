// Country flag emojis and colors for visualization

export const COUNTRY_FLAGS: Record<string, string> = {
  // Europe
  'France': '🇫🇷',
  'England': '🏴󠁧󠁢󠁥󠁮󠁧󠁿',
  'Spain': '🇪🇸',
  'Germany': '🇩🇪',
  'Portugal': '🇵🇹',
  'Netherlands': '🇳🇱',
  'Belgium': '🇧🇪',
  'Italy': '🇮🇹',
  'Croatia': '🇭🇷',
  'Denmark': '🇩🇰',
  'Switzerland': '🇨🇭',
  'Austria': '🇦🇹',
  'Ukraine': '🇺🇦',
  'Serbia': '🇷🇸',
  'Poland': '🇵🇱',
  'Turkey': '🇹🇷',
  'Wales': '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
  
  // South America
  'Argentina': '🇦🇷',
  'Brazil': '🇧🇷',
  'Uruguay': '🇺🇾',
  'Colombia': '🇨🇴',
  'Ecuador': '🇪🇨',
  'Chile': '🇨🇱',
  'Peru': '🇵🇪',
  
  // North America
  'USA': '🇺🇸',
  'Mexico': '🇲🇽',
  'Canada': '🇨🇦',
  'Panama': '🇵🇦',
  'Costa Rica': '🇨🇷',
  'Jamaica': '🇯🇲',
  
  // Africa
  'Morocco': '🇲🇦',
  'Senegal': '🇸🇳',
  'Nigeria': '🇳🇬',
  'Egypt': '🇪🇬',
  'Ivory Coast': '🇨🇮',
  'Algeria': '🇩🇿',
  'Cameroon': '🇨🇲',
  'Tunisia': '🇹🇳',
  'Ghana': '🇬🇭',
  
  // Asia
  'Japan': '🇯🇵',
  'South Korea': '🇰🇷',
  'Iran': '🇮🇷',
  'Australia': '🇦🇺',
  'Saudi Arabia': '🇸🇦',
  'Qatar': '🇶🇦',
  'Uzbekistan': '🇺🇿',
  'China': '🇨🇳',
  
  // Oceania
  'New Zealand': '🇳🇿',
};

export const COUNTRY_COLORS: Record<string, { primary: string; secondary: string }> = {
  // Europe
  'France': { primary: '#002654', secondary: '#ED2939' },
  'England': { primary: '#FFFFFF', secondary: '#CE1124' },
  'Spain': { primary: '#AA151B', secondary: '#F1BF00' },
  'Germany': { primary: '#000000', secondary: '#DD0000' },
  'Portugal': { primary: '#006600', secondary: '#FF0000' },
  'Netherlands': { primary: '#FF6600', secondary: '#21468B' },
  'Belgium': { primary: '#ED2939', secondary: '#FAE042' },
  'Italy': { primary: '#008C45', secondary: '#0033A0' },
  'Croatia': { primary: '#FF0000', secondary: '#FFFFFF' },
  'Denmark': { primary: '#C60C30', secondary: '#FFFFFF' },
  'Switzerland': { primary: '#FF0000', secondary: '#FFFFFF' },
  'Austria': { primary: '#ED2939', secondary: '#FFFFFF' },
  'Ukraine': { primary: '#0057B7', secondary: '#FFD700' },
  'Serbia': { primary: '#C6363C', secondary: '#0C4076' },
  'Poland': { primary: '#FFFFFF', secondary: '#DC143C' },
  'Turkey': { primary: '#E30A17', secondary: '#FFFFFF' },
  'Wales': { primary: '#C8102E', secondary: '#00AB39' },
  
  // South America
  'Argentina': { primary: '#74ACDF', secondary: '#FFFFFF' },
  'Brazil': { primary: '#009C3B', secondary: '#FFDF00' },
  'Uruguay': { primary: '#0038A8', secondary: '#FFFFFF' },
  'Colombia': { primary: '#FCD116', secondary: '#003893' },
  'Ecuador': { primary: '#FFD100', secondary: '#034EA2' },
  'Chile': { primary: '#D52B1E', secondary: '#0033A0' },
  'Peru': { primary: '#D91023', secondary: '#FFFFFF' },
  
  // North America
  'USA': { primary: '#3C3B6E', secondary: '#B22234' },
  'Mexico': { primary: '#006847', secondary: '#CE1126' },
  'Canada': { primary: '#FF0000', secondary: '#FFFFFF' },
  'Panama': { primary: '#005293', secondary: '#DA121A' },
  'Costa Rica': { primary: '#002B7F', secondary: '#CE1126' },
  'Jamaica': { primary: '#009B3A', secondary: '#FED100' },
  
  // Africa
  'Morocco': { primary: '#C1272D', secondary: '#006233' },
  'Senegal': { primary: '#00853F', secondary: '#FDEF42' },
  'Nigeria': { primary: '#008751', secondary: '#FFFFFF' },
  'Egypt': { primary: '#CE1126', secondary: '#000000' },
  'Ivory Coast': { primary: '#FF8200', secondary: '#009A44' },
  'Algeria': { primary: '#006233', secondary: '#FFFFFF' },
  'Cameroon': { primary: '#007A5E', secondary: '#CE1126' },
  'Tunisia': { primary: '#E70013', secondary: '#FFFFFF' },
  'Ghana': { primary: '#006B3F', secondary: '#FCD116' },
  
  // Asia
  'Japan': { primary: '#BC002D', secondary: '#FFFFFF' },
  'South Korea': { primary: '#003478', secondary: '#C60C30' },
  'Iran': { primary: '#239F40', secondary: '#DA0000' },
  'Australia': { primary: '#012169', secondary: '#FFD700' },
  'Saudi Arabia': { primary: '#006C35', secondary: '#FFFFFF' },
  'Qatar': { primary: '#8D1B3D', secondary: '#FFFFFF' },
  'Uzbekistan': { primary: '#1EB53A', secondary: '#0099B5' },
  'China': { primary: '#DE2910', secondary: '#FFDE00' },
  
  // Oceania
  'New Zealand': { primary: '#00247D', secondary: '#CC142B' },
};

export function getFlag(country: string): string {
  return COUNTRY_FLAGS[country] || '🏳️';
}

export function getColors(country: string): { primary: string; secondary: string } {
  return COUNTRY_COLORS[country] || { primary: '#888888', secondary: '#CCCCCC' };
}

// Probability tier colors
export function getProbabilityColor(probability: number): string {
  if (probability >= 0.15) return '#22c55e'; // green-500
  if (probability >= 0.08) return '#84cc16'; // lime-500
  if (probability >= 0.04) return '#eab308'; // yellow-500
  if (probability >= 0.02) return '#f97316'; // orange-500
  return '#ef4444'; // red-500
}

// Format probability as percentage
export function formatProbability(probability: number, decimals: number = 1): string {
  return `${(probability * 100).toFixed(decimals)}%`;
}

// Generate gradient from two colors
export function generateGradient(color1: string, color2: string, angle: number = 135): string {
  return `linear-gradient(${angle}deg, ${color1}, ${color2})`;
}
