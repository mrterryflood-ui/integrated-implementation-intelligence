import { safetyRoute } from "./panorama-first-contact";

export type CommunityClue = {
  title: string;
  explanation: string;
  conflict: string;
  question: string;
  sources: { label: string; href: string }[];
  pathways: { label: string; next: string }[];
};

// A dated, public evidence record. No user text goes into a URL. The mobile
// calendar changes and cannot establish availability, referral or attendance.
const clinic =
  "https://lonestarcares.org/location/lone-star-circle-of-care-at-el-buen-samaritano/";
const mobile =
  "https://lonestarcares.org/service/mobile-mammography-big-pink-bus/";
const history =
  "https://lonestarcares.org/blog/lone-star-circle-of-care-and-community-partners-to-relaunch-the-big-pink-bus/";

function clarify(es: boolean, conflict: boolean): CommunityClue {
  return {
    title: es ? "Falta una pista" : "One more clue would help",
    explanation: es
      ? "Para identificar el servicio, basta con información pública."
      : "A public detail can help identify the service.",
    conflict: conflict
      ? es
        ? "Las pistas no coinciden con el registro de Austin."
        : "The clues conflict with the Austin record."
      : es
        ? "Estas pistas podrían corresponder a varios servicios."
        : "These clues could describe more than one service.",
    question: es
      ? "¿Recuerdas la ciudad, el lugar de la parada o el nombre que aparecía en el vehículo?"
      : "Which city, stop or name on the vehicle do you remember?",
    sources: [],
    pathways: [],
  };
}

/** One bounded entity-resolution example, not a universal provider finder.
 * Preserve the first-contact safety route. No network, user history or execution.
 */
