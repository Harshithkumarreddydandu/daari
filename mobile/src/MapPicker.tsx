import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Camera, Map, ViewAnnotation } from '@maplibre/maplibre-react-native';
import type { CameraRef, MapRef } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import type { LocationObject } from 'expo-location';
import { validPoint } from './alarm-engine.mjs';
import { LivePositionLayers } from './LivePositionLayers';
import { acceptLocationFix, followLocationTarget, liveMapPosition } from './live-map-model.mjs';
import { mapStyle, mapTileAttribution } from './map-tiles';
import { tapConfirm, tapSelection } from './motion';
import { searchPlaces } from './place-search-client';
import { parseCoordinates } from './place-search.mjs';
import type { JourneyMode } from './journey-options.mjs';
import type { Point } from './alarm-engine.mjs';

type Selection = Point & { label: string; title?: string; detail?: string; kind?: string; zoom?: number };

type Props = {
  travelMode?: JourneyMode;
  initial: (Point & { label?: string }) | null;
  currentFix?: LocationObject | null;
  onChoose: (point: Selection) => void;
  onClose: () => void;
};

export function MapPicker({ initial, currentFix = null, onChoose, onClose, travelMode = 'bus' }: Props) {
  const searchSequence = useRef(0);
  const [searching, setSearching] = useState(false);
  const [matches, setMatches] = useState<Selection[]>([]);
  const mapRef = useRef<MapRef>(null);
  const camera = useRef<CameraRef>(null);
  const alive = useRef(true);
  const watcher = useRef<Location.LocationSubscription | null>(null);

  const [userFix, setUserFix] = useState<LocationObject | null>(() =>
    liveMapPosition(currentFix) ? currentFix : null,
  );
  const [selected, setSelected] = useState<Selection | null>(
    initial ? { ...initial, label: initial.label || 'Selected destination' } : null,
  );
  const [now, setNow] = useState(Date.now());
  const [mapReady, setMapReady] = useState(false);
  const [following, setFollowing] = useState(!initial);
  const prevFollow = useRef<{ latitude: number; longitude: number } | null>(
    initial ? null : (liveMapPosition(currentFix)?.point ?? null),
  );
  const [query, setQuery] = useState('');
  const [locating, setLocating] = useState(false);
  const [status, setStatus] = useState('Loading online street map…');

  const [initialView] = useState(() => {
    const startPos = liveMapPosition(currentFix);
    if (initial) return { center: [initial.longitude, initial.latitude] as [number, number], zoom: 14 };
    if (startPos) {
      return { center: startPos.coordinate, zoom: 14 };
    }
    return { center: [78.9629, 20.5937] as [number, number], zoom: 4.2 };
  });

  const loadTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  async function startLiveWatcher() {
    watcher.current?.remove();
    watcher.current = null;
    try {
      const sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 1000, distanceInterval: 1 },
        (fix) => {
          if (alive.current && acceptLocationFix(null, fix, Date.now())) {
            setUserFix(fix);
            setNow(Date.now());
          }
        },
      );
      if (!alive.current) {
        sub.remove();
        return;
      }
      watcher.current = sub;
    } catch {
      // Foreground watcher is optional inside the destination picker.
    }
  }

  useEffect(() => {
    alive.current = true;
    loadTimer.current = setTimeout(
      () => setStatus('Map needs internet. Reconnect and reopen if it stays blank.'),
      15000,
    );
    void Location.getForegroundPermissionsAsync()
      .then((perm) => {
        if (perm.granted && alive.current) void startLiveWatcher();
      })
      .catch(() => {});
    return () => {
      alive.current = false;
      searchSequence.current++;
      clearTimeout(loadTimer.current);
      watcher.current?.remove();
      watcher.current = null;
    };
  }, []);

  useEffect(() => {
    const ticker = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(ticker);
  }, []);

  useEffect(() => {
    const target = followLocationTarget(userFix, {
      enabled: following,
      ready: mapReady,
      previous: prevFollow.current,
    });
    if (!target) return;
    camera.current?.easeTo({ ...target, duration: 700 });
    prevFollow.current = target.point;
  }, [userFix?.timestamp, userFix?.coords.latitude, userFix?.coords.longitude, following, mapReady]);

  function select(latitude: number, longitude: number, label = 'Selected map point') {
    if (!validPoint({ latitude, longitude })) return;
    tapSelection();
    setSelected({ latitude, longitude, label });
    setStatus('Check the pin, then confirm below.');
  }

  async function searchAddress() {
    const address = query.trim();
    const exact = parseCoordinates(address);
    if (exact) {
      Keyboard.dismiss();
      setFollowing(false);
      camera.current?.easeTo({ center: [exact.longitude, exact.latitude], zoom: 16, duration: 400 });
      select(exact.latitude, exact.longitude, `Map pin ${exact.latitude}, ${exact.longitude}`);
      return;
    }
    if (address.length < 3) {
      setStatus('Enter a place and country, or latitude, longitude.');
      return;
    }
    const sequence = ++searchSequence.current;
    setSearching(true);
    setMatches([]);
    setStatus('Searching place and street names…');
    Keyboard.dismiss();
    try {
      const points = await searchPlaces(address);
      if (!alive.current || sequence !== searchSequence.current) return;
      setMatches(points);
      setStatus(
        points.length
          ? 'Choose a result, then check the pin on the map before confirming.'
          : 'No address found. Add the region and country, or tap the map.',
      );
    } catch (error) {
      if (alive.current && sequence === searchSequence.current) {
        setStatus(error instanceof Error ? error.message : 'Address search unavailable. Tap the map instead.');
      }
    } finally {
      if (alive.current && sequence === searchSequence.current) setSearching(false);
    }
  }

  async function locate() {
    tapSelection();
    setLocating(true);
    setStatus('Finding your live location…');
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted) {
        throw Error('Location permission denied. Choose a city or tap the map.');
      }
      const fix = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(Error('Location timed out. Try outdoors, or choose a city.')), 15000);
        }),
      ]);
      if (!alive.current) return;
      setUserFix(fix);
      setNow(Date.now());
      void startLiveWatcher();
      const { latitude, longitude, accuracy } = fix.coords;
      prevFollow.current = { latitude, longitude };
      setFollowing(true);
      if (mapReady) {
        camera.current?.easeTo({ center: [longitude, latitude], zoom: 15, bearing: 0, duration: 450 });
      }
      setStatus(
        `Following live GPS${accuracy === null ? '' : ` (±${Math.round(accuracy)} m)`}. Tap your destination stop on the map.`,
      );
    } catch (error) {
      if (alive.current) setStatus(error instanceof Error ? error.message : 'Location unavailable. Tap the map instead.');
    } finally {
      clearTimeout(timeout);
      if (alive.current) setLocating(false);
    }
  }

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.screen}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.title}>Choose destination</Text>
            <Text style={styles.subtitle}>Search anywhere or tap your stop on the map</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Cancel</Text>
          </Pressable>
        </View>

        <View style={styles.searchBarRow}>
          <TextInput
            accessibilityLabel="Search destination address"
            placeholder={travelMode === 'train' ? 'Station, city, country' : 'Village, town, city, address or coordinates'}
            placeholderTextColor="#7b8f82"
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setSelected(null);
              setMatches([]);
              searchSequence.current++;
              setSearching(false);
            }}
            returnKeyType="search"
            onSubmitEditing={() => void searchAddress()}
            maxLength={240}
            style={styles.input}
            autoCorrect={false}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search places"
            disabled={searching}
            style={styles.searchBtn}
            onPress={() => void searchAddress()}
          >
            <Ionicons name="search" size={18} color="#183f35" />
            <Text style={styles.searchBtnText}>{searching ? '…' : 'Find'}</Text>
          </Pressable>
        </View>

        {!!matches.length && (
          <ScrollView style={styles.resultsList} keyboardShouldPersistTaps="handled">
            {matches.map((point, index) => (
              <Pressable
                key={index}
                accessibilityRole="button"
                style={styles.resultRow}
                onPress={() => {
                  setFollowing(false);
                  camera.current?.easeTo({
                    center: [point.longitude, point.latitude],
                    zoom: point.zoom || 16,
                    duration: 400,
                  });
                  select(point.latitude, point.longitude, point.label);
                  setMatches([]);
                }}
              >
                <Text style={styles.link}>{point.title || point.label}</Text>
                {!!point.detail && <Text style={styles.body}>{point.detail}</Text>}
                <Text style={styles.caption}>
                  {point.kind || 'Place'} · {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <View style={styles.mapFrame}>
          <Map
            ref={mapRef}
            style={styles.map}
            mapStyle={mapStyle}
            androidView="texture"
            attribution
            scaleBar
            touchPitch={false}
            onDidFinishLoadingMap={() => {
              clearTimeout(loadTimer.current);
              setMapReady(true);
              setStatus('Tap the map, drag the pin, or tap Pin center.');
            }}
            onDidFailLoadingMap={() => {
              clearTimeout(loadTimer.current);
              setStatus('Map unavailable. Check your internet and reopen the map.');
            }}
            onRegionWillChange={(event) => {
              if (event.nativeEvent.userInteraction) setFollowing(false);
            }}
            onPress={(event) => {
              const [longitude, latitude] = event.nativeEvent.lngLat;
              select(latitude, longitude);
            }}
          >
            <Camera ref={camera} initialViewState={initialView} minZoom={1} maxZoom={19} />
            <LivePositionLayers fix={userFix} now={now} id="picker-live" />
            {selected && (
              <ViewAnnotation
                id="destination"
                lngLat={[selected.longitude, selected.latitude]}
                draggable
                onDragEnd={(event) => {
                  const [longitude, latitude] = event.nativeEvent.lngLat;
                  select(latitude, longitude, `Map pin ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
                }}
              >
                <View style={styles.pin} />
              </ViewAnnotation>
            )}
          </Map>

          <View pointerEvents="none" style={styles.crosshairWrap}>
            {!selected ? (
              <View style={styles.centerPinMarker}>
                <Ionicons name="location" size={38} color="#c94032" />
                <View style={styles.centerPinShadow} />
              </View>
            ) : (
              <>
                <View style={styles.crosshairRing} />
                <View style={styles.crosshairDot} />
              </>
            )}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Drop pin at map center"
            style={styles.centerPinFab}
            onPress={() => {
              void mapRef.current?.getCenter().then(([longitude, latitude]) => {
                setFollowing(false);
                select(latitude, longitude, `Map pin ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
              }).catch(() => setStatus('Tap anywhere on the map to place your pin.'));
            }}
          >
            <Ionicons name="pin" size={16} color="#183f35" />
            <Text style={styles.centerPinFabText}>Pin center</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Follow my live location"
            accessibilityState={{ selected: following }}
            disabled={locating}
            style={[styles.locateFab, following && styles.locateFabActive]}
            onPress={() => void locate()}
          >
            <Ionicons name={following ? 'navigate' : 'locate'} size={18} color={following ? '#ffffff' : '#2563eb'} />
            <Text style={[styles.locateFabText, following && styles.locateFabTextActive]}>
              {locating ? 'Locating…' : following ? 'Following' : 'Follow me'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="link"
            accessibilityLabel="OpenStreetMap attribution"
            style={styles.attribution}
            onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright')}
          >
            <Text style={styles.attributionText}>{mapTileAttribution}</Text>
          </Pressable>
        </View>

        <View style={styles.bottom}>
          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={styles.legendBlue} />
              <Text style={styles.legendText}>You (live GPS)</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendPin} />
              <Text style={styles.legendText}>Selected stop</Text>
            </View>
          </View>
          <Text accessibilityLiveRegion="polite" style={styles.body}>
            {status}
          </Text>
          {selected && <Text style={styles.selectedTitle}>{selected.label}</Text>}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !selected && !mapReady }}
            disabled={!selected && !mapReady}
            style={[styles.primary, !selected && !mapReady && styles.disabled]}
            onPress={() => {
              if (selected) {
                tapConfirm();
                onChoose(selected);
                return;
              }
              if (mapReady) {
                void mapRef.current?.getCenter().then(([longitude, latitude]) => {
                  tapConfirm();
                  onChoose({
                    latitude,
                    longitude,
                    label: `Map pin ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
                  });
                }).catch(() => setStatus('Tap anywhere on the map to place your destination pin.'));
              }
            }}
          >
            <Text style={styles.primaryText}>{selected ? 'Use this destination' : 'Set center pin as destination'}</Text>
          </Pressable>
          <Text style={styles.caption}>
            Search: Photon / © OpenStreetMap. City results select a centre; enter a full street address for a specific place.
          </Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8f4' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 12,
  },
  headerCopy: { flex: 1 },
  title: { fontSize: 22, fontWeight: '800', color: '#183f35', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: '#526349', marginTop: 2 },
  closeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cfdbc4',
    backgroundColor: '#ffffff',
    justifyContent: 'center',
  },
  closeText: { color: '#183f35', fontWeight: '700', fontSize: 14 },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  input: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#cfdbc4',
    borderRadius: 14,
    backgroundColor: '#ffffff',
    color: '#183f35',
    fontSize: 15,
  },
  searchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#ddf5a1',
    borderWidth: 1,
    borderColor: '#b9d483',
  },
  searchBtnText: { color: '#183f35', fontWeight: '700', fontSize: 15 },
  resultsList: {
    maxHeight: 220,
    marginHorizontal: 20,
    marginBottom: 8,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dfe5d6',
  },
  resultRow: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#eef2ea', gap: 2 },
  link: { color: '#183f35', fontWeight: '700', fontSize: 15 },
  mapFrame: { flex: 1, minHeight: 180, backgroundColor: '#e7eddf' },
  map: { flex: 1 },
  pin: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#d5b468', borderWidth: 4, borderColor: '#183f35' },
  crosshairWrap: { position: 'absolute', left: '50%', top: '50%', width: 44, height: 48, marginLeft: -22, marginTop: -38, alignItems: 'center', justifyContent: 'center' },
  centerPinMarker: { alignItems: 'center', justifyContent: 'flex-end', height: 46 },
  centerPinShadow: { width: 10, height: 4, borderRadius: 5, backgroundColor: '#183f3566', marginTop: -3 },
  crosshairRing: { marginTop: 14, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#183f3599', backgroundColor: '#ffffff33' },
  crosshairDot: { position: 'absolute', top: 35, width: 6, height: 6, borderRadius: 3, backgroundColor: '#183f35' },
  centerPinFab: {
    position: 'absolute',
    left: 14,
    bottom: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: '#ddf5a1',
    borderWidth: 1,
    borderColor: '#9db86b',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 5,
  },
  centerPinFabText: { color: '#183f35', fontWeight: '700', fontSize: 13 },
  locateFab: {
    position: 'absolute',
    right: 14,
    bottom: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: '#fffffff5',
    borderWidth: 1,
    borderColor: '#cfdbc4',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 10,
    elevation: 5,
  },
  locateFabActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  locateFabText: { color: '#183f35', fontWeight: '700', fontSize: 13 },
  locateFabTextActive: { color: '#ffffff' },
  attribution: { position: 'absolute', bottom: 4, right: 4, backgroundColor: '#ffffffed', paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4 },
  attributionText: { fontSize: 10, color: '#234e43' },
  bottom: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 10,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#dfe5d6',
  },
  legendRow: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendBlue: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#2563eb', borderWidth: 2, borderColor: '#dbeafe' },
  legendPin: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#d5b468', borderWidth: 2, borderColor: '#183f35' },
  legendText: { fontSize: 12, fontWeight: '600', color: '#40594c' },
  body: { fontSize: 14, lineHeight: 20, color: '#526349' },
  selectedTitle: { fontSize: 16, fontWeight: '700', color: '#183f35' },
  caption: { fontSize: 12, lineHeight: 17, color: '#6a765f' },
  primary: { padding: 16, minHeight: 52, borderRadius: 14, backgroundColor: '#183f35', alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.45 },
});
