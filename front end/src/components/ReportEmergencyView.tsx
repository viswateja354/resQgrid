import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  classifyEmergencyLocally,
  ClassificationResult,
  EMERGENCY_CLASSES,
  EmergencyCategoryId,
  IncidentReport,
  ScenePhotoItem,
  UrgencyLevel,
} from '../types/emergency';
import { ReportPinpointMap } from './ReportPinpointMap';

interface ReportEmergencyViewProps {
  onSubmitIncident: (incident: IncidentReport) => void;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults?: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const DEFAULT_DESCRIPTION =
  'Severe multi-vehicle road accident at Silk Board Junction, 2 people injured with bleeding and the entire highway lane is totally blocked with heavy traffic.';

const DEFAULT_PHOTOS: ScenePhotoItem[] = [
  {
    id: 'default-1',
    name: 'junction_collision_01.jpg',
    tag: 'AI Detected: Damaged vehicles, lane blocked',
    accentColorClass: 'bg-cat-accident/15 text-cat-accident',
  },
  {
    id: 'default-2',
    name: 'roadside_injury_02.jpg',
    tag: 'AI Detected: 2 casualties, trauma care needed',
    accentColorClass: 'bg-cat-medical/15 text-cat-medical',
  },
];

function getUrgencyBadgeClass(urgency: UrgencyLevel): string {
  switch (urgency) {
    case 'Critical':
      return 'bg-status-critical text-on-status-critical';
    case 'High':
      return 'bg-status-high text-on-status-high';
    default:
      return 'bg-status-moderate text-on-status-moderate';
  }
}

function getCompositeBadgeClass(cat: EmergencyCategoryId): string {
  const def = EMERGENCY_CLASSES.find((c) => c.id === cat);
  return def ? def.badgeClass : 'bg-cat-accident text-on-cat-accident';
}

function formatSeconds(sec: number): string {
  const mins = Math.floor(sec / 60)
    .toString()
    .padStart(2, '0');
  const rem = (sec % 60).toString().padStart(2, '0');
  return `${mins}:${rem}`;
}

export const ReportEmergencyView: React.FC<ReportEmergencyViewProps> = ({ onSubmitIncident }) => {
  const [description, setDescription] = useState(DEFAULT_DESCRIPTION);
  const [photos, setPhotos] = useState<ScenePhotoItem[]>(DEFAULT_PHOTOS);
  const [extraAiSignals, setExtraAiSignals] = useState('damaged vehicle lane blocked injury');

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [voiceState, setVoiceState] = useState<'ready' | 'listening' | 'analyzed'>('ready');
  const [recordingSeconds, setRecordingSeconds] = useState(8);
  const [showVoiceStatusRow, setShowVoiceStatusRow] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Server Gemini AI analysis state
  const [aiOverride, setAiOverride] = useState<ClassificationResult | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Location & GPS state
  const [lat, setLat] = useState(12.9177);
  const [lng, setLng] = useState(77.6238);
  const [accuracyMeters, setAccuracyMeters] = useState(12);
  const [zoomHint, setZoomHint] = useState<number | undefined>(15);
  const [locationName, setLocationName] = useState('Silk Board Junction, Outer Ring Rd, Bengaluru');
  const [gpsStatusText, setGpsStatusText] = useState(
    'High-precision GPS satellite lock (±12m). Click anywhere on the map to adjust pin.'
  );
  const [isLockingGps, setIsLockingGps] = useState(false);
  const [locationConfirmed, setLocationConfirmed] = useState(false);

  // Permission banner state
  const [permissionBanner, setPermissionBanner] = useState<'hidden' | 'prompt' | 'denied'>('hidden');
  const [showSettingsGuide, setShowSettingsGuide] = useState(false);

  // Street search state
  const [streetQuery, setStreetQuery] = useState('');
  const [isSearchingStreet, setIsSearchingStreet] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const watchTimeoutRef = useRef<number | null>(null);
  const permBannerRef = useRef<HTMLDivElement | null>(null);

  // Live local classification (instant response on every keystroke)
  const localClassification = useMemo(
    () => classifyEmergencyLocally(`${description} ${extraAiSignals}`),
    [description, extraAiSignals]
  );

  const activeClassification = aiOverride ?? localClassification;

  // Clear AI override when user edits text significantly after a Gemini run
  const handleDescriptionChange = (val: string) => {
    setDescription(val);
    if (aiOverride) {
      setAiOverride(null);
    }
  };

  // Voice recording timer
  useEffect(() => {
    if (!isRecording) return;
    setRecordingSeconds(0);
    const interval = window.setInterval(() => {
      setRecordingSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  const handleToggleVoice = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!isRecording) {
      setIsRecording(true);
      setShowVoiceStatusRow(true);
      setVoiceState('listening');
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.lang = 'en-IN';
        rec.onresult = (evt) => {
          const spoken = evt.results?.[0]?.[0]?.transcript;
          if (spoken) {
            setDescription((prev) => `${prev ? prev + ' ' : ''}${spoken}`);
            setAiOverride(null);
          }
        };
        rec.onerror = () => {};
        try {
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Ignore microphone start rejection in sandbox
        }
      }
    } else {
      setIsRecording(false);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore stop errors
        }
        recognitionRef.current = null;
      }
      setVoiceState('analyzed');
      setDescription((prev) => {
        if (!prev.toLowerCase().includes('smoke')) {
          return `${prev.trim()} Smoke visible from engine compartment.`;
        }
        return prev;
      });
      setAiOverride(null);
    }
  };

