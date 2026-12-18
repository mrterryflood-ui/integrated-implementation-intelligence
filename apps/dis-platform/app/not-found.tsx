import Link from 'next/link';
export const metadata={title:'Page not found | Panorama Wraparound'};
export default function NotFound(){
 return <main className="shell-message"><h1>We can’t find that page</h1>
  <p>The link may be old or mistyped. Nothing you entered elsewhere was lost.</p>
  <nav aria-label="Where to go next"><Link prefetch={false} href="/get-help">Get help</Link><Link prefetch={false} href="/">Panorama home</Link><Link prefetch={false} href="/guide#page-directory">See every page</Link></nav>
 </main>;
}
