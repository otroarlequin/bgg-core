export interface TopGameSummary {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  value: number;
}

export interface CollectionSummary {
  total: number;
  owned: number;
  wishlist: number;
  preordered: number;
  wantToPlay: number;
  avgPersonalRating: number | null;
  topByPlays: TopGameSummary[];
}

export interface PlaysSummary {
  totalPlays: number;
  uniqueGames: number;
  uniqueBaseGames: number;
  uniqueExpansions: number;
  hIndex: number;
  totalMinutes: number;
  totalHours: number;
  topPlayed: TopGameSummary[];
  topPlayedPhysical: TopGameSummary[];
  topPlayedVirtual: TopGameSummary[];
}

export interface DashboardSummary {
  collection: CollectionSummary;
  plays: PlaysSummary;
}

export interface CollectionItem {
  collId: number;
  bggId: number;
  subtype: string;
  name: string;
  yearPublished: number | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  own: boolean;
  wishlist: boolean;
  personalRating: number | null;
  numPlays: number;
  bggRating: number | null;
  gameWeight: number | null;
  gameDesigners: string[];
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  minPlayTime: number | null;
  maxPlayTime: number | null;
  gameArtists: string[];
  gamePublishers: string[];
  gameDescription: string | null;
}

export interface PlayPlayer {
  playId: number;
  username: string;
  name: string;
  score: string;
  win: boolean;
  color: string;
}

export interface PlayItem {
  playId: number;
  bggId: number;
  gameName: string;
  date: string;
  quantity: number;
  length: number;
  location: string;
  incomplete: boolean;
  comments: string | null;
  thumbnailUrl: string | null;
  players: PlayPlayer[];
}

export interface PlayStats {
  totalPlays: number;
  uniqueGames: number;
  uniqueBaseGames: number;
  uniqueExpansions: number;
  hIndex: number;
  totalMinutes: number;
  totalHours: number;
}

export interface GamePeriodSummary {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  designers: string[];
  weight: number | null;
  personalRating: number | null;
  playCount: number;
  totalMinutes: number;
  firstPlay: string;
  lastPlay: string;
  wins: number;
  winRate: number | null;
}

export interface DuelComparison {
  sessionId: number;
  roundNumber: number;
  candidateA: GamePeriodSummary;
  candidateB: GamePeriodSummary;
  remainingCount: number;
}

export interface DuelSession {
  id: number;
  periodFrom: string;
  periodTo: string;
  minPlays: number;
  status: "active" | "completed";
  winnerBggId: number | null;
  remainingBggIds: number[];
  filtersJson?: string | null;
}

export interface DuelPoolFilters {
  includeExpansions?: boolean;
  ownedOnly?: boolean;
  excludeVirtual?: boolean;
  designer?: string;
  categories?: string[];
  mechanics?: string[];
  languageDependence?: string;
  players?: number;
  maxWeight?: number;
}

export interface DuelOutput {
  session?: DuelSession;
  duel?: DuelComparison | null;
  winner?: GamePeriodSummary;
  message: string;
}

export interface CollectionQueryParams {
  own?: boolean;
  wishlist?: boolean;
  preordered?: boolean;
  minPlays?: number;
  includeExpansions?: boolean;
  designer?: string;
  artist?: string;
  publisher?: string;
  categories?: string[];
  mechanics?: string[];
  languageDependence?: string;
  players?: number;
  sortBy?: "name" | "rating" | "plays" | "weight";
  limit?: number;
}

export interface CollectionFacets {
  designers: string[];
  artists: string[];
  publishers: string[];
  categories: string[];
  mechanics: string[];
  languageDependence: string[];
  playersMin: number;
  playersMax: number;
}

