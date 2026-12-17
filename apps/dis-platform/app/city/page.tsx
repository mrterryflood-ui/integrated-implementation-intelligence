import "../resident-doors.css";
import "leaflet/dist/leaflet.css";
import "./city-console.css";
import CityClient from "./city-client";
import {productionIdentityBlocked} from "../../lib/release-gates";
export const metadata={title:"City view: Austin 3-1-1 and economic mobility — Panorama",description:"A live read of what Austin residents are reporting to 3-1-1, by department, request type, ZIP code and council district, next to the City's Levers of Economic Mobility Index."};
export default function CityPage(){return <CityClient identityEnabled={!productionIdentityBlocked(process.env)}/>}
