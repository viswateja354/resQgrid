export type EmergencyCategoryId =
  | 'accident'
  | 'traffic'
  | 'medical'
  | 'fire'
  | 'flood'
  | 'supplies';

export type UrgencyLevel = 'Critical' | 'High' | 'Moderate' | 'Pending';

export type DispatchStatus = 'Reported' | 'Dispatched' | 'En Route' | 'On Scene' | 'Resolved';

export interface EmergencyClassDef {
  id: EmergencyCategoryId;
  label: string;
  short: string;
  barClass: string;
  badgeClass: string;
  hexColor: string;
  icon: string;
  keywords: string[];
  services: string[];
}

export interface CategoryScore {
  id: EmergencyCategoryId;
  label: string;
  short: string;
  barClass: string;
  badgeClass: string;
  hexColor: string;
  icon: string;
  confidence: number;
}

export interface ClassificationResult {
  compositeLabel: string;
  primaryCategory: EmergencyCategoryId;
  urgency: UrgencyLevel;
  services: string[];
  scores: CategoryScore[];
}

export interface ScenePhotoItem {
  id: string;
  name: string;
  tag: string;
  previewUrl?: string;
  mimeType?: string;
  base64?: string;
  accentColorClass: string;
}

export interface IncidentReport {
  id: string;
  title: string;
  description: string;
  compositeLabel: string;
  primaryCategory: EmergencyCategoryId;
  urgency: UrgencyLevel;
  status: DispatchStatus;
  locationName: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  services: string[];
  assignedUnits: string[];
  etaMinutes: number;
  reportedAt: string;
  inputsUsed: {
    text: boolean;
    voice: boolean;
    photoCount: number;
  };
  scores: Record<EmergencyCategoryId, number>;
}

export const EMERGENCY_CLASSES: EmergencyClassDef[] = [
  {
    id: 'accident',
    label: 'Road Accident & Collision',
    short: 'Accident',
    barClass: 'bg-cat-accident',
    badgeClass: 'bg-cat-accident text-on-cat-accident',
    hexColor: '#7C3AED',
    icon: 'directions_car',
    keywords: [
      'accident',
      'crash',
      'collision',
      'pileup',
      'hit',
      'overturned',
      'skid',
      'bike',
      'car',
      'truck',
      'bus',
      'vehicle',
    ],
    services: ['Traffic Police Unit', 'Highway Patrol'],
  },
  {
    id: 'traffic',
    label: 'Traffic Blockage & Obstruction',
    short: 'Traffic Blockage',
    barClass: 'bg-cat-traffic',
    badgeClass: 'bg-cat-traffic text-on-cat-traffic',
    hexColor: '#F59E0B',
    icon: 'traffic',
    keywords: [
      'traffic',
      'blocked',
      'blockage',
      'jam',
      'clogged',
      'gridlock',
      'obstruction',
      'lane',
      'junction',
      'highway',
      'stuck',
    ],
    services: ['Traffic Police Control', 'Heavy Tow & Road Clearance'],
  },
  {
    id: 'medical',
    label: 'Medical Trauma & Critical Care',
    short: 'Medical Emergency',
    barClass: 'bg-cat-medical',
    badgeClass: 'bg-cat-medical text-on-cat-medical',
    hexColor: '#059669',
    icon: 'medical_services',
    keywords: [
      'medical',
      'injured',
      'injury',
      'bleeding',
      'unconscious',
      'ambulance',
      'heart',
      'chest pain',
      'fracture',
      'trauma',
      'casualty',
      'critical',
      'hospital',
    ],
    services: ['ALS Trauma Ambulance', 'Paramedic First-Aid Team'],
  },
  {
    id: 'fire',
    label: 'Fire & Explosion Hazard',
    short: 'Fire Hazard',
    barClass: 'bg-cat-fire',
    badgeClass: 'bg-cat-fire text-on-cat-fire',
    hexColor: '#DC2626',
    icon: 'local_fire_department',
    keywords: [
      'fire',
      'smoke',
      'flames',
      'burning',
      'blast',
      'explosion',
      'spark',
      'electrical fire',
      'short circuit',
      'cylinder',
    ],
    services: ['Fire Tender Engine', 'Fire & Rescue Squad'],
  },
  {
    id: 'flood',
    label: 'Flood & Water Rescue',
    short: 'Flood Rescue',
    barClass: 'bg-cat-flood',
    badgeClass: 'bg-cat-flood text-on-cat-flood',
    hexColor: '#2563EB',
    icon: 'flood',
    keywords: [
      'flood',
      'flooding',
      'water',
      'waterlogging',
      'submerged',
      'drowning',
      'rain',
      'overflow',
      'boat',
      'stranded',
    ],
    services: ['Inflatable Rescue Boat', 'Swift-Water Rescue Team'],
  },
  {
    id: 'supplies',
    label: 'Emergency Relief & Supplies',
    short: 'Relief Supplies',
    barClass: 'bg-cat-supplies',
    badgeClass: 'bg-cat-supplies text-on-cat-supplies',
    hexColor: '#0891B2',
    icon: 'inventory_2',
    keywords: [
      'supplies',
      'food',
      'drinking water',
      'insulin',
      'medicine',
      'shelter',
      'blankets',
      'shortage',
      'relief',
    ],
    services: ['Mobile Medical & Supply Van', 'Civic Relief Logistics'],
  },
];

