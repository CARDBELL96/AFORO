# Modelo de datos F1

No se modifica AforoEvent. selectFeaturedEvent recibe readonly AforoEvent[] y Date; devuelve el mismo objeto válido o undefined. featured indica selección editorial. startsAt se ordena; endsAt determina vigencia, o se reutiliza la duración de seis horas de effectiveEnd. id y slug desempatan. No hay publicación ni prioridad explícita.

HeroPalette contiene accent, secondary, ambient y onAccent. Se busca por slug; fallback de marca para un destacado sin entrada calibrada. El tema se inyecta como --hero-accent, --hero-secondary, --hero-ambient y --hero-on-accent en la sección, no en root.

Estados: loading → event / institutional. error → institutional. No se persisten nuevos datos.