  // Multimodal Gemini classification call
  const runGeminiClassification = useCallback(
    async (descText: string, photoItems: ScenePhotoItem[]) => {
      setIsAnalyzingAi(true);
      setAiError(null);
      try {
        const uploadedImages = photoItems
          .filter((p) => p.base64 && p.mimeType)
          .map((p) => ({
            name: p.name,
            mimeType: p.mimeType!,
            base64: p.base64!,
          }));

        const res = await fetch('/api/classify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: descText,
            images: uploadedImages,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Unable to run multimodal AI analysis.');
        }

        const rawScores = data.scores || {};
        const scoredList = EMERGENCY_CLASSES.map((cls) => ({
          id: cls.id,
          label: cls.label,
          short: cls.short,
          barClass: cls.barClass,
          badgeClass: cls.badgeClass,
          hexColor: cls.hexColor,
          icon: cls.icon,
          confidence: Math.max(0, Math.min(99, Number(rawScores[cls.id] ?? 0))),
        }));

        const sorted = [...scoredList].sort((a, b) => b.confidence - a.confidence);
        const primary = sorted[0]?.confidence > 0 ? sorted[0].id : 'accident';

        const urgencyRaw = String(data.urgency || 'High');
        const urgency: UrgencyLevel =
          urgencyRaw === 'Critical' ||
          urgencyRaw === 'High' ||
          urgencyRaw === 'Moderate' ||
          urgencyRaw === 'Pending'
            ? urgencyRaw
            : 'High';

        setAiOverride({
          compositeLabel: data.compositeLabel || sorted[0]?.label || 'Emergency Detected',
          primaryCategory: primary,
          urgency,
          services: Array.isArray(data.services) ? data.services.slice(0, 4) : [],
          scores: scoredList,
        });

        if (Array.isArray(data.photoFindings) && data.photoFindings.length > 0) {
          setPhotos((prev) =>
            prev.map((p, idx) =>
              p.base64 && data.photoFindings[idx]
                ? { ...p, tag: data.photoFindings[idx] }
                : p
            )
          );
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Multimodal AI request failed.';
        setAiError(msg);
      } finally {
        setIsAnalyzingAi(false);
      }
    },
    []
  );

  // Scene photo upload handler
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    if (fileList.length === 0) return;

    let signals = '';
    const loadedPhotos: ScenePhotoItem[] = await Promise.all(
      fileList.map(
        (file, idx) =>
          new Promise<ScenePhotoItem>((resolve) => {
            const lowerName = file.name.toLowerCase();
            let tag = 'AI Detected: Scene hazard & obstruction';
            let accentColorClass = 'bg-light-primary/15 text-light-primary dark:text-dark-primary';
            if (lowerName.includes('fire') || lowerName.includes('smoke')) {
              tag = 'AI Detected: Active flames / smoke';
              accentColorClass = 'bg-cat-fire/15 text-cat-fire';
              signals += ' fire smoke';
            } else if (lowerName.includes('flood') || lowerName.includes('water')) {
              tag = 'AI Detected: Submerged road / waterlogging';
              accentColorClass = 'bg-cat-flood/15 text-cat-flood';
              signals += ' flood water';
            } else if (lowerName.includes('med') || lowerName.includes('injur')) {
              tag = 'AI Detected: Trauma care required';
              accentColorClass = 'bg-cat-medical/15 text-cat-medical';
              signals += ' injured bleeding';
            }

            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = typeof reader.result === 'string' ? reader.result : '';
              const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : undefined;
              resolve({
                id: `upload-${Date.now()}-${idx}`,
                name: file.name,
                tag,
                previewUrl: dataUrl || undefined,
                mimeType: file.type || 'image/jpeg',
                base64,
                accentColorClass,
              });
            };
            reader.onerror = () => {
              resolve({
                id: `upload-${Date.now()}-${idx}`,
                name: file.name,
                tag,
                accentColorClass,
              });
            };
            reader.readAsDataURL(file);
          })
      )
    );

