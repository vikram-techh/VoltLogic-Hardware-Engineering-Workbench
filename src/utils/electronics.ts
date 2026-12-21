// Standard engineering unit formatting, E12/E24 resistor series, and URL param helpers.

export const E12_BASE = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];

export const E24_BASE = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0,
  3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];

export function nearestStandardValue(value: number, series: number[] = E24_BASE): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const exponent = Math.floor(Math.log10(value));
  let best = series[0] * Math.pow(10, exponent);
  let bestRelErr = Math.abs(best - value) / value;

  for (let exp = exponent - 1; exp <= exponent + 1; exp++) {
    const scale = Math.pow(10, exp);
    for (const m of series) {
      const candidate = Number((m * scale).toPrecision(6));
      const relErr = Math.abs(candidate - value) / value;
      if (relErr < bestRelErr) {
        bestRelErr = relErr;
        best = candidate;
      }
    }
  }
  return best;
}

export function formatOhms(ohms: number, decimals = 2): string {
  if (!Number.isFinite(ohms)) return '—';
  const abs = Math.abs(ohms);
  if (abs === 0) return '0 Ω';
  if (abs >= 1e9) return `${trimZeros(ohms / 1e9, decimals)} GΩ`;
  if (abs >= 1e6) return `${trimZeros(ohms / 1e6, decimals)} MΩ`;
  if (abs >= 1e3) return `${trimZeros(ohms / 1e3, decimals)} kΩ`;
  if (abs >= 1) return `${trimZeros(ohms, decimals)} Ω`;
  if (abs >= 1e-3) return `${trimZeros(ohms * 1e3, decimals)} mΩ`;
  return `${trimZeros(ohms * 1e6, decimals)} µΩ`;
}

export function formatFreq(hz: number, decimals = 2): string {
  if (!Number.isFinite(hz) || hz <= 0) return '—';
  if (hz >= 1e9) return `${trimZeros(hz / 1e9, decimals)} GHz`;
  if (hz >= 1e6) return `${trimZeros(hz / 1e6, decimals)} MHz`;
  if (hz >= 1e3) return `${trimZeros(hz / 1e3, decimals)} kHz`;
  if (hz >= 1) return `${trimZeros(hz, decimals)} Hz`;
  return `${trimZeros(hz * 1e3, decimals)} mHz`;
}

export function formatTime(seconds: number, decimals = 2): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '—';
  if (seconds === 0) return '0 s';
  if (seconds >= 1) return `${trimZeros(seconds, decimals)} s`;
  if (seconds >= 1e-3) return `${trimZeros(seconds * 1e3, decimals)} ms`;
  if (seconds >= 1e-6) return `${trimZeros(seconds * 1e6, decimals)} µs`;
  if (seconds >= 1e-9) return `${trimZeros(seconds * 1e9, decimals)} ns`;
  return `${trimZeros(seconds * 1e12, decimals)} ps`;
}

export function formatCap(farads: number, decimals = 2): string {
  if (!Number.isFinite(farads) || farads <= 0) return '—';
  if (farads >= 1) return `${trimZeros(farads, decimals)} F`;
  if (farads >= 1e-3) return `${trimZeros(farads * 1e3, decimals)} mF`;
  if (farads >= 1e-6) return `${trimZeros(farads * 1e6, decimals)} µF`;
  if (farads >= 1e-9) return `${trimZeros(farads * 1e9, decimals)} nF`;
  return `${trimZeros(farads * 1e12, decimals)} pF`;
}

export function formatCurrent(amps: number, decimals = 2): string {
  if (!Number.isFinite(amps)) return '—';
  const abs = Math.abs(amps);
  if (abs === 0) return '0 A';
  if (abs >= 1) return `${trimZeros(amps, decimals)} A`;
  if (abs >= 1e-3) return `${trimZeros(amps * 1e3, decimals)} mA`;
  if (abs >= 1e-6) return `${trimZeros(amps * 1e6, decimals)} µA`;
  return `${trimZeros(amps * 1e9, decimals)} nA`;
}

export function formatPower(watts: number, decimals = 2): string {
  if (!Number.isFinite(watts)) return '—';
  const abs = Math.abs(watts);
  if (abs === 0) return '0 W';
  if (abs >= 1e3) return `${trimZeros(watts / 1e3, decimals)} kW`;
  if (abs >= 1) return `${trimZeros(watts, decimals)} W`;
  if (abs >= 1e-3) return `${trimZeros(watts * 1e3, decimals)} mW`;
  return `${trimZeros(watts * 1e6, decimals)} µW`;
}

export function formatVoltage(volts: number, decimals = 2): string {
  if (!Number.isFinite(volts)) return '—';
  const abs = Math.abs(volts);
  if (abs === 0) return '0 V';
  if (abs >= 1e3) return `${trimZeros(volts / 1e3, decimals)} kV`;
  if (abs >= 1) return `${trimZeros(volts, decimals)} V`;
  if (abs >= 1e-3) return `${trimZeros(volts * 1e3, decimals)} mV`;
  return `${trimZeros(volts * 1e6, decimals)} µV`;
}

function trimZeros(val: number, decimals: number): string {
  return Number(val.toFixed(decimals)).toString();
}

export function buildShareUrl(tool: string, params: Record<string, string | number | boolean>): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('tool', tool);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, String(v));
  }
  return url.toString();
}

export function readUrlParams(): URLSearchParams {
  if (typeof window === 'undefined') return new URLSearchParams();
  return new URLSearchParams(window.location.search);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function sliderPercent(value: number, min: number, max: number): string {
  if (max <= min) return '0%';
  const pct = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100));
  return `${pct.toFixed(2)}%`;
}