export interface PlaysQueryParams {
  from?: string;
  to?: string;
  bggId?: number;
  includeIncomplete?: boolean;
  own?: boolean;
  wishlist?: boolean;
  preordered?: boolean;
  minPlays?: number;
  includeExpansions?: boolean;
  excludeVirtual?: boolean;
  designer?: string;
  artist?: string;
  publisher?: string;
  categories?: string[];
  mechanics?: string[];
  languageDependence?: string;
  players?: number;
  maxWeight?: number;
  winner?: string;
  location?: string;
}

export interface PlayFacets {
  designers: string[];
  artists: string[];
  publishers: string[];
  categories: string[];
  mechanics: string[];
  languageDependence: string[];
  playersMin: number;
  playersMax: number;
  winners: string[];
  locations: string[];
}

export type MatchFacet =
  | "designer"
  | "artist"
  | "publisher"
  | "mechanic"
  | "category"
  | "languageDependence";

export type PurchaseDecision =
  | "interesado"
  | "esperar"
  | "descartar"
  | "sin_decision";

export interface CollectionStatusFlags {
  own: boolean;
  wishlist: boolean;
  preordered: boolean;
  wishlistPriority: number | null;
}

export interface CandidateGameView {
  bggId: number;
  name: string;
  yearPublished: number | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  minPlayTime: number | null;
  maxPlayTime: number | null;
  weight: number | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  description: string | null;
  designers: string[];
  artists: string[];
  publishers: string[];
  mechanics: string[];
  categories: string[];
  languageDependence: string | null;
  bggRating: number | null;
  bggRank: number | null;
  personalRating: number | null;
  numPlays: number;
  collectionStatus: CollectionStatusFlags | null;
  subtype: string | null;
}

export interface MatchGameRow {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  personalRating: number | null;
  numPlays: number;
  weight: number | null;
  subtype: string;
  own: boolean;
  wishlist: boolean;
  preordered: boolean;
  similarity?: number;
}

export interface PurchaseAnalysis {
  candidate: CandidateGameView;
  alreadyInCollection: boolean;
  overlap: {
    top10MeanPercent: number;
    topSimilar: MatchGameRow[];
    /** Broader scored pool for client-side status / expansion filters. */
    pool?: MatchGameRow[];
    hint: string;
  };
}

export interface FacetMatchesResult {
  facet: MatchFacet;
  value: string;
  total: number;
  items: MatchGameRow[];
}

export interface BggSearchHit {
  bggId: number;
  name: string;
  yearPublished: number | null;
  type: string;
}

export interface PurchaseValidatorOutput {
  message: string;
  bggId?: number;
  searchResults?: BggSearchHit[];
  analysis?: PurchaseAnalysis;
  matches?: FacetMatchesResult;
  savedReviewId?: number;
}

export interface CompareGameColumn {
  bggId: number;
  name: string;
  yearPublished: number | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  minPlayTime: number | null;
  maxPlayTime: number | null;
  weight: number | null;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  designers: string[];
  mechanics: string[];
  categories: string[];
  languageDependence: string | null;
  bggRating: number | null;
  bggRank: number | null;
  subtype: string | null;
  collection: {
    own: boolean;
    wishlist: boolean;
    preordered: boolean;
    personalRating: number | null;
    numPlays: number;
    subtype: string | null;
  } | null;
  similarityVsBasePercent: number | null;
}

export interface CompareSpecRow {
  key: string;
  label: string;
  values: Array<string | null>;
  differs: boolean;
}

export interface CompareTagGroup {
  label: string;
  shared: string[];
  uniqueByGame: Array<{ bggId: number; name: string; values: string[] }>;
}

export interface GameCompareResult {
  games: CompareGameColumn[];
  rows: CompareSpecRow[];
  tagGroups: CompareTagGroup[];
  meanSimilarityVsBasePercent: number | null;
}

export interface GameCompareOutput {
  message: string;
  bggId?: number;
  searchResults?: BggSearchHit[];
  compare?: GameCompareResult;
  maxSlots?: number;
}

export type ShelfDateSource = "date_added" | "last_modified" | null;

