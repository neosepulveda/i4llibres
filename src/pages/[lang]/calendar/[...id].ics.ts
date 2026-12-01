import type { APIRoute } from 'astro';
import { localizedNotices } from '../../../lib/localized-notices';
import { calendarFile } from '../../../lib/calendar';
import { noticeEvents } from '../../../lib/notice-events';
export async function getStaticPaths() {
  const paths = await Promise.all((['es','en'] as const).map(async language => {
    const entries = await localizedNotices(language);
    return entries.flatMap(({notice})=>noticeEvents(notice).map(date=>({params:{lang:language,id:date.id},props:{title:notice.data.title,date}})));
  }));
  return paths.flat();
}
export const GET: APIRoute = ({props}) => new Response(calendarFile(props.date.id,props.title,props.date.event),{headers:{'Content-Type':'text/calendar; charset=utf-8'}});
