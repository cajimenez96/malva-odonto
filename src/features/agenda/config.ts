/** Agenda grid configuration: change visible hours / density here. */
export const AGENDA_START_HOUR = 8;
export const AGENDA_END_HOUR = 21;
export const SLOT_MINUTES = 30;
/** Height in px of one SLOT_MINUTES row. */
export const ROW_HEIGHT = 48;
export const WEEK_STARTS_ON = 1 as const; // Monday
/** Minimum width in px of a day column in week view (the container scrolls horizontally). */
export const WEEK_COLUMN_MIN_WIDTH = 132;
export const TIME_COLUMN_WIDTH = 56;
export const MOBILE_BREAKPOINT_QUERY = "(max-width: 767px)";

export const SLOT_COUNT =
  ((AGENDA_END_HOUR - AGENDA_START_HOUR) * 60) / SLOT_MINUTES;
