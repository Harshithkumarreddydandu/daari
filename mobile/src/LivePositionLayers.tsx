import React from 'react';
import {GeoJSONSource,Layer,LayerAnnotation} from '@maplibre/maplibre-react-native';
import type {LocationObject} from 'expo-location';
import {liveMapPosition} from './live-map-model.mjs';
import {destinationCirclePolygon} from './route-model.mjs';
export function LivePositionLayers({fix,now,id}:{fix:LocationObject|null,now:number,id:string}){
 const position=liveMapPosition(fix,now);if(!position)return null;
 const accuracy=destinationCirclePolygon(position.point,position.accuracyMeters);
 return <>
  {accuracy&&<GeoJSONSource id={id+'-accuracy-source'} data={accuracy}>
   <Layer id={id+'-accuracy-fill'} type="fill" paint={{'fill-color':'#2563eb','fill-opacity':0.12}}/>
   <Layer id={id+'-accuracy-edge'} type="line" paint={{'line-color':'#2563eb','line-opacity':0.3,'line-width':1}}/>
  </GeoJSONSource>}
  <LayerAnnotation id={id+'-point'} lngLat={position.coordinate} animated animationDuration={700}>
   <Layer id={id+'-halo'} type="circle" paint={{'circle-radius':14,'circle-color':'#2563eb','circle-opacity':0.15}}/>
   <Layer id={id+'-dot'} type="circle" paint={{'circle-radius':8,'circle-color':'#2563eb','circle-stroke-color':'#ffffff','circle-stroke-width':3}}/>
  </LayerAnnotation>
 </>;
}