export function communityClues(input: string): CommunityClue | null {
  if (!input.trim() || safetyRoute(input) !== "routine") return null;
  const q = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const es =
    /\b(?:autobus|camion|unidad|movil|mamografias?|mamogramas?|mastografias?|cancer de (?:mama|seno)|amarill[oa]|rosad[oa]|rosa|bus de|bus en|era de|busco|donde|servicio|alianza|investigar)\b/.test(
      q,
    );
  const site = /\b(?:el ?buen(?: samaritano)?|(?:7000 )?woodhue)\b/.test(q);
  const operator = /\b(?:lone ?star(?: circle of care)?|lscc|seton)\b/.test(q);
  const local = /\b(?:austin|central texas|centro de texas|austin tx)\b/.test(
    q,
  );
  const service =
    /\b(?:mammogra(?:ms?|phy|phies|phic)|breast (?:cancer|screening|checks?|exams?|health|imaging)|examen de mama|mamografias?|mamogramas?|mastografias?|cancer de (?:mama|seno))\b/.test(
      q,
    );
  const vehicle =
    /\b(?:bus|van|truck|coach|autobus|camion|camioneta|mobile|movil)\b/.test(q);
  const pink = /\b(?:pink|rosa|rosad[oa])\b/.test(q);
  const otherColor =
    /\b(?:yellow|blue|red|green|purple|orange|amarill[oa]|azul|roj[oa]|verde|morad[oa]|naranja)\b/.test(
      q,
    );
  const named = /\bbig pink bus\b/.test(q);
  if (
    /\b(?:school bus|autobus escolar|route number|bus route|ruta escolar)\b/.test(
      q,
    ) &&
    !named &&
    !service
  )
    return null;
  if (
    !(vehicle && (service || pink || (otherColor && /\b(?:bus|autobus|van|cancer)\b/.test(q)) || ((site || operator) && /\b(?:cancer|mamaria|screening)\b/.test(q)))) &&
    !(service && (operator || site)) &&
    !(site && operator)
  )
    return null;

  // Declined matches take precedence over a high number of positive clues.
  const declined =
    /\b(?:not|do not mean|not referring to|isnt|wasnt|arent|dont mean|no|no es|no era|no fue|no quiero|no me refiero a|except|excluding|not looking for|not referring to) (?:the |in |at |de |en |el |la |a ){0,3}(?:austin|big pink|pink bus|el ?buen|buen samaritano|lone ?star|lscc|that (?:bus|one)|ese|esa)\b/.test(
      q,
    ) ||
    /\b(?:wrong (?:match|bus|city)|different (?:bus|city|vehicle)|another (?:bus|city)|otro (?:autobus|bus|lugar)|otra ciudad)\b/.test(
      q,
    );
  const elsewhere =
    /\b(?:portland|oregon|houston|dallas|san antonio|fort worth|el paso|laredo|mcallen|chicago|new york|california|florida|massachusetts|minnesota|austin (?:mn|ma|nv|pa|indiana|nevada|pennsylvania))\b/.test(
      q,
    );
  const unknownLocation = /\b(?:in|located in|en) (?!austin\b|texas\b|central texas\b|el buen\b|el centro de texas\b|the austin\b|mi idioma\b|my language\b)[a-z]{3,}/.test(q);
  if (declined || elsewhere || unknownLocation) return clarify(es, true);
  const anchored = site || operator || local;
  if (
    !named &&
    !(anchored && (service || (pink && vehicle))) &&
    !(site && operator && vehicle)
  ) {
    return clarify(es, false);
  }

  const mismatch =
    otherColor || /\b(?:not pink|no era rosa|no es rosa)\b/.test(q);
  const conflict = mismatch
    ? es
      ? "El color no coincide. El nombre publicado dice “Pink” (rosa)."
      : "The color conflicts with the published name, which says “Pink.”"
    : es
      ? "Confirma la identidad antes de continuar."
      : "Please confirm the identity before continuing.";
  const sources = [
    { label: es ? "Clínica en El Buen" : "Clinic at El Buen", href: clinic },
    {
      label: es
        ? "Programa móvil y calendario actual"
        : "Mobile program and current calendar",
      href: mobile,
    },
    {
      label: es ? "Cambio de operador en 2021" : "2021 operator change",
      href: history,
    },
  ];
  return {
    title:
      (es ? "Posible coincidencia" : "Possible match") +
      " · Lone Star Circle of Care · Big Pink Bus",
    explanation: es
      ? "Lone Star Circle of Care tiene una clínica en El Buen Samaritano en Austin. Su calendario de mamografías móviles incluía una parada allí el 11 de diciembre de 2026. Ascension Seton fue el operador anterior. Lone Star anunció el relanzamiento en 2021. Fuentes consultadas el 16 de diciembre de 2026. La fecha anterior no confirma disponibilidad actual."
      : "Lone Star Circle of Care has a clinic at El Buen Samaritano in Austin. Its mobile mammography calendar listed a stop there on December 11, 2026. Ascension Seton was the previous operator. Lone Star announced the relaunch in 2021. Sources checked December 16, 2026. The past listing does not establish current availability.",
    conflict,
    question: es
      ? "¿Te refieres al Big Pink Bus o a otro vehículo?"
      : "Do you mean the Big Pink Bus or another vehicle?",
    sources,
    pathways: es
      ? [
          {
            label: "Explorar una alianza",
            next: "¿Qué tendría que confirmar con Lone Star Circle of Care y El Buen antes de proponer una colaboración?",
          },
          {
            label: "Investigar",
            next: "¿Qué evidencia hay sobre el acceso y el seguimiento después de las mamografías móviles en el centro de Texas?",
          },
          {
            label: "Buscar el servicio",
            next: "¿Cómo puedo verificar la próxima parada del Big Pink Bus y preguntar por costos y apoyo en mi idioma?",
          },
          {
            label: "Es otro vehículo",
            next: "Quiero identificar otro vehículo. La ciudad, el lugar o una pista pública que recuerdo es…",
          },
        ]
      : [
          {
            label: "Explore a partnership",
            next: "What should I verify with Lone Star Circle of Care and El Buen before proposing a collaboration?",
          },
          {
            label: "Research the evidence",
            next: "What evidence describes access and follow-up after mobile mammography in Central Texas?",
          },
          {
            label: "Find the service",
            next: "How can I check the next Big Pink Bus stop and ask about costs and language support?",
          },
          {
            label: "Wrong match",
            next: "I mean a different vehicle. The city, stop or public detail I remember is…",
          },
        ],
  };
}
