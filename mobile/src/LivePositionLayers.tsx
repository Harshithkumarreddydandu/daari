import React from 'react';
import { GeoJSONSource, Layer, LayerAnnotation } from '@maplibre/maplibre-react-native';
import type { LocationObject } from 'expo-location';
import { liveMapPosition } from './live-map-model.mjs';
import { destinationCirclePolygon } from './route-model.mjs';

export function LivePositionLayers({ fix, now, id }: { fix: LocationObject | null; now: number; id: string }) {
  const position = liveMapPosition(fix, now);
  if (!position) return null;
  const accuracy = destinationCirclePolygon(position.point, Math.max(position.accuracyMeters, 18));
  return (
    <>
      {accuracy && (
        <GeoJSONSource id={`${id}-accuracy-source`} data={accuracy}>
          <Layer id={`${id}-accuracy-fill`} type="fill" paint={{ 'fill-color': '#1a73e8', 'fill-opacity': 0.16 }} />
          <Layer id={`${id}-accuracy-edge`} type="line" paint={{ 'line-color': '#1a73e8', 'line-opacity': 0.45, 'line-width': 1.5 }} />
        </GeoJSONSource>
      )}
      <LayerAnnotation id={`${id}-point`} lngLat={position.coordinate} animated animationDuration={600}>
        <Layer id={`${id}-halo`} type="circle" paint={{ 'circle-radius': 16, 'circle-color': '#1a73e8', 'circle-opacity': 0.22 }} />
        <Layer id={`${id}-dot`} type="circle" paint={{ 'circle-radius': 8.5, 'circle-color': '#1a73e8', 'circle-stroke-color': '#ffffff', 'circle-stroke-width': 3 }} />
      </LayerAnnotation>
    </>
  );
}