export interface ShelfOfShameItem {
  bggId: number;
  name: string;
  subtype: string;
  yearPublished: number | null;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  lastModified: string | null;
  dateAdded: string | null;
  shelfDate: string | null;
  dateSource: ShelfDateSource;
  daysOnShelf: number | null;
  numPlays: number;
  personalRating: number | null;
  weight: number | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  wantToPlay: boolean;
  forTrade: boolean;
}

export interface ShelfOfShameStats {
  size: number;
  ownedCount: number;
  ownedPercent: number | null;
  avgDays: number | null;
  totalDays: number;
  datedCount: number;
  approximateCount: number;
}

export interface ShelfRescuedItem {
  bggId: number;
  name: string;
  subtype: string;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  firstPlayDate: string;
  dateAdded: string | null;
  shelfDate: string | null;
  dateSource: ShelfDateSource;
  daysWaited: number | null;
}

export interface ShelfOfShameResult {
  total: number;
  items: ShelfOfShameItem[];
  stats: ShelfOfShameStats;
  gatheringDust: ShelfOfShameItem[];
  rescued: ShelfRescuedItem[];
  quickWins: ShelfOfShameItem[];
  wantToPlay: ShelfOfShameItem[];
  forTrade: ShelfOfShameItem[];
}

export interface WhatToPlaySuggestion {
  bggId: number;
  name: string;
  subtype: string;
  thumbnailUrl: string | null;
  imageUrl: string | null;
  yearPublished: number | null;
  minPlayers: number | null;
  maxPlayers: number | null;
  playingTime: number | null;
  minPlayTime: number | null;
  maxPlayTime: number | null;
  weight: number | null;
  personalRating: number | null;
  bggRating: number | null;
  numPlays: number;
  designers: string[];
  score: number;
  reasons: string[];
}

export interface PlayCalendarDay {
  date: string;
  playCount: number;
}

export interface PlayCalendarResult {
  from: string;
  to: string;
  days: PlayCalendarDay[];
  currentStreak: number;
  bestStreak: number;
  daysWithPlays: number;
  totalPlays: number;
}

export interface PlayCalendarDayPlay {
  playId: number;
  bggId: number;
  gameName: string;
  quantity: number;
  thumbnailUrl: string | null;
}

export type SmartWishlistMode = "balance" | "more" | "gaps";

export type SmartWishlistReasonKind =
  | "fit_mechanic"
  | "fit_designer"
  | "fit_category"
  | "gap_mechanic"
  | "gap_designer"
  | "gap_category"
  | "similar_loved"
  | "fresh_vs_owned"
  | "crowded_clone"
  | "priority"
  | "discovery_seed"
  | "missing_data";

export interface SmartWishlistReason {
  kind: SmartWishlistReasonKind;
  strength: "high" | "medium" | "low";
  headline: string;
  detail?: string;
}

export interface SmartWishlistGap {
  facet: "mechanic" | "designer" | "category";
  value: string;
  kind: "strong" | "soft" | "saturated";
  taste: number;
  ownedCount: number;
}

export interface SmartWishlistFacetTaste {
  facet: "mechanic" | "designer" | "category";
  value: string;
  taste: number;
  rawTaste: number;
  ownedCount: number;
  totalPlays: number;
}

export interface SmartWishlistCoveredGap {
  facet: "mechanic" | "designer" | "category";
  value: string;
}

export interface SmartWishlistSuggestion {
  source: "local" | "discovery";
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  yearPublished: number | null;
  subtype: string | null;
  wishlistPriority: number | null;
  score: number;
  breakdown: {
    fit: number;
    gap: number;
    novelty: number;
    priority: number;
  };
  reasons: SmartWishlistReason[];
  coveredGaps: SmartWishlistCoveredGap[];
  tasteFacets: SmartWishlistCoveredGap[];
  discoverySeed?: string;
}

