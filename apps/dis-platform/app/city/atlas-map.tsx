'use client';
import {useEffect,useRef,useState} from 'react';
import type * as Leaflet from 'leaflet';
import {bivarColors} from '../../lib/city-overlap';
import DeviceLocation from './device-location';
import type {TractBoundary} from '../../lib/austin-tract-map';
import {CELLS_PER_DEGREE,CITY_MAP_SOURCES,publicParcelRings,siteInTract,type HousingLayer,type StreetLayer} from '../../lib/city-map-context';

type MapTool='primary'|'compare'|'parcel';
export type {MapTool};
type Props={groups?:Map<string,number>;city?:'austin'|'sa';residentView?:boolean;shapes:TractBoundary[];scores:Map<string,number|null>;selected:string;compare:string;tool:MapTool;onPick:(id:string)=>void;housing:HousingLayer|null;street:StreetLayer|null};
const COLORS=['#c7e7cf','#8bccc0','#47acc0','#337fa5','#34569d'];
function mapText(value:string){const node=document.createElement('span');node.textContent=value;return node;}
export default function AtlasMap(props:Props){
  const element=useRef<HTMLDivElement>(null),map=useRef<Leaflet.Map|null>(null),api=useRef<typeof Leaflet|null>(null);
  const latest=useRef(props);latest.current=props;
  const parcel=useRef<Leaflet.Polygon|null>(null),pendingParcel=useRef<AbortController|null>(null);
  const [ready,setReady]=useState(false),[mode,setMode]=useState<'aerial'|'streets'>('aerial'),[showShapes,setShowShapes]=useState(true);
  const [mapError,setMapError]=useState(''),[tileState,setTileState]=useState('Loading imagery…'),[parcelState,setParcelState]=useState('');
  async function inspect(lat:number,lon:number){
    const m=map.current,L=api.current;if(!m||!L)return;
    pendingParcel.current?.abort();if(parcel.current){parcel.current.remove();parcel.current=null;}
    const controller=new AbortController();pendingParcel.current=controller;setParcelState('Reading the public Travis County parcel layer…');
    try{
      const params=new URLSearchParams({lat:lat.toFixed(6),lon:lon.toFixed(6)});
      const res=await fetch('/api/realty/parcel?'+params,{signal:controller.signal});if(!res.ok)throw Error();const data=await res.json();
      if(controller.signal.aborted||m!==map.current)return;
      if(data.status==='PUBLIC_GEOMETRY_FOUND'){
        const rings=publicParcelRings(data.geojson);if(!rings.length){setParcelState('Travis County returned an outline that could not be displayed. Open the county source to inspect the geometry.');return;}
        const outline=L.polygon(rings,{interactive:false,color:'#ff9548',weight:3,fillOpacity:.12,fillRule:'evenodd'});
        try { outline.addTo(m); parcel.current=outline; } catch { setParcelState('The County returned public parcel geometry, but the map could not draw the outline. Open the county source to inspect it.'); return; }
        setParcelState('Public parcel outlined in orange. Travis County reports reference geometry. Ownership and legal boundaries require independent verification.');
        try { m.fitBounds(outline.getBounds(),{maxZoom:17,padding:[30,30],animate:false}); } catch { setParcelState('Public parcel outlined in orange. Automatic zoom was unavailable; use the map zoom controls. Ownership and legal boundaries require independent verification.'); }
      }
      else setParcelState(data.note||'The county returned no parcel geometry for that point.');
    }catch{if(!controller.signal.aborted)setParcelState('Travis County parcel lookup is unavailable. You can still use the tract map.');}
  }
  useEffect(()=>{
    let active=true;
    import('leaflet').then(L=>{
      if(!active||!element.current)return;api.current=L;
      const m=L.map(element.current,{center:latest.current.city==='sa'?[29.4241,-98.4936]:[30.28,-97.74],zoom:10,minZoom:7,maxZoom:18,scrollWheelZoom:false,zoomControl:true,attributionControl:true});map.current=m;
      m.on('click',(evt:Leaflet.LeafletMouseEvent)=>{const data=latest.current;if(data.city==='sa')return;
        if(data.tool==='parcel'){void inspect(evt.latlng.lat,evt.latlng.lng);return;}
        const hit=data.shapes.find(t=>siteInTract({lat:evt.latlng.lat,lon:evt.latlng.lng},t));if(hit)data.onPick(hit.geoid);
      });
      setReady(true);
    }).catch(()=>{if(active)setMapError('The interactive map could not start. The tract selectors and source links remain available.');});
    return()=>{active=false;pendingParcel.current?.abort();map.current?.remove();map.current=null;api.current=null;};
  },[]);
  useEffect(()=>{
    const m=map.current,L=api.current;if(!ready||!m||!L)return;
    let errors=0,tiles=0;setTileState('Loading '+(mode==='aerial'?'aerial imagery':'street map')+'…');
    // Try USGS directly. If the browser cannot reach it, the bounded same-origin
    // route returns only verified official image bytes for these two metro areas.
    class PublicTiles extends L.TileLayer{
      createTile(coords:Leaflet.Coords,done:Leaflet.DoneCallback){
        const image=document.createElement('img');image.alt='';image.setAttribute('role','presentation');
        let fallback=false;
        const throughPanorama=()=>{if(fallback)return;fallback=true;image.src='/api/city/basemap?'+new URLSearchParams({mode,z:String(coords.z),x:String(coords.x),y:String(coords.y)});};
        const timeout=window.setTimeout(throughPanorama,7500);
        image.onload=()=>{window.clearTimeout(timeout);done(undefined,image);};
        image.onerror=()=>{window.clearTimeout(timeout);if(fallback)done(new Error('Tile unavailable'),image);else throughPanorama();};
        image.src=this.getTileUrl(coords);return image;
      }
    }
    const tileset=new PublicTiles(CITY_MAP_SOURCES[mode]+'/tile/{z}/{y}/{x}',{maxNativeZoom:mode==='aerial'?15:16,maxZoom:18,attribution:'<a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map</a>'+(mode==='aerial'?' · USDA NAIP and contributing providers':' · US Topo')});
    tileset.on('loading',()=>{errors=0;tiles=0;});tileset.on('tileload',()=>{tiles++;});tileset.on('tileerror',()=>{errors++;});
    tileset.on('load',()=>setTileState(errors?(tiles?'Some map tiles are unavailable.':'The basemap tile service is unavailable. You can switch basemaps or open the source.'):(mode==='aerial'?'USGS aerial photography · imagery dates vary by location.':'USGS street and topographic map.')));
    tileset.addTo(m);return()=>{
      // Leaflet detaches its map-event subscriptions in its own remove listener.
      // Removing all listeners first leaves a detached GridLayer subscribed to zoom.
      tileset.remove();tileset.off();
    };
  },[mode,ready]);
  useEffect(()=>{
    const m=map.current,L=api.current;if(!ready||!m||!L||!showShapes)return;
    const overlay=L.layerGroup();const selectedLayers:Leaflet.Polygon[]=[];
    for(const shape of props.shapes){
      const primary=shape.geoid===props.selected,compare=shape.geoid===props.compare,score=props.scores.get(shape.geoid);
      const group=props.groups?.get(shape.geoid);
      const layer=L.polygon(shape.paths.map(r=>r.map(([x,y]):Leaflet.LatLngTuple=>[y,x])),{interactive:false,color:primary?'#fff174':compare?'#ff95dd':'#c5e7e8',weight:primary||compare?3.5:.75,fillColor:props.groups?(group===undefined?'#656970':bivarColors[group]):score==null?'#a4a8aa':COLORS[Math.max(0,Math.min(4,Math.floor(score/20)))],fillOpacity:props.groups?(group===undefined ? .14:.63):(primary||compare)?0.4:0.18,fillRule:'evenodd'});
      if(primary||compare)selectedLayers.push(layer);else layer.addTo(overlay);
    }
    for(const layer of selectedLayers)layer.addTo(overlay);overlay.addTo(m);return()=>{overlay.remove();};
  },[props.shapes,props.selected,props.compare,props.scores,props.groups,showShapes,ready]);
  useEffect(()=>{
    const m=map.current,L=api.current;if(!ready||!m||!L||!props.shapes.length)return;
    const chosen=props.shapes.filter(t=>t.geoid===props.selected||t.geoid===props.compare);const bounds=L.latLngBounds([]);
    for(const t of chosen.length?chosen:props.shapes)for(const ring of t.paths)for(const [lon,lat] of ring)bounds.extend([lat,lon]);
    if(bounds.isValid())m.fitBounds(bounds,{maxZoom:14,padding:[22,22],animate:false});
  },[props.selected,props.compare,props.shapes,ready]);
  useEffect(()=>{
    const m=map.current,L=api.current;if(!ready||!m||!L)return;
    const overlay=L.layerGroup().addTo(m);
    for(const cell of props.street?.cells??[]){const s=CELLS_PER_DEGREE;
      L.rectangle([[cell.y/s,cell.x/s],[(cell.y+1)/s,(cell.x+1)/s]],{color:'#ffb152',weight:2,fillColor:'#ff9d39',fillOpacity:.28}).addTo(overlay).bindTooltip(mapText(cell.count+' public street-light and pothole requests in this grid cell'));
    }
    for(const site of props.housing?.sites??[])L.circleMarker([site.lat,site.lon],{radius:5,color:'#11342b',weight:2,fillColor:'#8effb5',fillOpacity:1}).addTo(overlay).bindTooltip(mapText(site.name+' · City-listed completed multifamily rental project'));
    return()=>{overlay.remove();};
  },[props.street,props.housing,ready]);
  useEffect(()=>{if(props.tool==='parcel')return;pendingParcel.current?.abort();parcel.current?.remove();parcel.current=null;setParcelState('');},[props.tool,props.selected,props.compare]);
  return <div className="city-atlas">
    <div className="map-toolbar"><div className="tabs" role="group" aria-label="Basemap"><button type="button" aria-pressed={mode==='aerial'} onClick={()=>setMode('aerial')}>Aerial</button><button type="button" aria-pressed={mode==='streets'} onClick={()=>setMode('streets')}>Streets</button></div>
      {props.city!=='sa'&&<label className="layer-check"><input type="checkbox" checked={showShapes} onChange={e=>setShowShapes(e.target.checked)}/> Tract boundaries</label>}</div>
    <div ref={element} className="atlas-viewport" role="region" aria-label={'Interactive '+(props.city==='sa'?'San Antonio':'Austin')+' map with aerial and street basemaps'}/>
    <p className="map-caption" role="status">{mapError||tileState} <a href={CITY_MAP_SOURCES[mode]} target="_blank" rel="noreferrer">Basemap source</a></p>
    {props.residentView&&props.tool!=='parcel'&&<DeviceLocation key={props.city??'austin'} map={ready?map.current:null}/>}
    {props.tool==='parcel'&&<div className="parcel-inspection"><p>Choose a public map point to inspect its published parcel. Orange outlines identify the county’s reference geometry.</p><button type="button" disabled={!ready} onClick={()=>void inspect(30.2747,-97.7403)}>Inspect public Capitol parcel</button> <a href={CITY_MAP_SOURCES.parcels} target="_blank" rel="noreferrer">Travis County GIS</a><p role="status">{parcelState}</p></div>}
  </div>;
}
