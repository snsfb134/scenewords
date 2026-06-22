type ProgressTone = {
  fill: string;
  track: string;
  text: string;
};

export function getProgressTone(percent: number): ProgressTone {
  const value = Math.max(0, Math.min(100, Math.round(percent)));

  if (value >= 80) {
    return { fill: '#dcc457', track: '#f4ebbd', text: '#5a4e1c' };
  }

  if (value >= 55) {
    return { fill: '#d3a24f', track: '#f2e3bc', text: '#71561f' };
  }

  if (value >= 30) {
    return { fill: '#d56f52', track: '#f5ded8', text: '#7b3f31' };
  }

  return { fill: '#c96253', track: '#f4ddd7', text: '#7d3429' };
}