export interface SmartWishlistResult {
  profile: {
    topMechanics: SmartWishlistFacetTaste[];
    topDesigners: SmartWishlistFacetTaste[];
    topCategories: SmartWishlistFacetTaste[];
    ownedCount: number;
    playSignalCount: number;
    summary: string;
  };
  gaps: SmartWishlistGap[];
  localSuggestions: SmartWishlistSuggestion[];
  discoverySuggestions: SmartWishlistSuggestion[];
  discoveryStatus: {
    available: boolean;
    message?: string;
  };
}

export interface HotnessScoutResult {
  status: {
    ok: boolean;
    message?: string;
  };
  mode: SmartWishlistMode;
  hotRankTotal: number;
  candidatesFetched: number;
  alreadyOwnedSkipped: number;
  suggestions: SmartWishlistSuggestion[];
  profile: SmartWishlistResult["profile"];
}

export type StoreId =
  | "gamenerdz"
  | "miniaturemarket"
  | "nobleknight"
  | "mathom"
  | "malditogames"
  | "ludonauta"
  | (string & {});

export type StoreCountry = "US" | "ES";

export type ConditionKind = "new" | "sealed" | "used";

export interface StoreOfferVariant {
  condition: string;
  conditionKind: ConditionKind;
  price: number;
  quantity: number | null;
}

export interface ScoredStoreOffer {
  store: StoreId;
  name: string;
  price: number | null;
  currency: string;
  url: string;
  sku: string | null;
  inStock: boolean | null;
  publisher: string | null;
  storeLabel?: string | null;
  storeCountry?: StoreCountry | null;
  condition?: string | null;
  conditionKind?: ConditionKind | null;
  variants?: StoreOfferVariant[];
  score: number;
}

export interface WishlistStoreMatchItem {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  wishlistPriority: number | null;
  offers: ScoredStoreOffer[];
}

export interface WishlistStoreAmbiguousItem {
  bggId: number;
  name: string;
  wishlistPriority: number | null;
  candidates: ScoredStoreOffer[];
}

export interface WishlistStoreMatchResult {
  message: string;
  scanned: number;
  cacheHits: number;
  networkCalls: number;
  matches: WishlistStoreMatchItem[];
  ambiguous: WishlistStoreAmbiguousItem[];
  noOffer: number;
  errors: Array<{ store: string; query: string; error: string }>;
}

export type MarketSortBy = "priceAsc" | "priceDesc" | "dateDesc" | "name" | "priority";
export type ListingSortBy = "priceAsc" | "priceDesc" | "dateDesc";
export type GameSortBy = "priority" | "priceAsc" | "priceDesc" | "name";

export interface MarketListing {
  listingKey: string;
  price: number | null;
  currency: string | null;
  condition: string | null;
  listDate: string | null;
  notes: string | null;
  url: string;
}

export interface MarketAlert {
  id: number;
  bggId: number;
  listingKey: string;
  gameName: string;
  price: number | null;
  currency: string | null;
  condition: string | null;
  url: string;
  createdAt: string;
  readAt: string | null;
}

export interface WishlistMarketGameMatch {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  wishlistPriority: number | null;
  listings: MarketListing[];
}

export interface WishlistMarketResult {
  message: string;
  scanned: number;
  withListings: number;
  noListing: number;
  cacheHits: number;
  networkCalls: number;
  newAlerts: number;
  alertsUnread: number;
  alerts: MarketAlert[];
  matches: WishlistMarketGameMatch[];
  errors: Array<{ batch: string; error: string }>;
  marked?: number;
}

export interface SyncApiResult {
  ok: boolean;
  message?: string;
  username?: string;
  collection?: { count: number; incremental: boolean };
  plays?: { count: number; incremental: boolean };
  durationMs: number;
}

export interface AppSettings {
  bggUsername: string | null;
  bggUsernameSource: "db" | "env" | null;
  hasCollectionData: boolean;
  hasPlaysData: boolean;
  notifyEmail: string | null;
  marketWatchCronEnabled: boolean;
  resendConfigured: boolean;
}

export interface UpdateSettingsResult extends AppSettings {
  ok: boolean;
  wiped: boolean;
}