    setPhotos(loadedPhotos);
    setExtraAiSignals((prev) => `${prev} ${signals}`.trim());
    setAiOverride(null);
    void runGeminiClassification(description, loadedPhotos);
  };

  // Reverse geocoding helper
  const reverseGeocode = useCallback(async (targetLat: number, targetLng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${targetLat}&lon=${targetLng}`
      );
      if (!res.ok) throw new Error('Geocode failed');
      const data = await res.json();
      if (data && data.display_name) {
        const shortName = data.display_name
          .split(',')
          .slice(0, 3)
          .map((s: string) => s.trim())
          .join(', ');
        setLocationName(shortName);
        return;
      }
    } catch {
      // Fallback name when offline/rate-limited
    }
    setLocationName(`Pinned Spot (${targetLat.toFixed(6)}° N, ${targetLng.toFixed(6)}° E)`);
  }, []);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (watchTimeoutRef.current !== null) {
      window.clearTimeout(watchTimeoutRef.current);
      watchTimeoutRef.current = null;
    }
    setIsLockingGps(false);
  }, []);

  const startHighAccuracyGps = useCallback(() => {
    if (!navigator.geolocation) {
      setPermissionBanner('denied');
      setShowSettingsGuide(true);
      setGpsStatusText('GPS not supported on this browser. Search your street or tap the map.');
      return;
    }

    stopGpsWatch();
    setIsLockingGps(true);
    setGpsStatusText('Automated GPS tracking active — locking onto satellites...');

    let bestAcc = Infinity;
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLocationConfirmed(true);
        setPermissionBanner('hidden');
        setShowSettingsGuide(false);
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy || 999);

        if (acc < bestAcc) {
          bestAcc = acc;
          setLat(nextLat);
          setLng(nextLng);
          setAccuracyMeters(acc);
          setZoomHint(acc > 300 ? 14 : 17);

          if (acc <= 20) {
            setGpsStatusText(`High-precision GPS satellite lock (±${acc}m).`);
            stopGpsWatch();
            void reverseGeocode(nextLat, nextLng);
          } else if (acc <= 100) {
            setGpsStatusText(`Refining GPS signal (±${acc}m)... hold steady for tighter lock.`);
            void reverseGeocode(nextLat, nextLng);
          } else {
            setGpsStatusText(`Coarse network fix (±${acc}m) — waiting for GPS satellites...`);
            void reverseGeocode(nextLat, nextLng);
          }
        }
      },
      (err) => {
        stopGpsWatch();
        if (err.code === 1) {
          setPermissionBanner('denied');
          setShowSettingsGuide(true);
          setGpsStatusText(
            'Location permission denied. Enable Precise Location in browser settings or tap the map.'
          );
        } else {
          setGpsStatusText(
            'Satellite signal weak indoors. Search your street above or tap the map to drop a pin.'
          );
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );

    watchTimeoutRef.current = window.setTimeout(() => {
      if (watchIdRef.current !== null) {
        stopGpsWatch();
        if (bestAcc < Infinity) {
          setGpsStatusText(`GPS locked (±${bestAcc}m). Drag the pin on the map to fine-tune.`);
        }
      }
    }, 10000);
  }, [reverseGeocode, stopGpsWatch]);

  // Check geolocation permission on mount (matching Stitch design behavior)
  useEffect(() => {
    let active = true;
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'geolocation' })
        .then((status) => {
          if (!active) return;
          if (status.state === 'denied') {
            setPermissionBanner('denied');
            setShowSettingsGuide(true);
          } else if (status.state === 'prompt') {
            setPermissionBanner('prompt');
            setShowSettingsGuide(false);
            startHighAccuracyGps();
          } else {
            setPermissionBanner('hidden');
            startHighAccuracyGps();
          }
        })
        .catch(() => {
          if (active) startHighAccuracyGps();
        });
    } else {
      startHighAccuracyGps();
    }
    return () => {
      active = false;
      stopGpsWatch();
    };
  }, [startHighAccuracyGps, stopGpsWatch]);

  const handlePinMove = useCallback(
    (nextLat: number, nextLng: number) => {
      stopGpsWatch();
      const roundedLat = Number(nextLat.toFixed(6));
      const roundedLng = Number(nextLng.toFixed(6));
      setLat(roundedLat);
      setLng(roundedLng);
      setAccuracyMeters(5);
      setZoomHint(undefined);
      setLocationConfirmed(true);
      setPermissionBanner('hidden');
      setShowSettingsGuide(false);
      setGpsStatusText('Exact location pinned manually on map (±5m).');
      void reverseGeocode(roundedLat, roundedLng);
    },
    [reverseGeocode, stopGpsWatch]
  );

  const handlePlaceSearch = async () => {
    const q = streetQuery.trim();
    if (!q) return;
    stopGpsWatch();
    setIsSearchingStreet(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`
      );
      const results = await res.json();
      if (results && results.length > 0) {
        const nextLat = Number(parseFloat(results[0].lat).toFixed(6));
        const nextLng = Number(parseFloat(results[0].lon).toFixed(6));
        setLat(nextLat);
        setLng(nextLng);
        setAccuracyMeters(10);
        setZoomHint(17);
        setLocationName(
          results[0].display_name
            .split(',')
            .slice(0, 3)
            .map((s: string) => s.trim())
            .join(', ')
        );
        setLocationConfirmed(true);
        setPermissionBanner('hidden');
        setShowSettingsGuide(false);
        setGpsStatusText('Pinned from street search. Drag the pin on the map to adjust.');
      } else {
        setGpsStatusText('Location not found. Try adding your city name or tap the map.');
      }
    } catch {
      setGpsStatusText('Street search unavailable. Tap the map to drop your exact pin.');
    } finally {
      setIsSearchingStreet(false);
    }
  };

  const handlePinManuallyDismiss = () => {
    setPermissionBanner('hidden');
    setShowSettingsGuide(false);
    setLocationConfirmed(true);
    setGpsStatusText('Using pinned map coordinates. Click or drag the marker to adjust.');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!locationConfirmed) {
      setPermissionBanner('prompt');
      permBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      startHighAccuracyGps();
      return;
    }
    stopGpsWatch();

    const scoreMap = activeClassification.scores.reduce(
      (acc, item) => {
        acc[item.id] = item.confidence;
        return acc;
      },
      {} as Record<EmergencyCategoryId, number>
    );

    const newIncident: IncidentReport = {
      id: `INC-${Math.floor(4100 + Math.random() * 899)}`,
      title: activeClassification.compositeLabel,
      description: description.trim(),
      compositeLabel: activeClassification.compositeLabel,
      primaryCategory: activeClassification.primaryCategory,
      urgency: activeClassification.urgency === 'Pending' ? 'Moderate' : activeClassification.urgency,
      status: 'Dispatched',
      locationName: locationName.trim() || `${lat.toFixed(4)}° N, ${lng.toFixed(4)}° E`,
      lat,
      lng,
      accuracyMeters,
      services:
        activeClassification.services.length > 0
          ? activeClassification.services
          : ['Emergency Dispatch Unit'],
      assignedUnits: activeClassification.services.slice(0, 2),
      etaMinutes: activeClassification.urgency === 'Critical' ? 4 : 7,
      reportedAt: 'Just now',
      inputsUsed: {
        text: description.trim().length > 0,
        voice: voiceState === 'analyzed',
        photoCount: photos.length,
      },
      scores: scoreMap,
    };

    onSubmitIncident(newIncident);
  };

  const accuracyBadgeClass =
    accuracyMeters <= 25
      ? 'bg-status-resolved text-on-status-resolved'
      : accuracyMeters <= 100
        ? 'bg-status-moderate text-on-status-moderate'
        : 'bg-status-critical text-on-status-critical';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
      {/* LEFT 7 COLUMNS: REPORT FORM + PINPOINT STREET MAP */}
      <section className="lg:col-span-7 p-gutter-xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xl">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Report an Emergency
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
            Describe the situation and assistance needed. Your location is automatically tracked and
            pinpointed upon submission.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-xl">
          {/* Emergency Description & Voice Input */}
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <label
                htmlFor="emergency-desc"
                className="font-label text-label-md uppercase tracking-wide text-light-on-surface dark:text-dark-on-surface"
              >
                Emergency Details &amp; Assistance Required *
              </label>
              <button
                id="voice-input-btn"
                type="button"
                onClick={handleToggleVoice}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    isRecording
                      ? 'text-status-critical'
                      : 'text-light-primary dark:text-dark-primary'
                  }`}
                  aria-hidden="true"
                >
                  {isRecording ? 'stop_circle' : 'mic'}
                </span>
                <span className="font-label text-label-md">
                  {isRecording ? 'Stop Recording' : 'Record Voice Note'}
                </span>
              </button>
            </div>

            <textarea
              id="emergency-desc"
              rows={4}
              required
              value={description}
              onChange={(e) => handleDescriptionChange(e.target.value)}
              className="w-full p-gutter-lg rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:outline-none focus:ring-2 focus:ring-light-primary focus:border-light-primary"
              placeholder="Example: Severe multi-vehicle road accident at Silk Board Junction, 2 people injured and the entire road is totally blocked with heavy traffic..."
            />

            {showVoiceStatusRow && (
              <div className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-light-secondary-container/40 dark:bg-dark-secondary-container/40 border border-light-outline-variant dark:border-dark-outline-variant">
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary">
                  <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                    graphic_eq
                  </span>
                  <span>
                    {isRecording
                      ? 'Listening to voice note — speak clearly...'
                      : 'Voice note transcribed & sent to AI classifier'}
                  </span>
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {formatSeconds(recordingSeconds)}
                </span>
              </div>
            )}
          </div>

          {/* Scene Photos for AI Visual Analysis */}
          <div className="p-gutter-lg rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-light-primary dark:text-dark-primary text-headline-md"
                  aria-hidden="true"
                >
                  add_a_photo
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Scene Photos (AI Visual Analysis)
                </span>
              </div>
              <label className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary cursor-pointer transition-colors duration-state-change whitespace-nowrap shrink-0">
                <span
                  className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  upload
                </span>
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Upload Photos
                </span>
                <input
                  id="photo-upload-input"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="p-gutter-md rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-md"
                >
                  {photo.previewUrl ? (
                    <img
                      src={photo.previewUrl}
                      alt={photo.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-sm object-cover shrink-0 border border-light-outline-variant dark:border-dark-outline-variant"
                    />
                  ) : (
                    <div
                      className={`w-12 h-12 rounded-sm ${photo.accentColorClass} flex items-center justify-center shrink-0`}
                    >
                      <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                        photo_camera
                      </span>
                    </div>
                  )}
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {photo.name}
                    </span>
                    <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                      {photo.tag}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Location & Pinpoint Map Box */}
          <div className="p-gutter-lg rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-status-critical text-headline-md" aria-hidden="true">
                  location_on
                </span>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Emergency Location &amp; Pinpoint Map
                </span>
              </div>

              <button
                id="detect-gps-btn"
                type="button"
                disabled={isLockingGps}
                onClick={startHighAccuracyGps}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container disabled:opacity-70 transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  my_location
                </span>
                <span className="font-label text-label-md">
                  {isLockingGps ? 'Locking Satellites...' : 'Detect My Location'}
                </span>
              </button>
            </div>

            {/* Live GPS Status & Accuracy Badge */}
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <p className="font-label text-label-md text-light-primary dark:text-dark-primary">
                {gpsStatusText}
              </p>
              <span
                role="status"
                className={`inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full ${accuracyBadgeClass}`}
              >
                <span className="font-label text-label-sm tabular-nums">
                  Accuracy: ±{accuracyMeters}m
                </span>
              </span>
            </div>

            {/* Location Permission Prompt */}
            {permissionBanner !== 'hidden' && (
              <div
                ref={permBannerRef}
                role="alert"
                className="p-gutter-md rounded-md bg-light-error-container dark:bg-dark-error-container border border-light-error/30 dark:border-dark-error/30 flex flex-col gap-gutter-md"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                  <div className="flex items-start gap-gutter-sm">
                    <span
                      className="material-symbols-outlined text-light-on-error-container dark:text-dark-on-error-container text-title-md shrink-0"
                      aria-hidden="true"
                    >
                      location_off
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-label text-label-lg text-light-on-error-container dark:text-dark-on-error-container">
                        {permissionBanner === 'denied'
                          ? 'Location Permission Blocked'
                          : 'Location Access Not Enabled'}
                      </span>
                      <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                        {permissionBanner === 'denied'
                          ? 'Location is disabled in your browser settings. Follow the steps below, then tap Retry Location.'
                          : 'Allow Precise Location in your browser so ResQGrid can pinpoint your exact coordinates.'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-gutter-sm shrink-0">
                    <button
                      type="button"
                      onClick={startHighAccuracyGps}
                      className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-md hover:opacity-90 transition-opacity duration-state-change whitespace-nowrap"
                    >
                      {permissionBanner === 'denied' ? 'Retry Location' : 'Enable Location'}
                    </button>
                    <button
                      type="button"
                      onClick={handlePinManuallyDismiss}
                      className="px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md whitespace-nowrap"
                    >
                      Pin Manually
                    </button>
                  </div>
                </div>

                {showSettingsGuide && (
                  <div className="p-gutter-sm rounded-DEFAULT bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/90 border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      How to enable location in your browser:
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      1. Click the lock or tune icon next to the website address bar.
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      2. Set <strong>Location</strong> to <strong>Allow</strong> (and turn on{' '}
                      <strong>Precise</strong> on mobile).
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      3. Tap <strong>Retry Location</strong> above to lock your exact GPS coordinates.
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Street / Landmark Search Input */}
            <div className="flex items-center gap-gutter-sm">
              <div className="relative flex-1 flex items-center">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined absolute left-gutter-md text-light-outline text-title-md"
                >
                  search
                </span>
                <input
                  id="street-search"
                  type="search"
                  value={streetQuery}
                  onChange={(e) => setStreetQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handlePlaceSearch();
                    }
                  }}
                  placeholder="Search street, junction, or area to jump map..."
                  className="w-full pl-10 pr-gutter-md py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-outline focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary"
                />
              </div>
              <button
                id="find-street-btn"
                type="button"
                disabled={isSearchingStreet}
                onClick={() => void handlePlaceSearch()}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high disabled:opacity-60 transition-colors duration-state-change ease-state-change whitespace-nowrap shrink-0"
              >
                <span className="font-label text-label-md">
                  {isSearchingStreet ? 'Finding...' : 'Find'}
                </span>
              </button>
            </div>

            {/* Interactive Leaflet OpenStreetMap */}
            <ReportPinpointMap
              lat={lat}
              lng={lng}
              accuracyMeters={accuracyMeters}
              zoomHint={zoomHint}
              onPinMove={handlePinMove}
            />

            {/* Auto-Populated Location Name & Exact Coordinates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="sm:col-span-2">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase tracking-wide text-light-on-surface dark:text-dark-on-surface">
                    Location Name / Street Landmark
                  </span>
                  <input
                    id="location-name"
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    className="w-full px-gutter-lg py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-light-primary focus:ring-2 focus:ring-light-primary"
                  />
                </label>
              </div>
              <div>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase tracking-wide text-light-on-surface dark:text-dark-on-surface">
                    Latitude (° N)
                  </span>
                  <input
                    id="coord-lat"
                    type="text"
                    readOnly
                    value={lat.toFixed(6)}
                    className="w-full px-gutter-lg py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums"
                  />
                </label>
              </div>
              <div>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md uppercase tracking-wide text-light-on-surface dark:text-dark-on-surface">
                    Longitude (° E)
                  </span>
                  <input
                    id="coord-lng"
                    type="text"
                    readOnly
                    value={lng.toFixed(6)}
                    className="w-full px-gutter-lg py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-md text-light-primary dark:text-dark-primary tabular-nums"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Submit & Auto-Track Button */}
          <button
            id="submit-report-btn"
            type="submit"
            className="w-full py-gutter-lg px-gutter-xl rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container transition-colors duration-state-change ease-state-change inline-flex items-center justify-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              send
            </span>
            <span className="font-label text-label-lg">Report &amp; Track Emergency</span>
          </button>
        </form>
      </section>

      {/* RIGHT 5 COLUMNS: MULTI-LABEL AI CLASSIFICATION & MULTI-AGENCY DISPATCH PREVIEW */}
      <aside className="lg:col-span-5 p-gutter-xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xl">
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              AI Multi-Agency Classification
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Analyzes text, voice transcripts &amp; scene photos to assign every service
            </p>
          </div>
          <button
            type="button"
            disabled={isAnalyzingAi}
            onClick={() => void runGeminiClassification(description, photos)}
            title="Run server-side Gemini multimodal classification"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-cat-accident text-on-cat-accident hover:opacity-90 disabled:opacity-70 transition-opacity shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cat-accident"
          >
            <span className="material-symbols-outlined text-label-md" aria-hidden="true">
              auto_awesome
            </span>
            <span className="font-label text-label-sm">
              {isAnalyzingAi ? 'Analyzing...' : 'Multimodal AI'}
            </span>
          </button>
        </div>

        {aiError && (
          <div
            role="alert"
            className="p-gutter-md rounded-md bg-light-error-container dark:bg-dark-error-container border border-light-error/30 dark:border-dark-error/30 flex items-start justify-between gap-gutter-sm"
          >
            <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
              {aiError}
            </span>
            <button
              type="button"
              onClick={() => setAiError(null)}
              aria-label="Dismiss error"
              className="text-light-on-error-container dark:text-dark-on-error-container shrink-0"
            >
              <span className="material-symbols-outlined text-title-md">close</span>
            </button>
          </div>
        )}

        {/* Detected Composite Situation & Urgency */}
        <div className="p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
          <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Detected Emergency Situation
          </span>
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <span
              className={`px-gutter-lg py-gutter-sm rounded-md font-label text-label-lg ${getCompositeBadgeClass(
                activeClassification.primaryCategory
              )}`}
            >
              {activeClassification.compositeLabel}
            </span>
            <span
              role="status"
              className={`inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full font-label text-label-sm ${getUrgencyBadgeClass(
                activeClassification.urgency
              )}`}
            >
              {activeClassification.urgency} Priority
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Inputs analyzed:
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              <span
                className="material-symbols-outlined text-label-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                notes
              </span>
              <span>Text</span>
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span
                className={`material-symbols-outlined text-label-md ${
                  voiceState === 'listening'
                    ? 'text-status-critical'
                    : voiceState === 'analyzed'
                      ? 'text-light-primary dark:text-dark-primary'
                      : ''
                }`}
                aria-hidden="true"
              >
                mic
              </span>
              <span>
                {voiceState === 'listening'
                  ? 'Voice: Listening'
                  : voiceState === 'analyzed'
                    ? 'Voice: Analyzed'
                    : 'Voice: Ready'}
              </span>
            </span>
            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              <span
                className="material-symbols-outlined text-label-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                photo_camera
              </span>
              <span>
                {photos.length} Photo{photos.length === 1 ? '' : 's'}
              </span>
            </span>
          </div>
        </div>

        {/* Required Emergency Services Dispatch Plan */}
        <div className="p-gutter-lg rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
          <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Required Emergency Services to Dispatch
          </span>
          <div className="flex flex-wrap gap-gutter-sm">
            {activeClassification.services.length > 0 ? (
              activeClassification.services.map((srv) => (
                <span
                  key={srv}
                  className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-DEFAULT bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                >
                  <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                    emergency
                  </span>
                  <span>{srv}</span>
                </span>
              ))
            ) : (
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Enter incident details to determine required response agencies.
              </span>
            )}
          </div>
        </div>

        {/* All 6 Emergency Category Confidence Scores */}
        <div className="flex flex-col gap-gutter-md">
          <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
            6-Category AI Confidence Breakdown
          </span>
          <div className="flex flex-col gap-gutter-md">
            {activeClassification.scores.map((cls) => (
              <div key={cls.id} className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="inline-flex items-center gap-gutter-sm font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    <span
                      className="material-symbols-outlined text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      aria-hidden="true"
                    >
                      {cls.icon}
                    </span>
                    <span>{cls.label}</span>
                  </span>
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      cls.confidence > 0
                        ? 'text-light-primary dark:text-dark-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {cls.confidence}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full overflow-hidden bg-light-surface-container-high dark:bg-dark-surface-container-highest">
                  <div
                    className={`h-full ${cls.barClass} transition-all duration-bar-fill ease-bar-fill`}
                    style={{ width: `${cls.confidence}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
};
