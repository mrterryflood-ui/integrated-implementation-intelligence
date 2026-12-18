/** Every page can be reached from the one shared menu, and shared styles cannot leak between pages again. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {SITE_MENU,PAGES_NOT_IN_MENU} from '../lib/site-menu';
const pages=(dir='app',route=''):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()&&entry.name!=='api'?pages(join(dir,entry.name),route+'/'+entry.name):entry.name==='page.tsx'?[route||'/']:[]);
test('each page is in the menu or deliberately excluded, with no dead or duplicate entry',()=>{
 const listed=SITE_MENU.flatMap(group=>group.links.map(link=>link[0])),all=pages();
 assert.deepEqual([...listed,...PAGES_NOT_IN_MENU].sort(),all.sort());
 assert.equal(new Set(listed).size,listed.length);
});
test('menu wording is plain and short',()=>{
 for(const group of SITE_MENU)for(const [,label,hint] of group.links){
  assert.ok(label.length<=30&&hint.length<=40,label);
  assert.doesNotMatch(label+' '+hint,/\b(DIS|RPLICE|ChainWeb|MAGNET|Rosetta|Dynamic Intelligence)\b/);
 }
});
test('lost links, crashes and slow navigation each have a visible state',()=>{
 for(const file of ['not-found','error','global-error'])assert.ok(existsSync('app/'+file+'.tsx'),file);
 const layout=readFileSync('app/layout.tsx','utf8');
 assert.match(layout,/<NavigationProgress\/>/);
 assert.ok(layout.indexOf('./shell.css')>layout.indexOf('./panorama.css'),'the shared shell loads after page styles');
});
test('the globally loaded Get Help styles cannot recolor Privacy and Tour headings',()=>{
 assert.doesNotMatch(readFileSync('app/get-help/navigation.css','utf8'),/(^|[},])\s*\.panorama-workspaces/m);
});
test('the opening says who, what and how briefly, and every step opens a real page',()=>{
 const source=readFileSync('app/opening-story.tsx','utf8'),all=pages();
 for(const heading of ['Who we are','What we do','How we do it'])assert.ok(source.includes(heading));
 const steps=[...source.matchAll(/^ \['(\/[^']+)','([^']+)'/gm)].map(match=>match[1]);
 assert.equal(steps.length,4);for(const step of steps)assert.ok(all.includes(step),step);
 for(const [,image] of source.matchAll(/src="(\/panorama\/[^"]+)"/g))assert.ok(existsSync('public'+image),image);
 for(const [,text] of source.matchAll(/<p(?: className="opening-line")?>([^<{]+)<\/p>/g))assert.ok(text.split(/\s+/).length<=26,text);
});
