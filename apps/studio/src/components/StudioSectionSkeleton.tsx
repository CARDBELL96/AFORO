export function StudioSectionSkeleton({ kind = 'cards' }: { kind?: 'cards' | 'table' | 'detail' | 'sales' | 'builder' }) {
  return (
    <div className="studio-section-skeleton" data-layout={kind} aria-busy="true" aria-label="Cargando sección">
      <div className="studio-skel studio-skel--title" />
      <div className="studio-skel studio-skel--subtitle" />
      {kind === 'builder' && <div className="skeleton-choices"><div className="studio-skel"/><div className="studio-skel"/></div>}
      {kind === 'sales' && <><div className="studio-skel studio-skel--row"/><div className="skeleton-metrics">{Array.from({length:5},(_,i)=><div className="studio-skel" key={i}/>)}</div></>}
      {kind === 'cards' && (
        <div className="studio-skel-kpis">
          <div className="studio-skel studio-skel--card" />
          <div className="studio-skel studio-skel--card" />
          <div className="studio-skel studio-skel--card" />
        </div>
      )}
      {kind !== "builder" && <div className="studio-skel-list">
        <div className="studio-skel studio-skel--row" />
        <div className="studio-skel studio-skel--row" />
        <div className="studio-skel studio-skel--row" />
        <div className="studio-skel studio-skel--row" />
      </div>}
    </div>
  );
}
