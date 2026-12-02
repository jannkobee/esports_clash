import { useEffect, useState, type CSSProperties } from 'react';
import {
  computeCrosshairMetrics,
  loadFpsCrosshairSettings,
  subscribeFpsCrosshairSettings,
  type FpsCrosshairSettings,
} from '../fps/fpsCrosshairSettings';
import './fps-crosshair.css';

export function useFpsCrosshairSettings(): FpsCrosshairSettings {
  const [settings, setSettings] = useState<FpsCrosshairSettings>(loadFpsCrosshairSettings);
  useEffect(() => subscribeFpsCrosshairSettings(setSettings), []);
  return settings;
}

export function FpsCrosshair({
  settings,
  spreadEstimate = 0,
  recoilYaw = 0,
  recoilPitch = 0,
  busy = false,
  className = '',
}: {
  settings?: FpsCrosshairSettings;
  spreadEstimate?: number;
  recoilYaw?: number;
  recoilPitch?: number;
  busy?: boolean;
  className?: string;
}) {
  const subscribed = useFpsCrosshairSettings();
  const active = settings ?? subscribed;
  const { gap, offsetX, offsetY } = computeCrosshairMetrics(active, { spreadEstimate, recoilYaw, recoilPitch });
  const opacity = active.opacity * (busy ? 0.45 : 1);

  return (
    <div
      className={`live-fps__crosshair${className ? ` ${className}` : ''}`}
      style={{
        '--xh-gap': `${gap.toFixed(1)}px`,
        '--xh-x': `${offsetX.toFixed(1)}px`,
        '--xh-y': `${offsetY.toFixed(1)}px`,
        '--xh-len': `${active.length.toFixed(1)}px`,
        '--xh-thick': `${active.thickness.toFixed(1)}px`,
        '--xh-color': active.color,
        '--xh-opacity': opacity.toFixed(2),
        '--xh-outline': active.outline ? '0 0 0 1px rgba(0, 0, 0, .82)' : 'none',
      } as CSSProperties}
      aria-hidden="true"
    >
      <span className="live-fps__crosshair-pip live-fps__crosshair-pip--top" />
      <span className="live-fps__crosshair-pip live-fps__crosshair-pip--bottom" />
      <span className="live-fps__crosshair-pip live-fps__crosshair-pip--left" />
      <span className="live-fps__crosshair-pip live-fps__crosshair-pip--right" />
      {active.centerDot && <span className="live-fps__crosshair-dot" />}
    </div>
  );
}
