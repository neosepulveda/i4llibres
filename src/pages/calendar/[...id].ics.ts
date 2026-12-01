import { getCollection, type CollectionEntry } from 'astro:content';
import type { APIRoute } from 'astro';
import { calendarFile } from '../../lib/calendar';
import { noticeEvents, type NoticeEvent } from '../../lib/notice-events';

export async function getStaticPaths() {
  const notices = await getCollection('notices');
  return notices.flatMap(notice => noticeEvents(notice).map(date => ({ params: { id:date.id }, props: { notice, date } })));
}
export const GET: APIRoute = ({ props }) => {
  const { notice, date } = props as { notice: CollectionEntry<'notices'>; date: NoticeEvent };
  return new Response(calendarFile(date.id, notice.data.title, date.event), {
    headers: { 'Content-Type':'text/calendar; charset=utf-8' },
  });
};