export const ALL_DISPATCH_UNITS = [
  'Traffic Police Unit',
  'Heavy Tow & Road Clearance',
  'ALS Trauma Ambulance',
  'Paramedic First-Aid Team',
  'Fire Tender Engine',
  'Fire & Rescue Squad',
  'Inflatable Rescue Boat',
  'Swift-Water Rescue Team',
  'Mobile Medical & Supply Van',
  'Civic Relief Logistics',
  'Highway Patrol',
];

export function classifyEmergencyLocally(text: string): ClassificationResult {
  const lower = (text || '').toLowerCase();
  const scored = EMERGENCY_CLASSES.map((cls) => {
    let hits = 0;
    cls.keywords.forEach((kw) => {
      if (lower.includes(kw)) {
        hits += kw.includes(' ') ? 2 : 1;
      }
    });
    const confidence = hits > 0 ? Math.min(99, 74 + hits * 7) : 0;
    return { ...cls, hits, confidence };
  });

  const matched = scored
    .filter((c) => c.hits > 0)
    .sort((a, b) => b.confidence - a.confidence);
  const primary = matched[0] || null;
  const secondary = matched[1] || null;

  const compositeLabel = secondary
    ? `${primary.short} + ${secondary.short}`
    : primary
      ? primary.label
      : 'Awaiting Report';

  const criticalWords = [
    'critical',
    'severe',
    'unconscious',
    'bleeding',
    'trapped',
    'explosion',
    'fire',
    'blocked',
    'totally',
    'urgent',
    'immediately',
    'drowning',
  ];
  const critCount = criticalWords.filter((w) => lower.includes(w)).length;
  const urgency: UrgencyLevel = !text.trim()
    ? 'Pending'
    : critCount >= 2 || matched.length >= 3
      ? 'Critical'
      : critCount === 1 || matched.length === 2
        ? 'High'
        : 'Moderate';

  const serviceSet = new Set<string>();
  matched.forEach((m) => m.services.forEach((s) => serviceSet.add(s)));

  return {
    compositeLabel,
    primaryCategory: primary ? primary.id : 'accident',
    urgency,
    services: Array.from(serviceSet).slice(0, 4),
    scores: scored.map((c) => ({
      id: c.id,
      label: c.label,
      short: c.short,
      barClass: c.barClass,
      badgeClass: c.badgeClass,
      hexColor: c.hexColor,
      icon: c.icon,
      confidence: c.confidence,
    })),
  };
}

