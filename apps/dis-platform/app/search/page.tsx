import SearchResults from './search-results';
export const metadata={title:'Search | Panorama Wraparound',description:'Search public sources and connected sites, and get an answer built only from what was found.',referrer:'no-referrer' as const,robots:{index:false}};
export default function SearchPage(){return <main id="main-content" tabIndex={-1} className="plain-page search-page"><SearchResults/></main>;}
