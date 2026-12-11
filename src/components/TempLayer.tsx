'use client';

import { useEffect, useState } from 'react';
import type { Map as MlMap } from 'maplibre-gl';
import TempBar from '@/components/TempBar';
import { getTemperatureLayer, requestTemperatureOff, subscribeTemperatureLayer } from '@/lib/temperature-bridge';

/**
 * OSIRIS — mounts the Temperature layer while its toggle in the layer panel is on.
 * Sits bottom right, above the map controls, with its own small dock.
 */
export default function TempLayer({ mapRef }: { mapRef: React.RefObject<MlMap | null> }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(getTemperatureLayer());
    return subscribeTemperatureLayer(setOn);
  }, []);

  if (!on) return null;
  return (
    <div className="absolute z-[45] right-2 bottom-[208px] md:bottom-[170px] flex flex-col items-end gap-2 pointer-events-none font-mono">
      <TempBar mapRef={mapRef} onOff={requestTemperatureOff} />
    </div>
  );
}
