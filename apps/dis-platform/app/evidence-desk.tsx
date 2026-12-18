"use client";
import TransitionHelp,{supportPaths} from './transition-help';
import {panoramaAccessHelp} from '../lib/panorama-access-help';
import {coordinationQuestion} from '../lib/coordination-question';
import PublicResourceSearch from './public-resource-search';
import {GuidanceReader} from './access-dock';
import LocalOfficeHelp from './local-office-help';
import ResidentHelp,{SafetyHelp,spanishHelp} from './resident-help';
import {serviceGuidance} from '../lib/service-guidance';
import {urgentHelp} from '../lib/resident-safety';
import FairHousingHelp from './fair-housing-help';
import {fairHousing} from '../lib/fair-housing';
import {shelterQuestion} from '../lib/shelter-question';
import NextStep from "./next-step";
import EvidenceWatch from "./evidence-watch";
import { useRef, useState } from "react";
import { communityClues } from "../lib/community-clues";
import { evidenceQueries } from "../lib/evidence-queries";
import { CHANNELS, STATUS_LABEL } from "../lib/panorama-channels";
import { publicPanoramaHandoff } from "../lib/public-inquiry";
import { routeFirstContact } from "../lib/panorama-first-contact";
import "./evidence-desk.css";

type Story = { title: string; href: string; date: string; source: string };
type Feed = { items: Story[]; checkedAt: string; unavailable: string[] };
const external = {
  target: "_blank",
  rel: "noopener noreferrer",
  referrerPolicy: "no-referrer",
} as const;
function newsLink(s: Story) {
  return s.source + " · " + s.date + " · " + s.title + "\n" + s.href;
}
export default function EvidenceDesk({
  initial,
  close,
  prepare,
}: {
  initial: string;
  close: () => void;
  prepare: (q: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [topic, updateTopic] = useState(initial),
    [publicTerm, setPublicTerm] = useState(""),
    [allowed, setAllowed] = useState(false);
  const [chosen, pick] = useState(""),
    [note, setNote] = useState(""),
    [release, setRelease] = useState("");
  const [feed, setFeed] = useState<Feed | null>(null),
    [loading, setLoading] = useState(false),
    [message, announce] = useState(""),
    [check, setCheck] = useState("");
  const [selected, select] = useState<string[]>([]);
  const [advanced, openAdvanced] = useState(false);
  const [timingEdited, setTimingEdited] = useState(false);
  function setTopic(next: string) {
    setTimingEdited(false);
    setAllowed(false);
    setPublicTerm("");
    announce("");
    updateTopic(next);
  }
  const safe = topic.trim() ? routeFirstContact(topic) : null;
  const blocked = !!safe && safe.safety !== "routine";
  const clue = blocked ? null : communityClues(topic);
  const words =
    topic
      .toLowerCase()
      .match(/[\p{L}]{4,}/gu)
      ?.filter(
        (x) =>
          ![
            "after","before","they","their","since","already","then","will","were","does","follow","tengo","como","para","cuando","misma","where","what",
            "that",
            "this",
            "what",
            "need",
            "with",
            "could",
            "find",
            "would",
            "about",
            "want",
            "have",
            "from",
            "help",
            "where",
            "when",
          ].includes(x),
      ) || [];
  const matches = CHANNELS.map((c) => ({
    c,
    terms: [
      ...new Set(
        words.filter((w) =>
          (c.title + " " + c.blurb).toLowerCase().split(/[^\p{L}]+/u).includes(w),
        ),
      ),
    ],
  }))
    .filter((m) => m.terms.length)
    .sort((a, b) => b.terms.length - a.terms.length)
    .slice(0, 4);
  const links = allowed ? evidenceQueries(publicTerm) : [];
  const brief = [
    "Panorama | Research notes for review",
    "Public leads only. Check source dates and original guidance. No service, agreement or clinical action is confirmed.",
    safe?.need?.title,
    timingEdited ? (safe?.need?.es ? "Horario modificado. Los cálculos privados no se incluyen." : "Timing changed. Private calculations are excluded.") : safe?.need?.summary,
    safe?.need?.check,
    clue?.title,
    clue?.explanation,
    clue?.conflict,
    clue?.question,
    ...(clue?.sources || []).map((s) => s.label + " — " + s.href),
    chosen,
    ...selected,
    selected.length
      ? "Retrieved " +
        feed?.checkedAt +
        ". Verify publication dates before use."
      : "",
    note ? "Working interpretation and next check · " + note : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const ok = release === brief;
  async function refresh() {
    setLoading(true);
    setCheck("Checking public sources…");
    setFeed(null);
    select([]);
    setRelease("");
    try {
      const r = await fetch("/api/current-evidence", {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(16000),
      });
      if (!r.ok) throw Error();
      const d: Feed = await r.json();
      if (!d.items.length) throw Error();
      setFeed(d);
      setCheck(
        "Checked " +
          d.checkedAt +
          " · " +
          d.items.length +
          " published items. " +
          (d.unavailable.length
            ? "Unavailable · " + d.unavailable.join(", ")
            : ""),
      );
    } catch {
      setCheck(
        "Cannot retrieve updates now. Use the direct publisher links below. Missing updates do not mean nothing changed.",
      );
    } finally {
      setLoading(false);
    }
  }
  function download() {
    if (!ok) return;
    const url = URL.createObjectURL(
      new Blob([brief], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.download = "Panorama-research.txt";
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  async function share() {
    if (!ok) return;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "Panorama research notes",
          text: brief,
        });
        announce("Share dialog closed. Delivery is not verified.");
      } else {
        await navigator.clipboard.writeText(brief);
        announce("Copied for you to share.");
      }
    } catch {
      announce(
        "Sharing was canceled or unavailable. You can download the text.",
      );
    }
  }
  const housing=fairHousing(topic);
  const staff=coordinationQuestion(topic);
  const shelter=staff||shelterQuestion(topic);
  const services=serviceGuidance(topic);
  const urgent=urgentHelp(topic);
  const spanish=urgent?spanishHelp(topic):housing?.es||services?.es||spanishHelp(topic);
  const t=(en:string,es:string)=>spanish?es:en;
  const access=!blocked&&!urgent&&!housing&&!shelter&&!services?panoramaAccessHelp(topic):null;
  const pickup=!blocked&&!urgent&&!housing&&!shelter&&!services&&!clue&&safe?.need?.kind==='pickup'&&safe.need.href==='/marketplace?category=childcare'?safe.need:null;
  if(supportPaths(topic).show){
    return <dialog lang={spanish?"es":"en"} className="edesk" aria-labelledby="edesk-heading" ref={e=>{ref.current=e;if(e?.isConnected&&!e.open)e.showModal()}} onClose={close}>
      <div className="edesk-top"><strong>Panorama</strong><button type="button" onClick={()=>{ref.current?.close();close();}}>Close</button></div>
      <h2 id="edesk-heading">Help now and after today</h2>
      {urgent&&<SafetyHelp question={topic}/>}
      <div data-readable-guidance><TransitionHelp key={topic} question={topic}/></div>
      <GuidanceReader key={topic} es={false}/>
    </dialog>
  }
  if(pickup&&!advanced){
    const words=(en:string,es:string)=>pickup.es?es:en;
    return <dialog lang={pickup.es?'es':'en'} className="edesk" aria-labelledby="edesk-heading" ref={e=>{ref.current=e;if(e?.isConnected&&!e.open)e.showModal()}} onClose={close}>
      <div className="edesk-top"><strong>Panorama</strong><button type="button" onClick={()=>{ref.current?.close();close();}}>{words('Close','Cerrar')}</button></div>
      <h2 id="edesk-heading">{words('Can I get there on time?','¿Puedo llegar a tiempo?')}</h2>
      <GuidanceReader key={topic} es={!!pickup.es}/>
      <div data-readable-guidance>
        <NextStep key={topic} need={pickup}/>
        <p><a href="/get-help#navigator-heading">{words('Get help making a plan','Pide ayuda para hacer un plan')}</a></p>
        <p>{words('Ask who will call you back and when. Check that the ride and child care both work before your next shift.','Pregunta quién te llamará y cuándo. Confirma el viaje y el cuidado antes del próximo turno.')}</p>
        <details><summary>{words('Check local options','Consulta opciones locales')}</summary>
          <p><a href="https://www.capmetro.org/ride/plan/plan" rel="noreferrer">{words('Plan a ride in Austin','Planifica un viaje en Austin')}</a> · <a href="/county?fips=choose&goal=shift">{words('Choose another area','Elige otra zona')}</a></p>
          <LocalOfficeHelp question={topic} spanish={!!pickup.es}/>
        </details>
        <button type="button" onClick={()=>openAdvanced(true)}>{words('Open research notes with original times','Abrir notas con el horario original')}</button>
      </div>
    </dialog>
  }
  if(access||urgent||((housing||shelter||services)&&(!blocked||safe?.safety==="social-crisis"))){
    const dismiss=()=>{ref.current?.close();close()};
    return <dialog lang={spanish?"es":"en"} className="edesk" aria-labelledby="edesk-heading" ref={e=>{ref.current=e;if(e?.isConnected&&!e.open)e.showModal()}} onClose={close}>
      <div className="edesk-top"><strong>Panorama · {spanish?"Ayuda":"Help"}</strong><button type="button" onClick={dismiss}>{spanish?"Cerrar":"Close"}</button></div>
      <GuidanceReader key={topic} es={!!spanish}/>
      <div data-readable-guidance>
      {access?<><h2 id="edesk-heading">Who can see or change my work?</h2>
      <p>{access.answer}</p><ol>{access.steps.map(step=><li key={step.title}><strong>{step.title}</strong><p>{step.description} {step.measure}</p><a href={access.sources[step.source].url}>{access.sources[step.source].title}</a></li>)}</ol>
      <p>{access.limits} No AI or external search was used.</p></>:urgent?<><h2 id="edesk-heading">{spanish?"Seguridad":"Safety first"}</h2><SafetyHelp question={topic}/></>:<>
      {shelter?<>
      <h2 id="edesk-heading">{t("Need shelter tonight?","¿Necesitas refugio esta noche?")}</h2>
      <p>{t("Immediate danger","Peligro inmediato")} · <a href="tel:911">911</a></p>
      <p><a href="tel:211">{t("Call 211","Llama al 211")}</a> · <a href="/shelter" onClick={dismiss}>{t("U.S. shelter help","Refugios en EE. UU.")}</a></p>
      <p>{t("Ask if everyone can stay together and confirm space before traveling.","Pregunta si todos pueden quedarse juntos y confirma el cupo antes de salir.")}</p>
      </>:<h2 id="edesk-heading">{housing?(spanish?"Vivienda justa":"Fair housing help"):(spanish?"Próximos pasos":"Your next steps")}</h2>}
      {safe?.safety==='social-crisis'&&!shelter&&<p><a href="tel:211">{spanish?'Ayuda inmediata · 211':'Immediate support · 211'}</a></p>}
      {staff&&<section><h3>{t('When a shelter is full','Cuando un refugio está lleno')}</h3>
      <p>{t('Staff should use the local incident procedure. Stop new assignments to the full site, confirm who is handling rides already underway, and verify a suitable alternative with the receiving team before changing a trip. Confirm admission separately for each guest.','El personal debe seguir el protocolo local. Suspenda nuevas asignaciones, confirme quién atiende los viajes en curso y verifique una alternativa adecuada con el equipo receptor antes de cambiar el destino. Confirme el ingreso de cada persona.')}</p>
      <p>{t('Planning guidance only. No live bed check, alert or dispatch.','Solo orientación. No se consultaron plazas ni se enviaron alertas o transporte.')}</p>
      <a href="/county?fips=48453&city=austin&goal=shelter#coordinate" onClick={dismiss}>{t('Practice the Austin example','Practicar el ejemplo de Austin en inglés')}</a> · <a href="/county?fips=48029&city=sa&goal=shelter#coordinate" onClick={dismiss}>San Antonio</a> · <a href="/county?fips=choose&goal=shelter" onClick={dismiss}>{t('Choose another county','Elegir otro condado')}</a></section>}
      <FairHousingHelp question={topic}/>
      {safe?.need&&<NextStep key={topic} need={safe.need}/>}
      <ResidentHelp question={topic}/>
      <LocalOfficeHelp question={topic} spanish={!!spanish}/>
      </>}
      </div>
    </dialog>
  }
  const query = chosen || topic.trim();
  const handoff = publicPanoramaHandoff(query, "Research");
  return (
    <dialog
      className="edesk"
      lang="en"
      aria-labelledby="edesk-heading"
      ref={(e) => {
        ref.current = e;
        if (e?.isConnected && !e.open) e.showModal();
      }}
      onClose={close}
    >
      <div className="edesk-top">
        <strong>Panorama · Research</strong>
        <button type="button" onClick={() => {ref.current?.close();close();}}>
          Close
        </button>
      </div>
      <h2 id="edesk-heading">What do you remember?</h2>
      <p>
        Try a place, a problem or a few clues. Omit personal details. Matching
        here uses local rules and a limited catalog. No AI request is sent on
        entry.
      </p>
      <label>
        Question or clues
        <textarea
          maxLength={1200}
          rows={3}
          value={topic}
          onChange={(e) => {
            setTopic(e.target.value);
            pick("");
            setRelease("");
            setNote("");
            select([]);
            announce("");
          }}
        />
      </label>
      <button
        type="button"
        onClick={() => {
          setTopic("Yellow breast cancer bus at El Buen in Austin");
          pick("");
          setNote("");
          select([]);
          setRelease("");
        }}
      >
        Try the Austin bus example
      </button>
      {blocked ? (
        <p role="alert">{safe?.message}</p>
      ) : (
        <>
          {query&&<PublicResourceSearch question={query} es={!!spanish}/>}
          {clue && (
            <section
              aria-label="Connections to verify"
              lang={clue.question.startsWith("¿") ? "es" : "en"}
            >
              <h3>{clue.title}</h3>
              <p>{clue.explanation}</p>
              <strong>{clue.conflict}</strong>
              <p>{clue.question}</p>
              {clue.sources.map((s) => (
                <p key={s.href}>
                  <a {...external} href={s.href}>
                    {s.label}
                  </a>
                </p>
              ))}
              {clue.pathways.map((p) => (
                <button
                  key={p.label}
                  aria-pressed={chosen === p.next}
                  onClick={() => {
                    if (
                      p.label === "Wrong match" ||
                      p.label === "Es otro vehículo"
                    ) {
                      setTopic(p.next);
                      pick("");
                      setNote("");
                      select([]);
                    } else {
                      pick(p.next);
                      setAllowed(false);
                      setPublicTerm("");
                      setNote("");
                      select([]);
                    }
                    setRelease("");
                  }}
                >
                  {p.label}
                </button>
              ))}
            </section>
          )}
          {!clue && safe?.need && <NextStep key={topic} need={safe.need} onTimingEdit={()=>{setTimingEdited(true);setRelease("");announce("");}}/>}
          {!clue && !safe?.need && topic.trim() && (
            <section>
              <h3>Where to start</h3>
              <p>{safe?.reason}</p>
              {safe?.primary && <p><a href={safe.primary.href}>{safe.primary.title}</a></p>}
              {matches.length ? (
                matches.map(({ c, terms }) => (
                  <p key={c.id}>
                    <a
                      {...external}
                      href={c.href.startsWith("#") ? "/" + c.href : c.href}
                    >
                      {c.title}
                    </a>{" "}
                    · {STATUS_LABEL[c.status]} · Matched {terms.join(", ")}.{" "}
                    {c.note}
                  </p>
                ))
              ) : (
                <p>
                  No additional catalog match. Add a location, activity or
                  organization, or investigate the question below.
                </p>
              )}
            </section>
          )}
          {query && (
            <>
              <p>
                <strong>Question to review</strong> · {query}
              </p>
              <button onClick={() => prepare(query)}>
                Return to the public search bar
              </button>
              {handoff.ok ? (
                <>
                  <p>
                    Only use public text. This opens a research draft in a new
                    tab. The question appears in browser history. Review the
                    sources and choose whether to authorize external research
                    and AI there.
                  </p>
                  <a {...external} href={handoff.href}>
                    Prepare deep public research
                  </a>
                </>
              ) : (
                <p>{handoff.message}</p>
              )}
            </>
          )}
          <h3>Medical and public health updates</h3>
          <p>
            Check dated agency releases. Your question is not sent. Compare the
            original source with local policy before changing practice.
          </p>
          <button disabled={loading} onClick={refresh}>
            Check recent updates
          </button>
          <p role="status">{check}</p>
          <EvidenceWatch
            items={feed?.items ?? []}
            checkedAt={feed?.checkedAt ?? ""}
            refresh={refresh}
            loading={loading}
          />
          {feed?.items.map((s) => (
            <article key={s.href}>
              <a href={s.href} {...external}>
                {s.title}
              </a>
              <p>
                {s.source} · {s.date}
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={selected.includes(newsLink(s))}
                  onChange={(e) => {
                    select(
                      e.target.checked
                        ? [...selected, newsLink(s)]
                        : selected.filter((v) => v !== newsLink(s)),
                    );
                    setRelease("");
                  }}
                />{" "}
                Include in notes
              </label>
            </article>
          ))}
          <p>
            <a
              {...external}
              href="https://www.nih.gov/news-events/news-releases"
            >
              NIH news releases
            </a>
            {" · "}
            <a {...external} href="https://www.cdc.gov/media/releases/">
              CDC releases
            </a>{" "}
            ·{" "}
            <a
              {...external}
              href="https://www.fda.gov/news-events/fda-newsroom/press-announcements"
            >
              FDA announcements
            </a>
          </p>
          <details>
            <summary>Search current literature and trials</summary>
            <label>
              Public topic only, without names or case information
              <input
                maxLength={180}
                value={publicTerm}
                onChange={(e) => {
                  setPublicTerm(e.target.value);
                  setAllowed(false);
                }}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={allowed}
                onChange={(e) => setAllowed(e.target.checked)}
              />{" "}
              I reviewed the public topic. Opening a search link shares it with
              that publisher.
            </label>
            {allowed && !links.length && (
              <p>Use a short, general topic without identifiers or links.</p>
            )}
            {links.slice(0, 3).map((l) => (
              <p key={l.href}>
                <a {...external} href={l.href}>
                  {l.label}
                </a>{" "}
                · {l.note}
              </p>
            ))}
          </details>
          <p>
            <a href="/workspace" {...external}>
              Private document search (sign-in required)
            </a>{" "}
            ·{" "}
            <a href="/research-program" {...external}>
              Research to practice
            </a>
          </p>
          <h3>What changes for the people involved?</h3>
          {selected.length > 0 && (
            <button
              onClick={() => {
                select([]);
                setRelease("");
              }}
            >
              Clear selected publications
            </button>
          )}
          <label>
            What changed, which decision could be affected, who should review it
            and when?
            <textarea
              rows={3}
              maxLength={2400}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setRelease("");
              }}
            />
          </label>
          <p>
            The original question, public search term and private documents are
            excluded. Inspect this exact text before sharing.
          </p>
          <pre>{brief}</pre>
          <label>
            <input
              type="checkbox"
              checked={ok}
              onChange={(e) => setRelease(e.target.checked ? brief : "")}
            />{" "}
            I reviewed this text for download or sharing.
          </label>
          <button disabled={!ok} onClick={download}>
            Download notes
          </button>
          <button disabled={!ok} onClick={share}>
            Share or copy notes
          </button>
          <p role="status">{message}</p>
        </>
      )}
      <button onClick={() => {ref.current?.close();close();}}>
        Close research and clear notes
      </button>
    </dialog>
  );
}
