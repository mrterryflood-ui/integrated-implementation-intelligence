export default function EmergencyLinks() {
  return <aside className="panorama-emergency" aria-label="Emergency and crisis contacts">
    <a href="tel:911">Emergency <strong>911</strong></a>
    <a href="tel:988?oai_link_source=model_response_hotline">Suicide &amp; Crisis Lifeline <strong>988</strong></a>
    <a href="/shelter" style={{textDecoration:"underline",fontWeight:750}}>Shelter</a>
    <style>{'@media(max-width:440px){.panorama-emergency{gap:6px;justify-content:space-evenly}.panorama-emergency a{line-height:1.1;gap:3px}}'}</style>
  </aside>;
}
