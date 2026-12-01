import type { CollectionEntry } from 'astro:content';
import type { CalendarEvent } from './calendar.ts';

export interface NoticeEvent {
  /** Names the calendar file and its UID: the notice's own event keeps the notice id, so a file
   * families already imported keeps matching; its other dates are <notice>/<date id>. */
  id: string;
  event: CalendarEvent;
}
/** A notice's key dates, its own event among them, in date order. */
export function noticeEvents(notice: CollectionEntry<'notices'>): NoticeEvent[] {
  const { event, moreEvents } = notice.data;
  return [
    ...(event ? [{ id:notice.id, event }] : []),
    ...moreEvents.map(({ id, ...more }) => ({ id:`${notice.id}/${id}`, event:more })),
  ].sort((a, b) => a.event.start.localeCompare(b.event.start));
}
