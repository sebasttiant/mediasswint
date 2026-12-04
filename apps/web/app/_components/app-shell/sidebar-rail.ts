/**
 * Desktop sidebar can collapse to an icon rail. The choice is stored per browser so the
 * next page load keeps the same layout. Missing or corrupt values mean expanded.
 */
export const SIDEBAR_RAIL_STORAGE_KEY = "mediasswint-sidebar";

const COLLAPSED = "collapsed";

export function parseRailPreference(raw: string | null): boolean {
  return raw === COLLAPSED;
}

export function serializeRailPreference(collapsed: boolean): string {
  return collapsed ? COLLAPSED : "expanded";
}
