import { Administration, Insights } from "./Insights";
import SalesAnalytics from "./SalesAnalytics";
import type { EventData } from "../models";
import type { modules } from "../demo";

export default function Operations({
  section,
  events,
  onOrganization,
}: {
  section: (typeof modules)[number];
  events: EventData[];
  onOrganization: (name: string) => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            {section==="Ventas"?"Rendimiento comercial":section}
            <span>.</span>
          </h1>
          <p>
            {section === "Ventas"
              ? "Ingresos, ocupación comercial y transacciones · Datos DEMO"
              : "Espacio de trabajo · Datos DEMO"}
          </p>
        </div>
      </div>
      {section === "Equipo" || section === "Configuración" ? (
        <Administration
          section={section}
          events={events}
          onOrganization={onOrganization}
        />
      ) : section === "Ventas" ? (
        <SalesAnalytics events={events} />
      ) : (
        <Insights key={section} section={section} events={events} />
      )}
    </>
  );
}