export interface MarketPriceWatch {
  bggId: number;
  maxPrice: number;
  tolerancePct: number;
  currency: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  gameName: string | null;
  thumbnailUrl?: string | null;
  yearPublished?: number | null;
  wishlistPriority?: number | null;
  effectiveCeiling: number;
}

export interface MarketWatchWishlistOption {
  bggId: number;
  name: string;
  wishlistPriority: number | null;
  thumbnailUrl: string | null;
  yearPublished?: number | null;
  minPlayers?: number | null;
  maxPlayers?: number | null;
  gameWeight?: number | null;
}

export interface SettingsReplaceRequired {
  message: string;
  requiresConfirm: true;
  previousUsername: string | null;
  nextUsername: string;
  hasCollectionData: boolean;
  hasPlaysData: boolean;
}

export interface InsightsGameRef {
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
}

export interface InsightsYearBucket {
  year: number;
  plays: number;
  uniqueGames: number;
  hours: number;
  debuts: number;
}

export interface InsightsDebut extends InsightsGameRef {
  firstPlay: string;
  playCount: number;
}

export interface InsightsCollectionTransition extends InsightsGameRef {
  ownedAt: string;
  wishlistAt: string | null;
  daysWishlistToOwned: number | null;
  firstPlay: string | null;
  daysOwnedToFirstPlay: number | null;
}

export interface InsightsCompanion {
  key: string;
  displayName: string;
  username: string;
  playsTogether: number;
  uniqueGames: number;
  wins: number;
  winRate: number | null;
  avgWeight: number | null;
}

export interface InsightsPlayerCountBucket {
  id: "1" | "2" | "3" | "4" | "5" | "6+";
  plays: number;
}

export interface InsightsWeightBucket {
  id: "light" | "medium" | "heavy";
  label: string;
  plays: number;
}

export interface InsightsCuriosity {
  mostPlayed: (InsightsGameRef & { plays: number }) | null;
  soloPlays: number;
  multiPlays: number;
  topMechanic: { name: string; plays: number } | null;
  topCategory: { name: string; plays: number } | null;
  currentStreak: number;
}

export interface InsightsTop100Item {
  rank: number;
  bggId: number;
  name: string;
  thumbnailUrl: string | null;
  owned: boolean;
}

export interface InsightsResult {
  years: number[];
  selectedYear: number | null;
  yearly: InsightsYearBucket[];
  selected: {
    plays: number;
    uniqueGames: number;
    hours: number;
    hIndex: number;
    debuts: InsightsDebut[];
    unplayedOwned: { count: number; sample: InsightsGameRef[] };
    ownedThisPeriod: InsightsCollectionTransition[];
    trackingSince: string | null;
  };
  players: {
    companions: InsightsCompanion[];
    playerCounts: InsightsPlayerCountBucket[];
    avgWeight: number | null;
    weightBuckets: InsightsWeightBucket[];
  };
  curiosities: InsightsCuriosity;
  top100: {
    owned: number;
    items: InsightsTop100Item[];
    fetchedAt: string | null;
    error: string | null;
  };
  isProfile: boolean;
}

export type InsightsGamesScope = "owned" | "owned-wishlist";

export interface InsightsCountBucket {
  id: string;
  label: string;
  count: number;
}

export interface InsightsFacetRow {
  name: string;
  count: number;
  avgRating: number | null;
}

export interface InsightsRankedGame extends InsightsGameRef {
  rank: number;
}

export interface InsightsDisparityGame extends InsightsGameRef {
  personalRating: number;
  bggRating: number;
  disparity: number;
}

export interface InsightsMatrix {
  rowLabels: string[];
  colLabels: string[];
  cells: number[][];
}

