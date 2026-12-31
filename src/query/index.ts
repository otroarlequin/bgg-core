import type { Db } from "../storage/database.js";
import {
  queryCollection,
  queryCollectionFacets,
  type QueryCollectionParams,
  type CollectionFacets,
} from "./collection.js";
import {
  queryGamesPlayedInPeriod,
  queryPlays,
  queryPlayStats,
  queryPlayFacets,
  type QueryGamesPlayedInPeriodParams,
  type QueryPlaysParams,
  type PlayFacets,
} from "./plays.js";
import {
  queryDashboardSummary,
  queryCollectionSummary,
  queryTopPlayedGames,
  type DashboardSummary,
} from "./summary.js";
import {
  queryShelfOfShame,
  queryShelfOfShamePanel,
  type ShelfOfShameParams,
} from "./shelf-of-shame.js";
import {
  queryWhatToPlay,
  type WhatToPlayParams,
} from "./what-to-play.js";
import {
  queryPlayCalendar,
  queryPlaysOnDate,
  type PlayCalendarParams,
} from "./play-calendar.js";
import {
  querySmartWishlist,
  type SmartWishlistParams,
} from "./smart-wishlist.js";

export interface QueryService {
  queryCollection(params?: QueryCollectionParams): ReturnType<typeof queryCollection>;
  queryCollectionFacets(params?: QueryCollectionParams): CollectionFacets;
  queryPlays(params?: QueryPlaysParams): ReturnType<typeof queryPlays>;
  queryPlayStats(params?: QueryPlaysParams): ReturnType<typeof queryPlayStats>;
  queryPlayFacets(params?: QueryPlaysParams): PlayFacets;
  queryGamesPlayedInPeriod(
    params: QueryGamesPlayedInPeriodParams,
  ): ReturnType<typeof queryGamesPlayedInPeriod>;
  queryDashboardSummary(): DashboardSummary;
  queryShelfOfShame(
    params?: ShelfOfShameParams,
  ): ReturnType<typeof queryShelfOfShame>;
  queryShelfOfShamePanel(
    params?: ShelfOfShameParams,
  ): ReturnType<typeof queryShelfOfShamePanel>;
  queryWhatToPlay(params: WhatToPlayParams): ReturnType<typeof queryWhatToPlay>;
  queryPlayCalendar(
    params?: PlayCalendarParams,
  ): ReturnType<typeof queryPlayCalendar>;
  queryPlaysOnDate(date: string): ReturnType<typeof queryPlaysOnDate>;
  querySmartWishlist(
    params?: SmartWishlistParams,
  ): ReturnType<typeof querySmartWishlist>;
}

export function createQueryService(db: Db): QueryService {
  return {
    queryCollection: (params) => queryCollection(db, params),
    queryCollectionFacets: (params) => queryCollectionFacets(db, params),
    queryPlays: (params) => queryPlays(db, params),
    queryPlayStats: (params) => queryPlayStats(db, params),
    queryPlayFacets: (params) => queryPlayFacets(db, params),
    queryGamesPlayedInPeriod: (params) => queryGamesPlayedInPeriod(db, params),
    queryDashboardSummary: () => queryDashboardSummary(db),
    queryShelfOfShame: (params) => queryShelfOfShame(db, params),
    queryShelfOfShamePanel: (params) => queryShelfOfShamePanel(db, params),
    queryWhatToPlay: (params) => queryWhatToPlay(db, params),
    queryPlayCalendar: (params) => queryPlayCalendar(db, params),
    queryPlaysOnDate: (date) => queryPlaysOnDate(db, date),
    querySmartWishlist: (params) => querySmartWishlist(db, params),
  };
}

export type {
  QueryCollectionParams,
  QueryGamesPlayedInPeriodParams,
  QueryPlaysParams,
  PlayFacets,
  CollectionFacets,
  ShelfOfShameParams,
  WhatToPlayParams,
  PlayCalendarParams,
  SmartWishlistParams,
};
export { queryCollection, queryCollectionFacets, queryGamesPlayedInPeriod, queryPlays, queryPlayStats, queryPlayFacets };
export { queryDashboardSummary, queryCollectionSummary, queryTopPlayedGames };
export { queryShelfOfShame, queryShelfOfShamePanel } from "./shelf-of-shame.js";
export { queryWhatToPlay } from "./what-to-play.js";
export { queryPlayCalendar, queryPlaysOnDate } from "./play-calendar.js";
export { querySmartWishlist } from "./smart-wishlist.js";
export { queryInsightsGames } from "./insights-games.js";
export { queryInsightsPlays } from "./insights-plays.js";
export type { DashboardSummary, CollectionSummary, PlaysSummary, TopGameSummary } from "./summary.js";
export type {
  ShelfOfShameItem,
  ShelfOfShamePanel,
  ShelfOfShameStats,
  ShelfRescuedItem,
} from "./shelf-of-shame.js";
export type { WhatToPlaySuggestion, WhatToPlayResult } from "./what-to-play.js";
export type {
  PlayCalendarResult,
  PlayCalendarDay,
  PlayCalendarDayPlay,
} from "./play-calendar.js";
export type {
  SmartWishlistResult,
  SmartWishlistSuggestion,
  SmartWishlistMode,
  Reason,
  GapEntry,
  CoveredGap,
} from "./smart-wishlist.js";
export { selectExposedGaps } from "./smart-wishlist.js";
