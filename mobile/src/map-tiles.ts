import {TransformRequestManager} from '@maplibre/maplibre-react-native';

TransformRequestManager.addHeader({
 id:'daari-osm-agent',
 name:'User-Agent',
 value:'Daari/0.1 (com.daari.journey; development)',
 match:/^https:\/\/tile\.openstreetmap\.org\//
});

export const mapTileUrl=process.env.EXPO_PUBLIC_MAP_TILE_URL||'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const mapTileAttribution=process.env.EXPO_PUBLIC_MAP_ATTRIBUTION||'© OpenStreetMap contributors';

export const mapStyle={
 version:8 as const,
 sources:{
  osm:{
   type:'raster' as const,
   tiles:[mapTileUrl],
   tileSize:256,
   maxzoom:19,
   attribution:mapTileAttribution
  }
 },
 layers:[{id:'streets',type:'raster' as const,source:'osm'}]
};
