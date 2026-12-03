import { legalPages, type LegalPageId } from '../data/legal';
import { Link } from '../router';

export function Legal({ id }: { id:LegalPageId }) {
  const page=legalPages[id];
  return <article className="wrap legal-page">
    <Link to="/">Volver a AFORO</Link>
    <h1>{page.title}</h1>
    {page.paragraphs.map(paragraph=><p key={paragraph}>{paragraph}</p>)}
    {id==='privacidad' && <p>Normas de referencia: <a href="https://www.gob.pe/institucion/congreso-de-la-republica/normas-legales/243470">Ley N.º 29733</a>
      {' y '}<a href="https://www.gob.pe/institucion/anpd/normas-legales/6554453-16-2024-jus">Reglamento de protección de datos personales</a>.</p>}
    <nav aria-label="Información legal"><ul>{Object.entries(legalPages).map(([key, item])=><li key={key}>
      <Link to={'/legal/'+key} aria-current={key===id?'page':undefined}>{item.title}</Link>
    </li>)}</ul></nav>
  </article>;
}
