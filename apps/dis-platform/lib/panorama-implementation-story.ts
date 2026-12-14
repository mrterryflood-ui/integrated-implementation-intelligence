/** Public mission copy. These are design objectives and testable hypotheses, not outcome or availability claims. */
export const IMPLEMENTATION_REASON_IDS = [
  "institutional-fragmentation",
  "wrong-pocket-economics",
  "static-implementation",
  "short-funding-horizons",
  "measurement-fragmentation",
  "unresolved-barriers",
  "limited-individual-adaptation",
  "weak-research-to-action-continuity"
] as const;
export const PANORAMA_IMPLEMENTATION_STORY = {
  "en": {
    "kicker": "WHY WE EXIST · FROM EVIDENCE TO ACTION",
    "heading": "Change the conditions. Change what may happen next.",
    "intro": "A person's life does not unfold in separate institutional pipelines. Health, education, employment, housing, family, finances, community and safety interact. We are building Panorama Wraparound to help people and institutions coordinate those relationships—not replace the services that already work.",
    "purpose": "Our aim is sustainable human advancement: prevent avoidable harm, develop lifelong capabilities, remove barriers rather than merely list them, and learn what works for whom, where and over time.",
    "reasonsHeading": "Eight barriers to sustainable implementation",
    "reasonLabel": "What can go wrong",
    "responseLabel": "What we are striving to change",
    "measureLabel": "How we would know",
    "comparisonHeading": "Changing the counterfactual",
    "comparisonIntro": "Consider a fictional working parent managing diabetes, childcare and education. Compare two possible approaches for the same goals, starting conditions and follow-up period.",
    "usualTitle": "Existing practice",
    "usual": "Individual services may each be appropriate, yet competing schedules, travel and fragmented referrals can make them difficult to use together. A referral may be closed without resolving the person's barrier.",
    "alternativeTitle": "A coordinated alternative to test",
    "alternative": "With the person's agreement, map changing needs, use existing local or virtual services, verify eligibility and funding for transport or childcare, support learning and follow through with accountable providers. Reassess as circumstances change.",
    "compareMeasure": "Compare actual service access, participant time and burden, learning and health outcomes, costs, equity and persistence against competent existing practice. Funded rides or other supports are possibilities only when authorized and available.",
    "boundary": "This is an illustrative design hypothesis, not a forecast, a measured causal effect, an assurance of eligibility or a promise that any service or funding is available. A person's outcomes under both alternatives cannot be observed simultaneously; credible evaluation is required. Collaboration alone is not proof of benefit.",
    "meaningHeading": "One conversation, different meanings",
    "meaning": "A ride completed, a course completed and a health goal achieved are not interchangeable. Rosetta preserves the original meaning, setting, actor, measure, evidence and limits, then helps stakeholders check their mutual understanding.",
    "meaningLink": "Explore contextual meanings in Rosetta",
    "compareLink": "Explore the connected and usual-practice stories",
    "findLink": "Find available resources",
    "references": "Evidence and limits behind this approach",
    "referenceIntro": "These sources support investigating sustainability, context, financing and service coordination. They do not establish that Panorama works or that all eight barriers occur in every setting.",
    "reasons": [
      {
        "id": "institutional-fragmentation",
        "title": "Institutional fragmentation",
        "challenge": "Services, budgets and information can remain separated even when a person's needs intersect.",
        "response": "Connect existing organizations around participant-chosen goals, with consent, clear responsibility and local service hubs.",
        "measure": "Accepted handoffs, duplicate trips avoided, continuity and unmet needs."
      },
      {
        "id": "wrong-pocket-economics",
        "title": "Wrong-pocket economics",
        "challenge": "The organization that pays to prevent a problem may not receive the resulting benefit.",
        "response": "Identify who can fund authorized support, who may benefit and when; test shared financing without assuming savings.",
        "measure": "Actual costs, commitments, benefits by institution and realized rather than projected savings."
      },
      {
        "id": "static-implementation",
        "title": "Static implementation",
        "challenge": "A fixed plan can become unsuitable as health, housing, work, family or community conditions change.",
        "response": "Reassess the ChainWeb of relationships and shifting priorities; revise supports with the person while preserving essential functions.",
        "measure": "Timeliness of reassessment, appropriate adaptation, recovery and continued benefit."
      },
      {
        "id": "short-funding-horizons",
        "title": "Short funding horizons",
        "challenge": "Temporary grants may end before people or institutions can sustain a beneficial change.",
        "response": "Plan ongoing funding, support, accountable ownership and low-burden re-entry before the pilot ends.",
        "measure": "Funded continuation, support availability and outcomes after the initial funding period."
      },
      {
        "id": "measurement-fragmentation",
        "title": "Measurement fragmentation",
        "challenge": "Counting referrals, visits or enrollments does not establish that people's lives improved.",
        "response": "Retain each discipline's measures and definitions; connect delivery, participant experience, outcomes and unintended effects.",
        "measure": "Comparable definitions, denominators, confirmed delivery, burden and meaningful longitudinal outcomes."
      },
      {
        "id": "unresolved-barriers",
        "title": "Unresolved barriers",
        "challenge": "Finding a transportation, childcare, food or access barrier does not remove it.",
        "response": "Verify the need, identify an accepting owner, authorize resources, coordinate actual support and confirm whether it helped. Use local, home, virtual or funded transport options when appropriate.",
        "measure": "Time to effective resolution, participant-confirmed benefit, unresolved needs and recurrence."
      },
      {
        "id": "limited-individual-adaptation",
        "title": "Limited individual adaptation",
        "challenge": "Uniform schedules and instructions may not fit a person's capabilities, culture, preferences or real obligations.",
        "response": "Prepare, educate, transition and sustain at an appropriate pace. Preserve evidence-supported functions while adapting delivery and building transferable learning and opportunity.",
        "measure": "Acceptability, feasible routines, functional fidelity, learning, choice and persistence."
      },
      {
        "id": "weak-research-to-action-continuity",
        "title": "Weak research-to-action continuity",
        "challenge": "Evidence, delivery, financing and evaluation can operate on disconnected timelines.",
        "response": "Reuse established evidence, plan and rehearse locally, begin safe authorized implementation when ready, and measure, learn and adapt continuously.",
        "measure": "Time from reviewed evidence and resourcing to verified delivery, early results, harms and long-term effectiveness."
      }
    ]
  },
  "es": {
    "kicker": "POR QUÉ EXISTIMOS · DE LA EVIDENCIA A LA ACCIÓN",
    "heading": "Cambiar las condiciones. Cambiar lo que podría ocurrir.",
    "intro": "La vida de una persona no transcurre en procesos institucionales separados. Salud, educación, empleo, vivienda, familia, finanzas, comunidad y seguridad interactúan. Estamos desarrollando Panorama Wraparound para ayudar a las personas e instituciones a coordinar esas relaciones, no para reemplazar los servicios que ya funcionan.",
    "purpose": "Buscamos el desarrollo humano sostenible: prevenir daños evitables, desarrollar capacidades a lo largo de la vida, eliminar barreras en lugar de solo enumerarlas y aprender qué funciona, para quién, dónde y a lo largo del tiempo.",
    "reasonsHeading": "Ocho barreras para una implementación sostenible",
    "reasonLabel": "Qué puede salir mal",
    "responseLabel": "Qué buscamos cambiar",
    "measureLabel": "Cómo lo comprobaríamos",
    "comparisonHeading": "Cambiar el escenario contrafactual",
    "comparisonIntro": "Pensemos en una madre o un padre ficticio que trabaja y gestiona la diabetes, el cuidado infantil y la educación. Comparemos dos enfoques posibles con las mismas metas, condiciones iniciales y período de seguimiento.",
    "usualTitle": "Práctica existente",
    "usual": "Cada servicio puede ser apropiado, pero los horarios incompatibles, los viajes y las derivaciones fragmentadas pueden dificultar el uso conjunto. Una derivación puede cerrarse sin resolver la barrera.",
    "alternativeTitle": "Una alternativa coordinada que debemos evaluar",
    "alternative": "Con el acuerdo de la persona, mapear las necesidades cambiantes, usar servicios locales o virtuales existentes, verificar elegibilidad y financiamiento de transporte o cuidado infantil, apoyar el aprendizaje y dar seguimiento con proveedores responsables. Reevaluar cuando cambien las circunstancias.",
    "compareMeasure": "Comparar el acceso real, el tiempo y la carga de la persona, los resultados educativos y de salud, los costos, la equidad y la persistencia con una práctica existente competente. El transporte financiado u otros apoyos son opciones solo si están autorizados y disponibles.",
    "boundary": "Esta es una hipótesis de diseño ilustrativa, no una predicción, un efecto causal medido, una garantía de elegibilidad ni una promesa de servicios o financiamiento disponibles. No podemos observar simultáneamente los resultados de una persona bajo ambas alternativas; se requiere una evaluación creíble. Colaborar por sí solo no demuestra beneficio.",
    "meaningHeading": "Una conversación, distintos significados",
    "meaning": "Un viaje completado, un curso completado y una meta de salud alcanzada no son equivalentes. Rosetta conserva el significado original, el contexto, el actor, la medida, la evidencia y sus límites, y ayuda a comprobar la comprensión mutua.",
    "meaningLink": "Explorar significados contextuales en Rosetta",
    "compareLink": "Explorar historias de atención coordinada y práctica habitual",
    "findLink": "Buscar recursos disponibles",
    "references": "Evidencia y límites de este enfoque",
    "referenceIntro": "Estas fuentes respaldan la investigación de sostenibilidad, contexto, financiamiento y coordinación. No demuestran que Panorama funcione ni que las ocho barreras se presenten en todos los contextos.",
    "reasons": [
      {
        "id": "institutional-fragmentation",
        "title": "Fragmentación institucional",
        "challenge": "Los servicios, presupuestos e información pueden permanecer separados aunque las necesidades de una persona estén relacionadas.",
        "response": "Conectar organizaciones existentes en torno a metas elegidas por la persona, con consentimiento, responsabilidades claras y centros locales.",
        "measure": "Derivaciones aceptadas, viajes duplicados evitados, continuidad y necesidades pendientes."
      },
      {
        "id": "wrong-pocket-economics",
        "title": "Desalineación entre costos y beneficios",
        "challenge": "La organización que paga para prevenir un problema puede no recibir el beneficio.",
        "response": "Identificar quién puede financiar apoyos autorizados, quién podría beneficiarse y cuándo; evaluar el financiamiento compartido sin suponer ahorros.",
        "measure": "Costos reales, compromisos, beneficios por institución y ahorros efectivamente realizados."
      },
      {
        "id": "static-implementation",
        "title": "Implementación estática",
        "challenge": "Un plan fijo puede dejar de ser adecuado cuando cambian la salud, la vivienda, el trabajo, la familia o la comunidad.",
        "response": "Reevaluar las relaciones y prioridades cambiantes de ChainWeb; adaptar apoyos con la persona y preservar las funciones esenciales.",
        "measure": "Oportunidad de la reevaluación, adaptación apropiada, recuperación y continuidad de beneficios."
      },
      {
        "id": "short-funding-horizons",
        "title": "Horizontes de financiamiento cortos",
        "challenge": "Las subvenciones temporales pueden terminar antes de que las personas o instituciones puedan sostener un cambio beneficioso.",
        "response": "Planificar financiamiento continuo, apoyo, responsabilidades y reingreso sencillo antes de terminar el piloto.",
        "measure": "Continuidad financiada, disponibilidad de apoyo y resultados después del financiamiento inicial."
      },
      {
        "id": "measurement-fragmentation",
        "title": "Medición fragmentada",
        "challenge": "Contar derivaciones, visitas o inscripciones no demuestra que mejoró la vida de las personas.",
        "response": "Conservar las medidas y definiciones de cada disciplina; conectar prestación, experiencia, resultados y efectos no previstos.",
        "measure": "Definiciones comparables, denominadores, prestación confirmada, carga y resultados longitudinales significativos."
      },
      {
        "id": "unresolved-barriers",
        "title": "Barreras sin resolver",
        "challenge": "Identificar una barrera de transporte, cuidado infantil, alimentación o acceso no la elimina.",
        "response": "Verificar la necesidad, identificar a quien acepta la responsabilidad, autorizar recursos, coordinar el apoyo real y confirmar si ayudó. Usar opciones locales, a domicilio, virtuales o de transporte financiado cuando sean apropiadas.",
        "measure": "Tiempo hasta la resolución efectiva, beneficio confirmado por la persona, necesidades pendientes y recurrencia."
      },
      {
        "id": "limited-individual-adaptation",
        "title": "Adaptación individual limitada",
        "challenge": "Los horarios e instrucciones uniformes pueden no ajustarse a las capacidades, cultura, preferencias u obligaciones reales de una persona.",
        "response": "Preparar, educar, acompañar la transición y sostener a un ritmo adecuado. Preservar las funciones respaldadas por evidencia, adaptar la prestación y desarrollar aprendizaje y oportunidades transferibles.",
        "measure": "Aceptabilidad, rutinas viables, fidelidad funcional, aprendizaje, elección y persistencia."
      },
      {
        "id": "weak-research-to-action-continuity",
        "title": "Continuidad débil entre investigación y acción",
        "challenge": "La evidencia, prestación, financiamiento y evaluación pueden funcionar con plazos desconectados.",
        "response": "Reutilizar evidencia establecida, planificar y ensayar localmente, iniciar la implementación segura y autorizada cuando esté preparada, y medir, aprender y adaptar de forma continua.",
        "measure": "Tiempo desde la revisión de evidencia y asignación de recursos hasta la prestación verificada, resultados iniciales, daños y eficacia a largo plazo."
      }
    ]
  }
} as const;
export const PANORAMA_IMPLEMENTATION_SOURCES = [
  {
    "title": "Healthcare program sustainability — systematic integrative review (2023)",
    "url": "https://doi.org/10.1186/s13012-023-01315-x"
  },
  {
    "title": "Cross-sector collaboration — systematic review of reviews (2021)",
    "url": "https://doi.org/10.1186/s12889-021-10630-1"
  },
  {
    "title": "Co-financing for intersectoral action — systematic review (2019; foundational)",
    "url": "https://doi.org/10.1186/s12992-019-0513-7"
  },
  {
    "title": "Updated Consolidated Framework for Implementation Research (2022)",
    "url": "https://doi.org/10.1186/s13012-022-01245-0"
  },
  {
    "title": "Implementation Research Logic Model (2020)",
    "url": "https://doi.org/10.1186/s13012-020-01041-8"
  },
  {
    "title": "CMS Accountable Health Communities Model (2026 evaluation and program scope)",
    "url": "https://www.cms.gov/priorities/innovation/innovation-models/ahcm"
  }
] as const;
