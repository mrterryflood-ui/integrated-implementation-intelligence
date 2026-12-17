import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {join,dirname,relative} from 'node:path';
import ts from 'typescript';
import {PANORAMA_TITLE} from '../lib/panorama-brand';

const app=join(process.cwd(),'app');
function pageFiles(directory:string):string[]{
  return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?pageFiles(join(directory,entry.name)):entry.name==='page.tsx'?[join(directory,entry.name)]:[]);
}
function staticTitle(file:string):string|null{
  if(!existsSync(file))return null;
  const source=ts.createSourceFile(file,readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  for(const statement of source.statements){
    if(!ts.isVariableStatement(statement)||!statement.modifiers?.some(modifier=>modifier.kind===ts.SyntaxKind.ExportKeyword))continue;
    for(const declaration of statement.declarationList.declarations){
      if(!ts.isIdentifier(declaration.name)||declaration.name.text!=='metadata'||!declaration.initializer||!ts.isObjectLiteralExpression(declaration.initializer))continue;
      for(const property of declaration.initializer.properties){
        if(ts.isPropertyAssignment(property)&&property.name.getText(source)==='title'&&ts.isStringLiteralLike(property.initializer))return property.initializer.text;
      }
    }
  }
  return null;
}

test('each actual route declares a descriptive title, including client pages with server layouts',()=>{
  const pages=pageFiles(app),titles=new Map<string,string>();
  assert.ok(pages.length>0,'the route census must not silently examine an empty tree');
  for(const page of pages){
    const route='/'+relative(app,dirname(page));
    let title=staticTitle(page),directory=dirname(page);
    while(!title){
      title=staticTitle(join(directory,'layout.tsx'));
      if(directory===app)break;
      directory=dirname(directory);
    }
    assert.ok(title?.trim(),`${route} needs its own descriptive title or a server layout that supplies it`);
    assert.ok(!titles.has(title!),`${route} reuses ${titles.get(title!)}'s title; nested routes must stay distinguishable`);
    titles.set(title!,route);
  }
});

test('protected workspace titles are generic and do not require a private record lookup',()=>{
  assert.equal(staticTitle(join(app,'workspace/page.tsx')),'Private Workspace | Panorama Wraparound');
  assert.equal(staticTitle(join(app,'workspace/case/page.tsx')),'Case Workspace | Panorama Wraparound');
});


test('home literal route metadata matches the canonical Panorama identity',()=>{
  assert.equal(staticTitle(join(app,'page.tsx')),PANORAMA_TITLE);
  assert.equal(PANORAMA_TITLE,'Panorama Wraparound — The Unified Digital Experience Implementation and Coordination Platform');
});
