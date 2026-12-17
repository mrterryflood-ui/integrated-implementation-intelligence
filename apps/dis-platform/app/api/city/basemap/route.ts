import {publicTileResponse} from '../../../../lib/city-basemap-tile';
export const dynamic='force-dynamic';
export const maxDuration=12;
export function GET(request:Request){return publicTileResponse(new URL(request.url).searchParams);}