export interface InsightsGamesResult {
  scope: InsightsGamesScope;
  overview: {
    ownedBase: number;
    ownedExpansions: number;
    playedPct: number | null;
    avgPlays: number | null;
    with10PlusPlays: number;
    ratedPct: number | null;
    avgRating: number | null;
  };
  status: {
    own: number;
    prevOwned: number;
    forTrade: number;
    want: number;
    wantToPlay: number;
    wantToBuy: number;
    wishlist: number;
    preordered: number;
    hasParts: number;
    wantParts: number;
  };
  weights: InsightsCountBucket[];
  durations: InsightsCountBucket[];
  years: InsightsCountBucket[];
  languages: InsightsCountBucket[];
  rankings: {
    rankedPct: number | null;
    inTop100: number;
    inTop1000: number;
    highest: InsightsRankedGame | null;
    lowest: InsightsRankedGame | null;
    buckets: InsightsCountBucket[];
  };
  facets: {
    designers: InsightsFacetRow[];
    publishers: InsightsFacetRow[];
    categories: InsightsFacetRow[];
    mechanics: InsightsFacetRow[];
  };
  weightDuration: InsightsMatrix;
  playersDuration: InsightsMatrix;
  ratings: {
    ratedCount: number;
    avgPersonal: number | null;
    avgBgg: number | null;
    histogram: InsightsCountBucket[];
    disparities: InsightsDisparityGame[];
  };
  top100: InsightsResult["top100"];
  isProfile: boolean;
}

export interface InsightsGamePlays extends InsightsGameRef {
  plays: number;
}

export interface InsightsHIndexGame extends InsightsGamePlays {
  firstPlay: string;
  lastPlay: string;
}

export interface InsightsWinGame extends InsightsGamePlays {
  wins: number;
  winRate: number;
}

export interface InsightsCompanionRich extends InsightsCompanion {
  lastPlayed: string | null;
}

export interface InsightsPlaysResult {
  years: number[];
  selectedYear: number | null;
  yearly: InsightsYearBucket[];
  selected: InsightsResult["selected"];
  players: {
    companions: InsightsCompanionRich[];
    playerCounts: InsightsPlayerCountBucket[];
    avgWeight: number | null;
    weightBuckets: InsightsWeightBucket[];
  };
  curiosities: InsightsCuriosity;
  overview: {
    totalPlays: number;
    uniqueGames: number;
    notOwnedPct: number | null;
    playedOnce: number;
    played5Plus: number;
    played10Plus: number;
    played25Plus: number;
    avgPerWeek: number | null;
    avgPerMonth: number | null;
    avgPerYear: number | null;
    hours: number;
    hIndex: number;
  };
  heatmap: {
    from: string;
    to: string;
    days: Array<{ date: string; playCount: number }>;
  };
  weekdays: Array<{ id: string; label: string; plays: number }>;
  mostPlayed: InsightsGamePlays[];
  playedOnce: Array<InsightsGamePlays & { lastPlay: string }>;
  durationBuckets: Array<{ id: string; label: string; plays: number }>;
  facets: {
    designers: Array<{ name: string; plays: number }>;
    publishers: Array<{ name: string; plays: number }>;
    mechanics: Array<{ name: string; plays: number }>;
    categories: Array<{ name: string; plays: number }>;
  };
  hIndexDetail: {
    value: number;
    games: InsightsHIndexGame[];
    candidates: InsightsHIndexGame[];
  };
  records: {
    currentStreak: number;
    bestStreak: number;
    longestDrought: { from: string; to: string; days: number } | null;
    mostPlaysInDay: { date: string; plays: number } | null;
    mostDebutsInDay: { date: string; plays: number } | null;
    winPct: number | null;
    wins: number;
    decidedPlays: number;
    winStreak: { from: string; to: string; length: number } | null;
    lossStreak: { from: string; to: string; length: number } | null;
    highWinGames: InsightsWinGame[];
    lowWinGames: InsightsWinGame[];
  };
  locations: Array<{ name: string; plays: number }>;
  venue: { physical: number; virtual: number };
  top100: InsightsResult["top100"];
  isProfile: boolean;
}