export const INITIAL_INCIDENTS: IncidentReport[] = [
  {
    id: 'INC-4092',
    title: 'Multi-Vehicle Pileup & Highway Closure',
    description:
      'Severe multi-vehicle road accident at Silk Board Junction, 2 people injured with bleeding and the entire highway lane is totally blocked with heavy traffic.',
    compositeLabel: 'Accident + Traffic Blockage',
    primaryCategory: 'accident',
    urgency: 'Critical',
    status: 'En Route',
    locationName: 'Silk Board Junction, Outer Ring Rd, Bengaluru',
    lat: 12.9177,
    lng: 77.6238,
    accuracyMeters: 12,
    services: ['Traffic Police Unit', 'Heavy Tow & Road Clearance', 'ALS Trauma Ambulance'],
    assignedUnits: ['Traffic Police Unit', 'ALS Trauma Ambulance', 'Heavy Tow & Road Clearance'],
    etaMinutes: 4,
    reportedAt: '3 mins ago',
    inputsUsed: { text: true, voice: true, photoCount: 2 },
    scores: { accident: 95, traffic: 95, medical: 88, fire: 0, flood: 0, supplies: 0 },
  },
  {
    id: 'INC-4091',
    title: 'Transformer Short Circuit & Warehouse Smoke',
    description:
      'Electrical fire sparked near commercial textile storage unit. Heavy smoke plumes visible; two workers reporting respiratory distress.',
    compositeLabel: 'Fire Hazard + Medical Emergency',
    primaryCategory: 'fire',
    urgency: 'Critical',
    status: 'On Scene',
    locationName: 'Peenya Industrial Area Phase II, Bengaluru',
    lat: 13.0285,
    lng: 77.5197,
    accuracyMeters: 8,
    services: ['Fire Tender Engine', 'Fire & Rescue Squad', 'ALS Trauma Ambulance'],
    assignedUnits: ['Fire Tender Engine', 'Fire & Rescue Squad'],
    etaMinutes: 0,
    reportedAt: '11 mins ago',
    inputsUsed: { text: true, voice: false, photoCount: 3 },
    scores: { accident: 0, traffic: 34, medical: 81, fire: 98, flood: 0, supplies: 0 },
  },
  {
    id: 'INC-4090',
    title: 'Underpass Waterlogging & Stranded Commuters',
    description:
      'Severe flash flood waterlogging inside KR Circle underpass. City bus and three cars submerged up to window line with passengers stranded.',
    compositeLabel: 'Flood Rescue + Traffic Blockage',
    primaryCategory: 'flood',
    urgency: 'Critical',
    status: 'Dispatched',
    locationName: 'KR Circle Underpass, Nrupathunga Rd, Bengaluru',
    lat: 12.9756,
    lng: 77.5866,
    accuracyMeters: 15,
    services: ['Inflatable Rescue Boat', 'Swift-Water Rescue Team', 'Traffic Police Control'],
    assignedUnits: ['Inflatable Rescue Boat', 'Swift-Water Rescue Team'],
    etaMinutes: 6,
    reportedAt: '18 mins ago',
    inputsUsed: { text: true, voice: true, photoCount: 1 },
    scores: { accident: 42, traffic: 88, medical: 65, fire: 0, flood: 96, supplies: 0 },
  },
  {
    id: 'INC-4089',
    title: 'Cardiac Distress at Transit Hub',
    description:
      'Elderly commuter experiencing acute chest pain and dizziness near Metro Concourse Gate B. First-aid volunteer monitoring pulse.',
    compositeLabel: 'Medical Trauma & Critical Care',
    primaryCategory: 'medical',
    urgency: 'High',
    status: 'En Route',
    locationName: 'Indiranagar Metro Station, 100 Feet Rd, Bengaluru',
    lat: 12.9784,
    lng: 77.6387,
    accuracyMeters: 10,
    services: ['ALS Trauma Ambulance', 'Paramedic First-Aid Team'],
    assignedUnits: ['ALS Trauma Ambulance'],
    etaMinutes: 5,
    reportedAt: '24 mins ago',
    inputsUsed: { text: true, voice: false, photoCount: 0 },
    scores: { accident: 0, traffic: 18, medical: 94, fire: 0, flood: 0, supplies: 0 },
  },
  {
    id: 'INC-4088',
    title: 'Emergency Drinking Water & Insulin Drop',
    description:
      'Low-lying residential block cut off by morning storm runoff; 14 households requesting clean drinking water, blankets, and cold-chain insulin.',
    compositeLabel: 'Relief Supplies + Flood Rescue',
    primaryCategory: 'supplies',
    urgency: 'Moderate',
    status: 'Reported',
    locationName: 'Bellandur Lake Road, Sector 3, Bengaluru',
    lat: 12.9279,
    lng: 77.6762,
    accuracyMeters: 18,
    services: ['Mobile Medical & Supply Van', 'Civic Relief Logistics'],
    assignedUnits: [],
    etaMinutes: 14,
    reportedAt: '37 mins ago',
    inputsUsed: { text: true, voice: true, photoCount: 1 },
    scores: { accident: 0, traffic: 25, medical: 62, fire: 0, flood: 74, supplies: 92 },
  },
  {
    id: 'INC-4087',
    title: 'Fallen Utility Pole Cleared on Outer Ring Road',
    description:
      'Downed tree branch and utility cable cleared from service lane near Marathahalli Bridge. Traffic flow restored.',
    compositeLabel: 'Traffic Blockage & Obstruction',
    primaryCategory: 'traffic',
    urgency: 'Moderate',
    status: 'Resolved',
    locationName: 'Marathahalli Bridge, Outer Ring Rd, Bengaluru',
    lat: 12.9569,
    lng: 77.7011,
    accuracyMeters: 9,
    services: ['Traffic Police Control', 'Heavy Tow & Road Clearance'],
    assignedUnits: ['Traffic Police Control'],
    etaMinutes: 0,
    reportedAt: '1 hr ago',
    inputsUsed: { text: true, voice: false, photoCount: 2 },
    scores: { accident: 30, traffic: 89, medical: 0, fire: 0, flood: 0, supplies: 0 },
  },
];
